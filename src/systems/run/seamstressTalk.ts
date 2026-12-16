// Cuándo habla la Costurera: al acercarse el jugador, con una frase distinta cada vez.
import { SEAMSTRESS_LINES, SEAMSTRESS_TALK } from '../../data/seamstress';

export class SeamstressTalk {
  /** Frase que se ve ahora; `null` = callada. */
  line: string | null = null;
  private next: number;

  constructor(first: number) {
    this.next = first % SEAMSTRESS_LINES.length;
  }

  /** Recibe la distancia del jugador a la Costurera y devuelve si ha cambiado la frase. */
  update(distance: number): boolean {
    if (this.line === null && distance <= SEAMSTRESS_TALK.near) {
      this.line = SEAMSTRESS_LINES[this.next] ?? null;
      this.next = (this.next + 1) % SEAMSTRESS_LINES.length;
      return true;
    }
    if (this.line !== null && distance > SEAMSTRESS_TALK.far) {
      this.line = null;
      return true;
    }
    return false;
  }
}
