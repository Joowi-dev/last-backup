// Barra de habilidades: icono, tecla, cargas, nivel y recarga en forma de reloj.
import { ICON_RES } from '../data/sprites';
import Phaser from 'phaser';
import { decimal } from '../core/format';
import { ABILITY_KEYS, ABILITY_SLOTS, type AbilityId } from '../data/abilities';
import { PLAYER, VENT } from '../data/balance';
import { MAX_LEVEL } from '../data/implants';
import { abilityIn, chargesOf, cooldownOf } from '../systems/abilities/abilities';
import type { World } from '../systems/combat/World';
import { Tex } from '../systems/fx/textures';
import { label } from './widgets';

/** Orden de abilities.png: debe coincidir con tools/sprites/flat.mjs. */
const ABILITY_ICONS: readonly ('dash' | 'hack' | 'vent' | 'discharge' | AbilityId)[] = [
  'dash',
  'hack',
  'blades',
  'wire',
  'fists',
  'launcher',
  'rail',
  'slow',
  'pulse',
  'frenzy',
  'camo',
  'overcharge',
  'vent',
  'discharge',
];

export const SLOT_SIZE = 30;
const GAP = 6;
/** Dash, hackeo, purga y descarga, más las ranuras de habilidad. */
const SLOT_COUNT = 4 + ABILITY_SLOTS.length;
/** Ancho total de la barra, para que el resto del HUD no la pise. */
export const ABILITY_BAR_WIDTH = SLOT_COUNT * SLOT_SIZE + (SLOT_COUNT - 1) * GAP;

interface SlotState {
  icon: (typeof ABILITY_ICONS)[number] | null;
  key: string;
  /** Fracción de la recarga que falta, de 0 a 1. */
  pending: number;
  seconds: number;
  charges: number;
  maxCharges: number;
  level: number;
  blocked: boolean;
}

interface SlotView {
  icon: Phaser.GameObjects.Image;
  key: Phaser.GameObjects.Text;
  time: Phaser.GameObjects.Text;
  count: Phaser.GameObjects.Text;
}

/** Contorno de la parte del cuadrado que aún falta por recargar, en sentido horario desde arriba. */
export function sweep(
  cx: number,
  cy: number,
  half: number,
  pending: number,
): Phaser.Math.Vector2[] {
  const points = [new Phaser.Math.Vector2(cx, cy)];
  const from = 1 - Math.min(1, Math.max(0, pending));
  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const angle = (from + ((1 - from) * i) / steps) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    const scale = half / Math.max(Math.abs(x), Math.abs(y));
    points.push(new Phaser.Math.Vector2(cx + x * scale, cy + y * scale));
  }
  return points;
}

export class AbilityBar {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly shade: Phaser.GameObjects.Graphics;
  private readonly views: SlotView[];

  constructor(scene: Phaser.Scene) {
    this.graphics = scene.add.graphics();
    this.shade = scene.add.graphics().setDepth(2);
    this.views = Array.from({ length: SLOT_COUNT }, () => ({
      icon: scene.add
        .image(0, 0, Tex.abilities)
        .setScale(1.5 / ICON_RES)
        .setDepth(1),
      key: label(scene, 0, 0, '', { align: 'center', size: 8 }).setDepth(3),
      time: label(scene, 0, 0, '', { align: 'center', size: 11, color: '#ffffff' }).setDepth(3),
      count: label(scene, 0, 0, '', { align: 'right', size: 9, color: '#ffe14d' }).setDepth(3),
    }));
  }

