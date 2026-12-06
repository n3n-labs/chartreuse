// One switch for selling Pro (Neha 2026-12-06: free first). Off unless CHARTREUSE_PRO_SALE=1; while off, the CLI, the MCP
// server and the generated pages show no price, no Buy and no payment wording. Browser twin: src/lib/offer.ts (VITE_PRO_SALE).
export const PRO_ON_SALE = process.env.CHARTREUSE_PRO_SALE === "1";
export const PRO_NOT_RELEASED = "Pro · not released yet";
export const proNotReleased = (n) => `Pro: ${n} more charts, clean export and the brand theme builder are not released yet. Every chart is live here to try.`;
