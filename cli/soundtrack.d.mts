// Types for cli/soundtrack.mjs (used by tests/ambient.test.ts).
export const LEVELS: Record<"ambient" | "soft" | "normal", number>;
export function levelFor(level?: string, volume?: number): { lufs: number; peak: number };
export function analyse(x: Float32Array, N?: number): { floor: number | null; loud: number | null; gaps: number | null; tones: { hz: number; db: number; above: number }[] };
export const hasSynth: (lib: string) => boolean;
export const synthEntry: (lib: string) => string;
export const startLog: () => void;
export function addSoundTrack(o: object): Promise<unknown>;
