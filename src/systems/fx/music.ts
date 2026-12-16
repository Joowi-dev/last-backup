// Reproductor de música: bucles sin corte y fundidos entre pistas.
import { MUSIC, songOf, TRACKS, type TrackId } from '../../data/music';
import { MAX_VOLUME, options } from '../save/options';
import { audioContext, onAudioReady } from './audio';
import { sfx } from './sfx';

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

class Music {
  /** Silencia solo la música; `sfx.muted` lo silencia todo. */
  muted = false;
  private paused = false;
  private wanted: TrackId | null = null;
  /** Momento del último fallo de carga; `null` si no hay nada que reintentar. */
  private failedAt: number | null = null;
  /** Tema que suena o se está cargando, con una voz por pista. */
  private song: readonly TrackId[] | null = null;
  private voices = new Map<TrackId, Voice>();
  private master: GainNode | null = null;
  /** Archivos sin descodificar: ocupan poco y evitan volver a descargarlos. */
  private readonly files = new Map<TrackId, Promise<ArrayBuffer>>();

  constructor() {
    onAudioReady(() => this.sync());
  }

  /** Pide una pista. Se puede llamar en cada frame: solo actúa si cambia. */
  play(id: TrackId): void {
    const retry = this.failedAt !== null && performance.now() - this.failedAt > MUSIC.retryMs;
    if (id === this.wanted && !retry) return;
    this.wanted = id;
    this.sync();
  }

  /** Descarga por adelantado el tema de una pista. */
  preload(id: TrackId): void {
    for (const track of songOf(id)) this.file(track).catch(() => undefined);
  }

  setPaused(paused: boolean): void {
    if (paused === this.paused) return;
    this.paused = paused;
    this.refreshVolume();
  }

  toggle(): void {
    this.muted = !this.muted;
    this.refreshVolume();
  }

  refreshVolume(): void {
    const context = audioContext();
    if (context === null || this.master === null) return;
    this.master.gain.setTargetAtTime(this.volume, context.currentTime, 0.08);
  }

  private get volume(): number {
    if (this.muted || sfx.muted) return 0;
    return (options.music / MAX_VOLUME) * (this.paused ? MUSIC.pausedVolume : 1);
  }

  private sync(): void {
    const context = audioContext();
    if (context === null || this.wanted === null) return;
    const song = songOf(this.wanted);
    if (song === this.song) {
      this.mix(context);
      return;
    }
    this.stop(context);
    this.song = song;
    this.failedAt = null;
    void this.start(context, song);
  }

  private async start(context: AudioContext, song: readonly TrackId[]): Promise<void> {
    let buffers: AudioBuffer[];
    try {
      // `decodeAudioData` se queda con los datos: se le da una copia.
      buffers = await Promise.all(
        song.map(async (id) => context.decodeAudioData((await this.file(id)).slice(0))),
      );
    } catch (error) {
      console.warn('[música] no se ha podido cargar el tema', error);
      if (this.song === song) {
        this.song = null;
        this.failedAt = performance.now();
      }
      return;
    }
    // Mientras cargaba se ha podido pedir otro tema.
    if (this.song !== song || this.voices.size > 0) return;
    if (this.master === null) {
      this.master = context.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(context.destination);
    }
    const at = context.currentTime + 0.05;
    song.forEach((id, i) => {
      const buffer = buffers[i];
      if (buffer === undefined || this.master === null) return;
      const { loopS } = TRACKS[id];
      // Unos navegadores recortan el silencio inicial del MP3 y otros no.
      const lead = buffer.duration - loopS > MUSIC.mp3LeadS / 2 ? MUSIC.mp3LeadS : 0;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = lead;
      source.loopEnd = lead + loopS;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(this.master);
      source.start(at, lead);
      this.voices.set(id, { source, gain });
    });
    this.mix(context);
  }

  /** Sube la pista pedida y baja las demás del mismo tema. */
  private mix(context: AudioContext): void {
    const now = context.currentTime;
    for (const [id, { gain }] of this.voices) {
      const on = id === this.wanted;
      // `setTargetAtTime` llega al 95 % en tres constantes de tiempo.
      const fade = (on ? MUSIC.fadeInS : MUSIC.fadeOutS) / 3;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(on ? TRACKS[id].gain : 0, now, fade);
    }
    if (this.wanted !== null && this.voices.has(this.wanted)) {
      document.body.dataset.music = this.wanted;
    }
  }

  private stop(context: AudioContext): void {
    const now = context.currentTime;
    for (const { source, gain } of this.voices.values()) {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, MUSIC.fadeInS / 3);
      source.stop(now + MUSIC.fadeInS * 2);
    }
    this.voices.clear();
  }

  private file(id: TrackId): Promise<ArrayBuffer> {
    const known = this.files.get(id);
    if (known !== undefined) return known;
    const loading = fetch(`${import.meta.env.BASE_URL}assets/audio/${TRACKS[id].file}`).then(
      (response) => {
        if (!response.ok) throw new Error(`${TRACKS[id].file}: ${response.status}`);
        return response.arrayBuffer();
      },
    );
    loading.catch(() => this.files.delete(id));
    this.files.set(id, loading);
    return loading;
  }
}

export const music = new Music();
