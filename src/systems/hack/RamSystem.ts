import { HACK } from '../../data/balance';

/** Cargas de RAM para hackear (GDD §6.3): se recargan de una en una. */
export class RamSystem {
  charges: number = HACK.ram;
  private rechargeMs = 0;

  /** Progreso de la carga en curso, de 0 a 1. */
  get progress(): number {
    return this.rechargeMs / HACK.ramRechargeMs;
  }

  spend(): boolean {
    if (this.charges <= 0) return false;
    this.charges -= 1;
    return true;
  }

  /** Devuelve cargas, sin pasar del máximo. */
  restore(amount: number, max: number): void {
    this.charges = Math.min(Math.max(max, this.charges), this.charges + amount);
  }

  update(dt: number, max: number): void {
    this.charges = Math.min(this.charges, max);
    if (this.charges >= max) {
      this.rechargeMs = 0;
      return;
    }
    this.rechargeMs += dt;
    while (this.rechargeMs >= HACK.ramRechargeMs && this.charges < max) {
      this.rechargeMs -= HACK.ramRechargeMs;
      this.charges += 1;
    }
  }
}
