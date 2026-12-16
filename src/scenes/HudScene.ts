import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, Palette, SceneKey } from '../core/constants';
import { Rng } from '../core/rng';
import { ENEMIES, HEAT, WEAPONS, type EnemyKind } from '../data/balance';
import { MAX_LEVEL } from '../data/implants';
import { INTERFERENCES, type InterferenceDef } from '../data/interferences';
import type { BossArtKind } from '../data/sprites';
import { TAG_IDS, tagCount, TRANSFORM_AT, TRANSFORMATIONS } from '../data/relics';
import { SYNERGIES } from '../data/synergies';
import { portraitFrame, Tex } from '../systems/fx/textures';
import { options } from '../systems/save/options';
import type { World } from '../systems/combat/World';
import type { HackTarget } from '../systems/combat/types';
import { SECTOR_STEPS } from '../systems/rooms/runGenerator';
import { describeOffer } from '../systems/run/offers';
import type { RunState } from '../systems/run/RunState';
import { uiZoom } from '../core/viewport';
import { AbilityBar } from '../ui/abilityBar';
import { PausePanel, type PauseAction, type PauseView } from '../ui/pausePanel';
import { onViewport, sharpenTexts } from '../ui/viewport';
import { BossIntro } from '../ui/bossIntro';
import { IconPool, label, nodeIcon, paint } from '../ui/widgets';

/** Lo que el HUD necesita leer de la partida en cada frame. */
export interface RunView {
  readonly run: RunState;
  readonly world: World;
  readonly paused: boolean;
  readonly pauseView: PauseView;
  readonly hackTarget: HackTarget | null;
  readonly events: Phaser.Events.EventEmitter;
  /** Botón pulsado en el menú de pausa. */
  pauseAction(action: PauseAction): void;
}

export interface HudSceneData {
  seed: string;
  debug: boolean;
  view: RunView;
}

const FPS_REFRESH_MS = 250;
const NOTICE_MS = 1700;
const HEAT_WIDTH = 104;
/** Marco del retrato, a la izquierda de las barras. */
const PORTRAIT = { x: 4, y: 3, size: 38 } as const;
const BARS_X = 48;
const CELL_WIDTH = 15;
/** Cabe entre el arma y la lista de implantes. */
const PROMPT_WIDTH = 300;
/** Distancia a una puerta desde la que se explica la regla de su sala. */
const DOOR_HINT_RADIUS = 130;

const HACK_EFFECTS = {
  explode: 'Q: hacer explotar',
  ally: 'Q: poner de tu lado',
  stun: 'Q: aturdir',
} as const;
const OTHER_HINTS: Record<'camera' | 'door', string> = {
  camera: 'Q: anular refuerzos',
  door: 'Q: abrir puerta sellada',
};

function hackHint(kind: EnemyKind | 'camera' | 'door', psychosis: boolean): string {
  if (kind === 'camera' || kind === 'door') return OTHER_HINTS[kind];
  const { hack, boss } = ENEMIES[kind];
  if (boss === true) return '';
  // Con el Virus de psicosis, los que se aturden o no se dejan hackear cambian de bando.
  if (psychosis && (hack === 'stun' || hack === null)) return 'Q: enloquecer';
  return hack === null ? '' : HACK_EFFECTS[hack];
}

/** HUD superpuesto a la partida (GDD §8) y menú de pausa. */
export class HudScene extends Phaser.Scene {
  private view!: RunView;
  private debugText: Phaser.GameObjects.Text | null = null;
  private seed = '';
  private sinceRefresh = 0;
  private noticeMs = 0;
  private hurtMs = 0;
  private glitch!: Rng;

  /** Tamaño lógico del HUD: al menos 640x360, según la forma de la ventana. */
  private w = GAME_WIDTH;
  private h = GAME_HEIGHT;
  private icons!: IconPool;

