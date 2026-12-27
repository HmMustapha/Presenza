const day = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });

export const formatDay = (ms: number) => day.format(ms);
export const formatTime = (ms: number) => time.format(ms);
export const formatDateTime = (ms: number) => `${formatDay(ms)} à ${formatTime(ms)}`;

/** Joined by a no-break space, so the number never ends up alone at the end of a line. */
export const plural = (n: number, word: string) => `${n}\u00a0${word}${n > 1 ? 's' : ''}`;

export function formatDuration(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** For searching: « Éloïse » is found by typing « eloise ». */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
