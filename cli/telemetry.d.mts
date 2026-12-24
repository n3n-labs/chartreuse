// Types for cli/telemetry.mjs (used by mcp/server.ts and tests/telemetry.test.ts).
export const KEY_PLACEHOLDER: string;
export const NOTICE: string;
export const ALLOWED: Set<string>;
type Env = Record<string, string | undefined>;
type Event = { event: string; properties: Record<string, unknown> };
export function status(env?: Env): { on: boolean; reason: string; key?: string; host?: string };
export function sanitize(props?: Record<string, unknown>): Record<string, unknown>;
export function errorClass(e: unknown): string;
export function machine(env?: Env, log?: (s: string) => void): { id: string; first: boolean };
export function takeVia(argv: string[]): string[];
export function invocation(env?: Env, fallback?: string): { via: string; agent?: string; invoked_by_agent: boolean; own_use: boolean; ref?: string };
export function cliFlags(argv: string[]): Record<string, string>;
export function payload(events: Event[], o: { key: string; id: string; first: boolean }): { api_key: string; batch: { event: string; distinct_id: string; timestamp: string; properties: Record<string, unknown> }[] };
export function send(events: Event[], env?: Env, doFetch?: (url: string, init: any) => Promise<{ ok: boolean; status: number }>): Promise<{ sent: boolean; status?: number; reason?: string; queued?: number; flushed?: number }>;
export function readPending(env?: Env): Array<{ event: string; timestamp: string; distinct_id?: string; properties: Record<string, unknown> }>;
export function runTracked<T>(cmd: string, argv: string[], run: () => Promise<T>): Promise<T>;
export function instrumentMcp<S>(server: S): S;
export function reportToolCall(o: { name: string; args?: any; text?: string; error?: unknown; t0: number; via?: string; client?: { name?: string; version?: string } }): void;
