// Pure helpers for the JSON viewer: parsing, error location, stats, search,
// syntax highlighting and the sample document. No DOM, so they can be tested in Node.

import type { Translations } from "../i18n/translations";

// ───────────────────────── Types ─────────────────────────

export type JSONValue =
  | string
  | number
  | boolean
  | null
  | JSONValue[]
  | { [key: string]: JSONValue };

export type Kind =
  | "object"
  | "array"
  | "string"
  | "number"
  | "boolean"
  | "null";
export type Labels = Translations["jsonViewer"];
export type Tab = "tree" | "formatted" | "minified";

export interface ParseOk {
  ok: true;
  value: JSONValue;
}
export interface ParseErr {
  ok: false;
  message: string;
  line?: number;
  col?: number;
  /** The offending line and where the caret goes. */
  frame?: { text: string; caret: number };
}
export type ParseResult = ParseOk | ParseErr;

export interface Doc {
  id: number;
  value: JSONValue;
  name: string;
  bytes: number;
}

export interface Stats {
  keys: number;
  depth: number;
  total: number;
  counts: Record<Kind, number>;
}

// ───────────────────────── Helpers ─────────────────────────

export const MAX_FILE = 8 * 1024 * 1024;
export const PAGE = 100;
export const MAX_FORMATTED_LINES = 4000;
export const MAX_MINIFIED_CHARS = 200_000;

export const isContainer = (
  v: JSONValue,
): v is JSONValue[] | { [k: string]: JSONValue } =>
  typeof v === "object" && v !== null;

export const kindOf = (v: JSONValue): Kind =>
  v === null
    ? "null"
    : Array.isArray(v)
      ? "array"
      : typeof v === "object"
        ? "object"
        : (typeof v as "string" | "number" | "boolean");

export const entriesOf = (v: JSONValue[] | { [k: string]: JSONValue }) =>
  (Array.isArray(v) ? v.map((x, i) => [i, x]) : Object.entries(v)) as [
    string | number,
    JSONValue,
  ][];

export const IDENT = /^[A-Za-z_$][\w$]*$/;
export const childPath = (parent: string, key: string | number) =>
  typeof key === "number"
    ? `${parent}[${key}]`
    : IDENT.test(key)
      ? `${parent}.${key}`
      : `${parent}[${JSON.stringify(key)}]`;

export const byteLength = (s: string) => new Blob([s]).size;

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function locate(text: string, pos: number) {
  const before = text.slice(0, pos);
  const line = before.split("\n").length;
  const col = pos - (before.lastIndexOf("\n") + 1) + 1;
  return { line, col };
}

/** Parses JSON and, when it fails, works out where, across browsers' wording. */
export function parseJSON(source: string): ParseResult {
  const text = source.replace(/^\uFEFF/, "");
  try {
    return { ok: true, value: JSON.parse(text) as JSONValue };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    let line: number | undefined;
    let col: number | undefined;
    const lc = raw.match(/line (\d+) column (\d+)/i);
    const pos = raw.match(/position (\d+)/i);
    if (lc) {
      line = Number(lc[1]);
      col = Number(lc[2]);
    } else if (pos) {
      ({ line, col } = locate(text, Number(pos[1])));
    } else if (/end of (the )?(JSON|data)|unexpected end/i.test(raw)) {
      ({ line, col } = locate(text, text.length));
    }
    const message = raw
      .replace(/^JSON\.parse: /, "")
      .replace(/^JSON Parse error: /, "")
      .replace(/\s*\((line \d+ column \d+)\)/i, "")
      .replace(/\s+(in JSON )?at position \d+.*$/i, "")
      .replace(/\s+at line \d+ column \d+.*$/i, "")
      .replace(/ of the JSON data$/i, "");
    let frame: ParseErr["frame"];
    if (line !== undefined && col !== undefined) {
      const src = text.split("\n")[line - 1] ?? "";
      const start = Math.max(0, col - 1 - 40);
      frame = {
        text: (start > 0 ? "…" : "") + src.slice(start, start + 90),
        caret: col - 1 - start + (start > 0 ? 1 : 0),
      };
    }
    return { ok: false, message, line, col, frame };
  }
}

