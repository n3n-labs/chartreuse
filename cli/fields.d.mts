// Types for cli/fields.mjs (used by src/lib/rows.ts).
export function parseFieldFlags(list?: string[]): [string, string][];
export function adaptKeys(data: unknown, example: unknown, meta: { id: string; fields?: { name: string; type: string; series?: boolean }[] }, explicit?: [string, string][]): { data: unknown; renamed: string[]; problems: string[]; keys: Record<string, string> };