  /** Centrada abajo: dash, hackeo, purga, descarga y las tres ranuras con habilidad. */
  draw(world: World, centerX: number, bottom: number): void {
    const states = this.states(world);
    const g = this.graphics.clear();
    const shade = this.shade.clear();
    const width = states.length * SLOT_SIZE + (states.length - 1) * GAP;
    const top = bottom - SLOT_SIZE;
    states.forEach((state, i) => {
      const view = this.views[i];
      if (view === undefined) return;
      const left = Math.round(centerX - width / 2 + i * (SLOT_SIZE + GAP));
      const cx = left + SLOT_SIZE / 2;
      const cy = top + SLOT_SIZE / 2;
      const ready = state.icon !== null && state.charges > 0 && !state.blocked;
      g.fillStyle(0x07061a, 0.85).fillRect(left, top, SLOT_SIZE, SLOT_SIZE);
      g.fillStyle(0x2a2750, ready ? 1 : 0.4);
      g.fillRect(left + 2, top + 2, SLOT_SIZE - 4, SLOT_SIZE - 4);
      g.lineStyle(1, ready ? 0xff2bd6 : 0x4a4780, 1);
      g.strokeRect(left + 0.5, top + 0.5, SLOT_SIZE - 1, SLOT_SIZE - 1);
      view.icon.setVisible(state.icon !== null);
      if (state.icon !== null) {
        view.icon
          .setFrame(ABILITY_ICONS.indexOf(state.icon))
          .setPosition(cx, cy)
          .setAlpha(ready ? 1 : 0.55);
      }
      if (state.pending > 0) {
        shade.fillStyle(0x000000, state.charges > 0 ? 0.35 : 0.65);
        shade.fillPoints(sweep(cx, cy, SLOT_SIZE / 2 - 1, state.pending), true);
      }
      for (let level = 0; level < state.level; level++) {
        shade.fillStyle(0xffe14d).fillRect(left + 3 + level * 6, top + SLOT_SIZE - 5, 4, 3);
      }
      view.key.setPosition(cx, top - 11).setText(state.key);
      const waiting = state.charges === 0 && state.seconds > 0;
      view.time.setPosition(cx, cy - 7).setText(waiting ? decimal(state.seconds, 1, true) : '');
      view.count
        .setPosition(left + SLOT_SIZE - 1, top)
        .setText(state.maxCharges > 1 ? `${state.charges}` : '');
    });
  }

  private states(world: World): SlotState[] {
    const { run, player } = world;
    const locked = run.heat.locked;
    const dash: SlotState = {
      icon: 'dash',
      key: 'Espacio',
      pending:
        player.dashCharges < run.stats.dashCharges
          ? 1 - player.dashRechargeMs / (PLAYER.dashRechargeMs * run.stats.dashRecharge)
          : 0,
      seconds: (PLAYER.dashRechargeMs * run.stats.dashRecharge - player.dashRechargeMs) / 1000,
      charges: player.dashCharges,
      maxCharges: run.stats.dashCharges,
      level: 0,
      blocked: locked,
    };
    const hack: SlotState = {
      icon: 'hack',
      key: 'Q',
      pending: run.ram.charges < run.stats.ram ? 1 - run.ram.progress : 0,
      seconds: 0,
      charges: run.ram.charges,
      maxCharges: run.stats.ram,
      level: 0,
      blocked: locked || player.frenzyMs > 0 || world.rule?.noHack === true,
    };
    // Purga: la rueda se llena con el calor hasta el mínimo y luego marca la recarga.
    const heat = run.heat.value;
    const ventWait = world.ventCooldownMs;
    const vent: SlotState = {
      icon: 'vent',
      key: 'V',
      pending: ventWait > 0 ? ventWait / VENT.cooldownMs : Math.max(0, 1 - heat / VENT.minHeat),
      seconds: ventWait / 1000,
      charges: ventWait === 0 && heat >= VENT.minHeat ? 1 : 0,
      maxCharges: 1,
      level: 0,
      blocked: locked,
    };
    // La descarga gasta la misma RAM que el hackeo y se bloquea en los mismos casos.
    const discharge: SlotState = { ...hack, icon: 'discharge', key: 'X' };
    const slots = ABILITY_SLOTS.map((slot): SlotState => {
      const id = abilityIn(run, slot);
      const total = cooldownOf(run, slot);
      const left = player.cooldowns[slot];
      return {
        icon: id,
        key: ABILITY_KEYS[slot],
        pending: id !== null && total > 0 ? left / total : 0,
        seconds: left / 1000,
        charges: id === null ? 0 : player.charges[slot],
        maxCharges: id === null ? 0 : chargesOf(run, slot),
        level: id === null ? 0 : Math.min(MAX_LEVEL, run.levels[slot] ?? 1),
        blocked: locked,
      };
    });
    return [dash, hack, vent, discharge, ...slots];
  }
}