export function analyze(root: JSONValue): Stats {
  const stats: Stats = {
    keys: 0,
    depth: 0,
    total: 0,
    counts: { object: 0, array: 0, string: 0, number: 0, boolean: 0, null: 0 },
  };
  const walk = (v: JSONValue, depth: number) => {
    stats.total++;
    stats.counts[kindOf(v)]++;
    stats.depth = Math.max(stats.depth, depth);
    if (!isContainer(v)) return;
    for (const [k, c] of entriesOf(v)) {
      if (typeof k === "string") stats.keys++;
      walk(c, depth + 1);
    }
  };
  walk(root, 1);
  return stats;
}

export function searchIndex(root: JSONValue, query: string) {
  const needle = query.toLowerCase();
  const match = new Set<string>();
  const anc = new Set<string>();
  const walk = (v: JSONValue, path: string, key?: string | number): boolean => {
    let hit = typeof key === "string" && key.toLowerCase().includes(needle);
    if (!isContainer(v)) {
      if (String(v).toLowerCase().includes(needle)) hit = true;
      if (hit) match.add(path);
      return hit;
    }
    let below = false;
    for (const [k, c] of entriesOf(v)) {
      if (walk(c, childPath(path, k), k)) below = true;
    }
    if (hit) match.add(path);
    if (below) anc.add(path);
    return hit || below;
  };
  walk(root, "$");
  return { match, anc };
}

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const TOKEN =
  /("(?:\\.|[^"\\])*")(\s*:)?|(\btrue\b|\bfalse\b)|(\bnull\b)|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

export function highlightLine(line: string) {
  let out = "";
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    out += esc(line.slice(last, at));
    const [all, str, colon, bool, nul, num] = m;
    if (str)
      out += `<span class="${colon ? "k" : "s"}">${esc(str)}</span>${colon ? esc(colon) : ""}`;
    else if (bool) out += `<span class="b">${bool}</span>`;
    else if (nul) out += `<span class="z">null</span>`;
    else out += `<span class="n">${num}</span>`;
    last = at + all.length;
  }
  return out + esc(line.slice(last));
}

export function highlightJSON(text: string) {
  return text
    .split("\n")
    .map((l) => `<span class="jv-line">${highlightLine(l)}</span>`)
    .join("");
}

export const SAMPLE = JSON.stringify(
  {
    name: "Ada Lovelace",
    role: "Mathematician & first programmer",
    active: true,
    born: "1815-12-10",
    age: null,
    score: 98.6,
    website: "https://en.wikipedia.org/wiki/Ada_Lovelace",
    favoriteColor: "#2dd4bf",
    bio: "Ada wrote what is widely considered the first algorithm intended for a machine, in her notes on Charles Babbage's Analytical Engine. She saw that computers could go beyond pure calculation, and might one day make music, art and more.",
    skills: ["analysis", "mathematics", "poetry", "writing"],
    address: {
      city: "London",
      country: "United Kingdom",
      geo: { lat: 51.5072, lng: -0.1276 },
    },
    projects: [
      {
        id: 1,
        title: "Notes on the Analytical Engine",
        year: 1843,
        tags: ["algorithm", "bernoulli"],
        published: true,
      },
      {
        id: 2,
        title: "Poetical Science",
        year: 1844,
        tags: [],
        published: false,
        notes: null,
      },
      {
        id: 3,
        title: "Correspondence with Babbage",
        year: 1840,
        tags: ["letters", "engine", "history"],
        published: true,
        links: { archive: "https://example.com/archive/lovelace", pages: 212 },
      },
    ],
    "full name": "Augusta Ada King, Countess of Lovelace",
    settings: { theme: "dark", notifications: { email: true, push: false } },
  },
  null,
  2,
);