  private g!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private cursor!: Phaser.GameObjects.Graphics;
  private heatText!: Phaser.GameObjects.Text;
  private moneyText!: Phaser.GameObjects.Text;
  private fragmentText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private abilities!: AbilityBar;
  private buildText!: Phaser.GameObjects.Text;
  private ruleText!: Phaser.GameObjects.Text;
  private portrait!: Phaser.GameObjects.Image;
  private prompt!: Phaser.GameObjects.Text;
  private notice!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private pausePanel!: PausePanel;
  private bossIntro!: BossIntro;

  constructor() {
    super(SceneKey.Hud);
  }

  init(data: HudSceneData): void {
    this.view = data.view;
    this.seed = data.seed;
    this.debugText = null;
    this.sinceRefresh = FPS_REFRESH_MS;
    this.noticeMs = 0;
    this.hurtMs = 0;
    this.glitch = new Rng(`${data.seed}/hud`);
  }

  create(data: HudSceneData): void {
    this.g = this.add.graphics();
    this.icons = new IconPool(this);
    this.heatText = label(this, BARS_X + HEAT_WIDTH + 6, 17, '', { size: 9 });
    this.moneyText = label(this, this.w - 20, 3, '', { align: 'right', color: '#ffe14d' });
    this.fragmentText = label(this, this.w - 20, 17, '', { align: 'right', color: '#00e5ff' });
    this.weaponText = label(this, 8, this.h - 4, '').setOrigin(0, 1);
    this.abilities = new AbilityBar(this);
    this.buildText = label(this, this.w - 6, this.h - 6, '', {
      align: 'right',
      size: 9,
      color: '#ffe14d',
    }).setOrigin(1, 1);
    this.ruleText = label(this, this.w / 2, 36, '', { align: 'center', color: '#ff9d3c' });
    const hero = this.view.run.hero?.id ?? 'ronin';
    this.portrait = this.add
      .image(PORTRAIT.x, PORTRAIT.y, Tex.faces, portraitFrame(hero))
      .setOrigin(0)
      .setDisplaySize(PORTRAIT.size, PORTRAIT.size);
    this.bossText = label(this, this.w / 2, 35, '', {
      align: 'center',
      color: '#ff5d73',
    });
    this.levelText = label(this, 0, 16, '', { align: 'right', size: 9, color: '#8f95c4' });
    this.levelText.setOrigin(1, 0.5);
    this.notice = label(this, this.w / 2, 64, '', { align: 'center', size: 14 });
    this.notice.setWordWrapWidth(PROMPT_WIDTH);
    // Con fondo, para que se lea aunque caiga encima de los carteles de la sala.
    this.prompt = label(this, this.w / 2, this.h - 52, '', { align: 'center', size: 11 })
      .setOrigin(0.5, 1)
      .setBackgroundColor('rgba(7, 6, 26, 0.88)')
      .setPadding(10, 5, 10, 5)
      .setWordWrapWidth(PROMPT_WIDTH);
    this.overlay = this.add.graphics().setDepth(5);
    this.bossIntro = new BossIntro(this, 6);
    this.pausePanel = new PausePanel(this);
    this.cursor = this.add.graphics().setDepth(10);
    if (data.debug) {
      this.debugText = label(this, 4, 52, '', { size: 9, color: Palette.cyanCss });
    }

    onViewport(this, () => this.layout());
    this.bindPause();

    const onNotice = (text: string, danger: boolean): void => {
      this.notice.setText(text).setColor(danger ? '#ffe14d' : '#e8fbff');
      this.noticeMs = NOTICE_MS;
    };
    const onHurt = (): void => {
      this.hurtMs = 260;
    };
    const onBossIntro = (kind: BossArtKind): void => this.bossIntro.start(kind);
    this.view.events.on('notice', onNotice);
    this.view.events.on('hurt', onHurt);
    this.view.events.on('bossIntro', onBossIntro);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.view.events.off('notice', onNotice);
      this.view.events.off('hurt', onHurt);
      this.view.events.off('bossIntro', onBossIntro);
    });
  }

  /** El menú de pausa se maneja desde aquí; la partida solo recibe lo que se ha pedido. */
  private bindPause(): void {
    const point = (pointer: Phaser.Input.Pointer, click: boolean): void => {
      if (!this.view.paused) return;
      const { x, y } = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const action = this.pausePanel.pointer(x, y, click);
      if (action !== null) this.view.pauseAction(action);
    };
    this.input.on(Phaser.Input.Events.POINTER_MOVE, (p: Phaser.Input.Pointer) => point(p, false));
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (p.button === 0) point(p, true);
    });
    this.input.keyboard?.on(Phaser.Input.Keyboard.Events.ANY_KEY_DOWN, (event: KeyboardEvent) => {
      if (this.view.paused) this.pausePanel.key(event.code, event.repeat);
    });
  }

  private layout(): void {
    const { width, height } = this.scale;
    const zoom = uiZoom(width, height);
    this.w = width / zoom;
    this.h = height / zoom;
    this.cameras.main.setOrigin(0, 0).setZoom(zoom);
    this.moneyText.setPosition(this.w - 20, 3);
    this.fragmentText.setPosition(this.w - 20, 17);
    this.weaponText.setPosition(8, this.h - 4);
    this.buildText.setPosition(this.w - 6, this.h - 26);
    this.ruleText.setPosition(this.w / 2, 36);
    this.bossText.setPosition(this.w / 2, 35);
    this.notice.setPosition(this.w / 2, 64);
    this.prompt.setPosition(this.w / 2, this.h - 52);
    sharpenTexts(this, zoom);
  }

  override update(_time: number, delta: number): void {
    const { run, world, paused } = this.view;
    if (!paused) {
      this.noticeMs = Math.max(0, this.noticeMs - delta);
      this.hurtMs = Math.max(0, this.hurtMs - delta);
    }
    this.notice.setVisible(!paused).setAlpha(Math.min(1, this.noticeMs / 400));
    if (!paused) this.bossIntro.update(delta, this.w, this.h);
    const g = this.g;
    g.clear();
    this.icons.begin();
    g.fillStyle(0x07061a, 0.75).fillRect(0, 0, this.w, 32);

    this.drawPortrait(g);
    this.drawIntegrity(g);
    this.drawHeat(g);
    this.drawCharges(g);
    this.drawMap(g);
    this.abilities.draw(world, this.w / 2, this.h - 6);

    this.icons.draw('credits', this.w - 11, 9, 0.9);
    this.icons.draw('fragments', this.w - 11, 23, 0.9);
    this.drawImplants(g);
    this.icons.end();
    this.moneyText.setText(`${run.credits}`);
    this.fragmentText.setText(`${run.fragments}`);

    // Con muchas armas solo se ven la que se usa y las de al lado.
    const first = Math.max(0, Math.min(run.activeWeapon - 1, run.weapons.length - 3));
    const lines = run.weapons.slice(first, first + 3).map((weapon, i) => {
      const at = first + i;
      const mark = run.activeWeapon === at ? '>' : ' ';
      return `${mark} ${at + 1} ${WEAPONS[weapon.id].name} ${weapon.ammo ?? '∞'}`;
    });
    this.weaponText.setText(lines.join('\n'));
    this.buildText.setText(
      [
        ...run.transformations.map((tag) => `★ ${TRANSFORMATIONS[tag].name}`),
        // Las empezadas, con lo que falta.
        ...[
          ...TAG_IDS.map((tag) => [tag, tagCount(run.relics, tag)] as const),
          ['pack', run.pets.length] as const,
        ]
          .filter(([, have]) => have > 0 && have < TRANSFORM_AT)
          .map(([tag, have]) => `${TRANSFORMATIONS[tag].name} ${have}/${TRANSFORM_AT}`),
        // Con muchas, solo las últimas: la lista completa está en la pausa.
        ...run.synergies.slice(-4).map((id) => SYNERGIES[id].name),
        ...this.passiveLine(),
      ].join('\n'),
    );
    const { rule } = world;
    const blink = Math.floor(this.time.now / 500) % 3 !== 0;
    this.ruleText
      .setText(rule === null ? '' : `${rule.name}: ${rule.text.toLowerCase()}`)
      .setAlpha(blink ? 1 : 0.6);

    const { boss } = world;
    this.bossText.setVisible(boss !== undefined);
    if (boss !== undefined) {
      this.bossText.setText(ENEMIES[boss.kind].name);
      g.fillStyle(0x07061a, 0.8).fillRect(this.w / 2 - 141, 48, 282, 8);
      g.fillStyle(0xff2b4d).fillRect(this.w / 2 - 140, 49, (280 * boss.hp) / boss.maxHp, 6);
      g.fillStyle(0xffffff).fillRect(this.w / 2, 48, 1, 8);
    }

    this.drawPrompt();
    this.drawOverlay();
    this.drawCursor();
    this.refreshDebug(delta);
  }

  /** Pasiva del protagonista; con la furia, también el daño que suma ahora. */
  private passiveLine(): string[] {
    const { run } = this.view;
    if (run.hero === null) return [];
    const { name } = run.hero.passive;
    if (run.stats.fury <= 0) return [`◆ ${name}`];
    const bonus = Math.round((run.fury - 1) * 100);
    return [`◆ ${name} +${bonus} %`];
  }

  /** Implantes puestos: solo el icono y los puntos de nivel. El detalle está en la pausa. */
  private drawImplants(g: Phaser.GameObjects.Graphics): void {
    const { run } = this.view;
    const worn = run.ownedImplants;
    // Con muchos se solapan antes de llegar a la barra de habilidades.
    const step = Math.min(19, 200 / Math.max(1, worn.length - 1));
    worn.forEach((implant, i) => {
      const x = this.w - 14 - (worn.length - 1 - i) * step;
      const y = this.h - 15;
      g.fillStyle(0x07061a, 0.7).fillRect(x - 9, y - 9, 18, 22);
      this.icons.draw({ implant }, x, y, 1);
      const level = run.levelOf(implant);
      for (let n = 0; n < MAX_LEVEL; n++) {
        g.fillStyle(n < level ? 0xffe14d : 0x3a3768).fillRect(x - 7 + n * 5, y + 9, 4, 2);
      }
    });
  }

  private drawPortrait(g: Phaser.GameObjects.Graphics): void {
    const { run, world } = this.view;
    const { x, y, size } = PORTRAIT;
    const low = run.integrity <= 2;
    const hurt = this.hurtMs > 0;
    const color = hurt || low ? 0xff2b4d : (run.hero?.color ?? Palette.cyan);
    g.fillStyle(color).fillRect(x - 2, y - 2, size + 4, size + 4);
    g.fillStyle(0x07061a).fillRect(x - 1, y - 1, size + 2, size + 2);
    this.portrait.setTint(hurt ? 0xff8090 : world.player.camoMs > 0 ? 0x6a8cff : 0xffffff);
  }

  private drawIntegrity(g: Phaser.GameObjects.Graphics): void {
    const { integrity, maxIntegrity } = this.view.run;
    for (let i = 0; i < maxIntegrity; i++) {
      const x = BARS_X + i * CELL_WIDTH;
      const fill = Math.max(0, Math.min(1, integrity - i));
      g.fillStyle(0x2a2750).fillRect(x, 4, 12, 8);
      if (fill > 0) {
        g.fillStyle(integrity <= 2 ? 0xff2b4d : 0x5dffb0).fillRect(x, 4, 12 * fill, 8);
      }
      g.lineStyle(1, 0x6d68c8).strokeRect(x + 0.5, 4.5, 11, 7);
    }
  }

  private drawHeat(g: Phaser.GameObjects.Graphics): void {
    const { heat, power } = this.view.run;
    const x = BARS_X;
    const y = 16;
    const blink = Math.floor(this.time.now / 90) % 2 === 0;
    const color = heat.locked
      ? blink
        ? 0xffffff
        : 0xff6a2b
      : heat.overclocked
        ? Palette.magenta
        : 0xff9d3c;
    g.fillStyle(0x2a2750).fillRect(x, y, HEAT_WIDTH, 12);
    g.fillStyle(color).fillRect(x, y, (HEAT_WIDTH * heat.value) / HEAT.max, 12);
    g.lineStyle(1, 0x6d68c8).strokeRect(x + 0.5, y + 0.5, HEAT_WIDTH - 1, 11);
    g.fillStyle(0xffffff, 0.8);
    g.fillRect(x + (HEAT_WIDTH * HEAT.overclockFrom) / HEAT.max, y - 1, 1, 14);
    const state = heat.locked
      ? 'BLOQUEADO'
      : heat.overclocked
        ? `OVERCLOCK +${Math.round((power - 1) * 100)}%`
        : 'CALOR';
    paint(this.heatText.setText(state), heat.overclocked ? '#ff2bd6' : '#c9d4ff');
  }

  /** RAM y cargas de dash, junto a la barra de integridad. */
  private drawCharges(g: Phaser.GameObjects.Graphics): void {
    const { run, world } = this.view;
    let x = BARS_X + 6 + run.maxIntegrity * CELL_WIDTH;
    for (let i = 0; i < run.stats.ram; i++, x += 9) {
      g.fillStyle(0x2a2750).fillRect(x, 4, 7, 8);
      if (i < run.ram.charges) g.fillStyle(Palette.magenta).fillRect(x, 4, 7, 8);
      else if (i === run.ram.charges) {
        const h = 8 * run.ram.progress;
        g.fillStyle(Palette.magenta, 0.5).fillRect(x, 12 - h, 7, h);
      }
    }
    x += 6;
    for (let i = 0; i < run.stats.dashCharges; i++, x += 12) {
      const ready = i < world.player.dashCharges;
      g.fillStyle(ready ? Palette.cyan : 0x2a2750).fillTriangle(x, 4, x + 9, 8, x, 12);
    }
  }

  /** Recorrido del nivel en curso: salas visitadas, la actual y las que faltan hasta el jefe. */
  private drawMap(g: Phaser.GameObjects.Graphics): void {
    const { run } = this.view;
    const first = run.node.step - run.node.local;
    const total = SECTOR_STEPS;
    const gap = 21;
    const x0 = this.w / 2 + 40 - ((total - 1) * gap) / 2;
    this.levelText.setText(`NIVEL ${run.node.sector + 1}`).setPosition(x0 - 14, 16);
    g.lineStyle(1, 0x3d3a66).lineBetween(x0, 16, x0 + (total - 1) * gap, 16);
    for (let local = 0; local < total; local++) {
      const step = first + local;
      const x = x0 + local * gap;
      const node = run.visited.find((n) => n.step === step);
      g.fillStyle(0x07061a).fillCircle(x, 16, 9);
      if (node !== undefined) {
        const current = node === run.node;
        const icon = node.kind === 'combat' ? 'combat' : nodeIcon(node);
        this.icons.draw(icon, x, 16, 0.9, current ? 1 : 0.5);
        if (current) g.lineStyle(1, 0xffffff).strokeCircle(x, 16, 10);
      } else if (local === total - 1) this.icons.draw('boss', x, 16, 1, 0.8);
      else g.fillStyle(0x3d3a66).fillCircle(x, 16, 3);
    }
  }

  private drawPrompt(): void {
    const { run, world, hackTarget } = this.view;
    const pedestal = world.nearbyPedestal;
    if (pedestal !== null) {
      const { title, text } = describeOffer(pedestal.offer, run);
      const blocker = run.blocker(pedestal.offer, pedestal.price);
      const price = pedestal.price > 0 ? ` (${pedestal.price} créditos)` : '';
      this.showPrompt(`E: ${title}${price}\n${blocker ?? text}`, '#e8fbff');
      return;
    }
    if (hackTarget !== null && world.hack === null) {
      const kind = hackTarget.type === 'enemy' ? hackTarget.enemy.kind : hackTarget.type;
      this.showPrompt(hackHint(kind, run.stats.psychosis > 0), Palette.magentaCss);
      return;
    }
    const rule = this.nearbyRule();
    this.showPrompt(rule === null ? '' : `${rule.name}: ${rule.text}\nRecompensa doble`, '#ff9d3c');
  }

  private showPrompt(text: string, color: string): void {
    paint(this.prompt.setText(text).setVisible(text !== ''), color);
  }

  /** Regla de la sala a la que lleva la puerta que el jugador tiene delante, si la hay. */
  private nearbyRule(): InterferenceDef | null {
    const { run, world } = this.view;
    if (!world.cleared) return null;
    const { x, y } = world.player;
    const [door] = world.doors
      .filter((d) => Math.hypot(d.x - x, y) < DOOR_HINT_RADIUS)
      .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
    const id = door === undefined ? null : (run.exits[door.exit]?.interference ?? null);
    return id === null ? null : INTERFERENCES[id];
  }

  private drawOverlay(): void {
    const { run, world, paused, pauseView } = this.view;
    const o = this.overlay;
    o.clear();
    if (this.hurtMs > 0) {
      o.lineStyle(10, 0xff2b4d, this.hurtMs / 400).strokeRect(0, 0, this.w, this.h);
    }
    if (world.player.frenzyMs > 0) {
      o.lineStyle(8, 0xff2b4d, 0.4).strokeRect(0, 0, this.w, this.h);
    } else if (world.player.slowMs > 0) {
      o.lineStyle(6, 0x8fb0ff, 0.3).strokeRect(0, 0, this.w, this.h);
    }
    if (run.heat.overclocked && options.effects && !paused) {
      o.lineStyle(3, Palette.magenta, 0.35).strokeRect(1, 1, this.w - 2, this.h - 2);
      // Glitch suave: unas pocas franjas finas que cambian en cada frame.
      for (let i = 0; i < 3; i++) {
        const color = this.glitch.chance(0.5) ? Palette.cyan : Palette.magenta;
        const x = this.glitch.float(0, this.w - 80);
        const y = this.glitch.float(34, this.h);
        o.fillStyle(color, 0.12).fillRect(x, y, this.glitch.int(40, 200), this.glitch.int(1, 3));
      }
    }
    if (!paused) {
      this.pausePanel.hide();
      return;
    }
    o.fillStyle(0x07061a, 0.97).fillRect(0, 0, this.w, this.h);
    this.pausePanel.draw(run, pauseView, this.w, this.h);
  }

  private drawCursor(): void {
    const c = this.cursor;
    const { x, y } = this.cameras.main.getWorldPoint(
      this.input.activePointer.x,
      this.input.activePointer.y,
    );
    const color = this.view.hackTarget === null ? 0xe8fbff : Palette.magenta;
    c.clear();
    c.fillStyle(color).fillRect(x - 1, y - 1, 2, 2);
    c.lineStyle(1, color, 0.9);
    c.lineBetween(x - 8, y, x - 4, y).lineBetween(x + 4, y, x + 8, y);
    c.lineBetween(x, y - 8, x, y - 4).lineBetween(x, y + 4, x, y + 8);
  }

  private refreshDebug(delta: number): void {
    if (this.debugText === null) return;
    this.sinceRefresh += delta;
    if (this.sinceRefresh < FPS_REFRESH_MS) return;
    this.sinceRefresh = 0;
    const { run, world } = this.view;
    const fps = Math.round(this.game.loop.actualFps);
    this.debugText.setText(
      `SEED ${this.seed}  ROOM ${run.node.layout.id}  FPS ${fps}\n` +
        `CALOR ${run.heat.value.toFixed(0)}  RAM ${run.ram.charges}  ENEMIGOS ${world.enemies.length}\n` +
        `G inmortal · K limpiar sala · I siguiente implante · O arma · Y objeto · U mascota · J transformación`,
    );
  }
}
