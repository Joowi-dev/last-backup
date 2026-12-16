// Contexto de Web Audio compartido por los efectos y la música.

let context: AudioContext | null = null;
const listeners = new Set<() => void>();

export const audioContext = (): AudioContext | null => context;

/** Avisa la primera vez que se puede sonar. */
export function onAudioReady(listener: () => void): void {
  listeners.add(listener);
}

/** Hay que llamarla desde una pulsación: los navegadores no dejan sonar antes. */
export function unlockAudio(): void {
  if (typeof AudioContext === 'undefined') return;
  if (context === null) {
    const created = new AudioContext();
    context = created;
    // Con la pestaña oculta no suena nada.
    document.addEventListener('visibilitychange', () => {
      void (document.hidden ? created.suspend() : created.resume());
    });
    for (const listener of listeners) listener();
  }
  if (context.state === 'suspended') void context.resume();
}
