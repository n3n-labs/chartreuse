// Types for cli/validate.mjs (used by src/lib/rows.ts).
export function checkData(data: unknown, example: unknown, meta: { id: string; fields?: { name: string; type: string; sign?: string; series?: boolean }[] }): string[];
export function dataError(file: string, problems: string[], meta: { id: string; fields?: { name: string; type: string; sign?: string }[] }): string;
export function shapeFor(data: unknown, example: unknown, meta: { shapes?: { when: string[]; fields: unknown[] }[] }): { when: string[]; fields: unknown[] } | null;
