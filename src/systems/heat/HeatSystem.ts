import { HEAT } from '../../data/balance';

/** Calor del cuerpo (GDD §6.2). Lógica pura; los tiempos llegan en milisegundos. */
export class HeatSystem {
  value = 0;
  /** Tiempo restante de bloqueo por sobrecalentamiento. */
  lockMs = 0;
  private idleMs = 0;
  /** Cuánto antes empieza el overclock. */
  shift = 0;

  get locked(): boolean {
    return this.lockMs > 0;
  }

  get overclocked(): boolean {
    return !this.locked && this.value >= HEAT.overclockFrom - this.shift;
  }

  /** Multiplicador de daño y cadencia. */
  get power(): number {
    return this.overclocked ? 1 + HEAT.overclockBonus : 1;
  }

  /** Suma calor. Devuelve `true` si provoca un sobrecalentamiento. */
  add(amount: number): boolean {
    this.idleMs = 0;
    this.value += amount;
    if (this.value < HEAT.max) return false;
    this.value = HEAT.afterOverheat;
    this.lockMs = HEAT.lockMs;
    return true;
  }

  cool(amount: number): void {
    this.value = Math.max(0, this.value - amount);
  }

  update(dt: number, dissipationMultiplier = 1): void {
    this.lockMs = Math.max(0, this.lockMs - dt);
    const before = this.idleMs;
    this.idleMs += dt;
    // Solo disipa la parte del paso posterior al tiempo de espera.
    const active = this.idleMs - Math.max(before, HEAT.idleMs);
    if (active <= 0) return;
    const loss = (HEAT.dissipationPerSecond * dissipationMultiplier * active) / 1000;
    this.value = Math.max(0, this.value - loss);
  }
}
