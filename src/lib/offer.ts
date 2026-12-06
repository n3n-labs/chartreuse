// One switch for selling Pro (Neha 2026-12-06: free first). Off unless the build sets VITE_PRO_SALE=1; while off, no price,
// no Buy and no payment wording anywhere on the site. Pro charts stay live and tryable. Node twin: cli/offer.mjs.
export const PRO_ON_SALE = import.meta.env.VITE_PRO_SALE === "1";
export const PRO_NOT_RELEASED = "Pro · not released yet";
export const proNotReleased = (n: number) => `Pro: ${n} more charts, clean export and the brand theme builder are not released yet. Every chart is live here to try.`;
