// Avance de las misiones. Lógica pura.
import type { HeroId } from '../../data/heroes';
import type { PetId } from '../../data/pets';
import { QUEST_HEROES, QUESTS, type QuestDef, type QuestStat } from '../../data/quests';
import type { RelicId } from '../../data/relics';

export interface QuestState {
  /** Misiones ya cumplidas de la cadena. */
  step: number;
  /** Avance de la que está en curso. */
  progress: number;
}

/** Las cadenas aceptadas; las que no están, no se han empezado. */
export type QuestProgress = Partial<Record<HeroId, QuestState>>;

export const stepOf = (quests: QuestProgress, hero: HeroId): number => quests[hero]?.step ?? 0;

/** La misión en curso, o `null` si la cadena está completa. */
export const currentQuest = (quests: QuestProgress, hero: HeroId): QuestDef | null =>
  QUESTS[hero][stepOf(quests, hero)] ?? null;

/** Suma lo hecho con un personaje y devuelve la misión que se ha cumplido, si alguna. */
export function advanceQuests(
  quests: QuestProgress,
  done: Record<QuestStat, number>,
  hero: HeroId,
): { quests: QuestProgress; completed: QuestDef | null } {
  const state = quests[hero];
  const quest = currentQuest(quests, hero);
  if (state === undefined || quest === null) return { quests, completed: null };
  const progress = Math.min(quest.goal, state.progress + Math.floor(done[quest.stat]));
  // Lo que sobra no pasa a la siguiente: cada una se gana por separado.
  const completed = progress >= quest.goal ? quest : null;
  const next = completed === null ? { ...state, progress } : { step: state.step + 1, progress: 0 };
  return { quests: { ...quests, [hero]: next }, completed };
}

const rewards = (quests: QuestProgress, hero: HeroId, done: boolean): QuestDef[] =>
  QUESTS[hero].filter((_, i) => i < stepOf(quests, hero) === done);

/** Objetos de misiones que aún no se han ganado. */
export const lockedRewards = (quests: QuestProgress): RelicId[] =>
  QUEST_HEROES.flatMap((hero) =>
    rewards(quests, hero, false).flatMap(({ reward }) => reward.relic ?? []),
  );

/** Mascota con la que empieza cada personaje que la haya ganado. */
export function startPets(quests: QuestProgress): Partial<Record<HeroId, PetId>> {
  const out: Partial<Record<HeroId, PetId>> = {};
  for (const hero of QUEST_HEROES) {
    for (const { reward } of rewards(quests, hero, true)) {
      if (reward.pet !== undefined) out[hero] = reward.pet;
    }
  }
  return out;
}

/** Lo que el dueño dice ahora de su cadena. */
export function questLine(quests: QuestProgress, hero: HeroId): string {
  const state = quests[hero];
  const quest = currentQuest(quests, hero);
  if (quest === null) {
    return `${QUESTS[hero].at(-1)?.done ?? ''}\n[Todas las misiones cumplidas]`;
  }
  if (state === undefined) return `${quest.ask}\n[Misión aceptada: ${quest.title}]`;
  // Al volver con una recién cumplida, encarga la siguiente.
  if (state.progress === 0) {
    // Recién cumplida la anterior: primero la celebra.
    const before = QUESTS[hero][state.step - 1];
    const thanks = before === undefined ? '' : `${before.done} `;
    return `${thanks}${quest.ask}\n[${quest.title}: 0/${quest.goal}]`;
  }
  return `${quest.wait}\n[${quest.title}: ${state.progress}/${quest.goal}]`;
}
