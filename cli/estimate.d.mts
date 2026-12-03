// Types for cli/estimate.mjs (used by src/pages/Studio.tsx).
export const GIF_MAX: number;
export const MP4_WARN: number;
export function videoSeconds(o?: { steps?: number; speed?: number; seconds?: number | null }): number;
export type Estimate = { bytes: number; speedup: number; shrinks: boolean };
export function estimate(o: { format: string; W: number; H: number; seconds: number; fps?: number }): Estimate;
export function sizeWarning(e: Estimate, format: string): string | null;
export const VIDEO_AIM: number;
export const VIDEO_MAX: number;
export const FASTER: number[];
export function autoSpeed(o?: { steps?: number }): number;
export function effectiveSpeed(o?: { steps?: number; speed?: number | null; faster?: number }): number;
