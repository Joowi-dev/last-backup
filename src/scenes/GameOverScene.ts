import Phaser from 'phaser';
import { pet } from '../data/pets';
import { relic } from '../data/relics';
import { echoOf } from '../systems/run/echo';
import { currentQuest, stepOf } from '../systems/run/quests';
import { GAME_WIDTH, SceneKey, RegistryKey } from '../core/constants';
import { decimal } from '../core/format';
import { generateSeed } from '../core/rng';
import { IMPLANTS } from '../data/implants';
import { music } from '../systems/fx/music';
import { SYNERGIES } from '../data/synergies';
import { canBuySomething, recordRun, loadMeta } from '../systems/save/meta';
import type { RunState } from '../systems/run/RunState';
import { bindSoundKeys } from '../ui/soundKeys';
import { bindFullscreen, fitMenu } from '../ui/viewport';
import { label } from '../ui/widgets';
import type { RunSceneData } from './RunScene';
import type { SelectSceneData } from './SelectScene';
import { markActiveScene, readDebugParams } from './sceneHelpers';

/** Las primeras, para que el resumen no pise los botones. */
const listed = (names: readonly string[]): string => {
  if (names.length === 0) return 'ninguno';
  const more = names.length - 4;
  return names.slice(0, 4).join(', ') + (more > 0 ? ` y ${more} más` : '');
};

export interface GameOverData {
  run: RunState;
  victory: boolean;
}

const INPUT_DELAY_MS = 1000;

/** Resumen de la partida tras morir o vencer al jefe. */
export class GameOverScene extends Phaser.Scene {
  constructor() {
    super(SceneKey.GameOver);
  }

  create({ run, victory }: GameOverData): void {
    const params = readDebugParams(this);
    const testing = params.debug || params.room !== null;
    const before = loadMeta().quests;
    const meta = recordRun({
      victory,
      fragments: run.keptFragments,
      debt: run.debt,
      // Las partidas de prueba no avanzan misiones ni dejan ecos.
      ...(testing ? {} : { stats: run.tally, hero: run.hero?.id, echo: echoOf(run) }),
    });
    const hero = run.hero?.id;
    const quest = hero === undefined ? null : currentQuest(before, hero);
    const completed =
      hero !== undefined && quest !== null && stepOf(meta.quests, hero) > stepOf(before, hero)
        ? [quest]
        : [];
    const cx = GAME_WIDTH / 2;
    const { tally } = run;
    const seconds = Math.floor(tally.timeMs / 1000);
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    const lost = run.fragments - run.keptFragments;
    const share = lost > 0 ? `, ${lost} se los queda Halcyon` : '';
    const affordable = canBuySomething(meta);
    const implants = run.ownedImplants.map((id) => IMPLANTS[id].name);

    label(this, cx, 34, victory ? 'HALCYON HA CAÍDO' : 'CUERPO PERDIDO', {
      align: 'center',
      size: 26,
      color: victory ? '#00e5ff' : '#ff2b4d',
    });
    const debt = meta.debt.toLocaleString('es-ES');
    const subtitle = victory
      ? 'Del muelle a lo alto de la torre: El Salitre, El Bastión y Cerbero han caído.'
      : `Restaurando desde el último backup… Tu deuda asciende a ${debt} créditos.`;
    label(this, cx, 70, subtitle, { align: 'center' });

    label(
      this,
      cx,
      100,
      [
        `${run.progress}   ·   Tiempo ${time}`,
        `Enemigos eliminados ${tally.kills}   ·   Hackeos ${tally.hacks}`,
        `Integridad perdida ${decimal(tally.damageTaken)}   ·   Sobrecalentamientos ${tally.overheats}`,
        `Fragmentos +${run.keptFragments}${share} (tienes ${meta.fragments})`,
        '',
        ...(run.hero === null ? [] : [`${run.hero.name} · ${run.hero.passive.name}`]),
        `Implantes: ${listed(implants)}`,
        '',
        ...(run.synergies.length === 0
          ? []
          : [`Sinergias: ${listed(run.synergies.map((id) => SYNERGIES[id].name))}`]),
        ...completed.map(({ title, reward }) => {
          const prize =
            reward.relic !== undefined ? relic(reward.relic).name : pet(reward.pet ?? 'guard').name;
          return `Misión cumplida: ${title} → ${prize}`;
        }),
        `Semilla ${run.rng.seed}`,
      ].join('\n'),
      { align: 'center', size: 11 },
    ).setWordWrapWidth(560);

    label(
      this,
      cx,
      284,
      [
        ...(affordable ? ['Tienes fragmentos para un desbloqueo: pulsa D'] : []),
        'Enter o clic: nueva partida   ·   D: desbloqueos   ·   C: cambiar de personaje',
        'R: repetir esta semilla   ·   Esc: título',
      ].join('\n'),
      {
        align: 'center',
        size: 11,
        color: '#00e5ff',
      },
    );

    // ?room= solo vale para la primera partida: al morir se empieza desde el principio.
    const start = (seed: string): void => {
      this.registry.set(RegistryKey.DebugParams, { ...readDebugParams(this), room: null });
      const data: RunSceneData = { seed, room: null };
      this.scene.start(SceneKey.Run, data);
    };
    // Breve espera: quien muere disparando no debe saltarse el resumen.
    this.time.delayedCall(INPUT_DELAY_MS, () => {
      const fresh = (): void => start(readDebugParams(this).seed ?? generateSeed());
      // Solo se sale una vez, aunque lleguen dos pulsaciones en el mismo frame.
      let leaving = false;
      const on = (key: string, action: () => void): void => {
        this.input.keyboard?.on(
          Phaser.Input.Keyboard.Events.KEY_DOWN + key,
          (event: KeyboardEvent) => {
            if (event.repeat || leaving) return;
            leaving = true;
            action();
          },
        );
      };
      on('ENTER', fresh);
      on('R', () => start(run.rng.seed));
      on('C', () => {
        this.registry.set(RegistryKey.DebugParams, { ...readDebugParams(this), room: null });
        const data: SelectSceneData = { room: null };
        this.scene.start(SceneKey.Select, data);
      });
      on('D', () => this.scene.start(SceneKey.Hub));
      on('ESC', () => this.scene.start(SceneKey.Title));
      this.input.once(Phaser.Input.Events.POINTER_DOWN, () => {
        if (leaving) return;
        leaving = true;
        fresh();
      });
    });
    music.play('calm');
    music.setPaused(false);
    bindSoundKeys(this);
    bindFullscreen(this);
    fitMenu(this);
    markActiveScene(this, { seed: run.rng.seed });
    this.game.canvas.dataset.result = victory ? 'victory' : 'dead';
  }
}
