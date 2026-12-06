/**
 * The accounts a person set up, read from the app's settings: up to six groups `account1` … `account6`.
 */
import { base32Decode, normalizeSecret } from "./totp.ts";

export const SLOTS = 6;

export interface Account {
  readonly name: string;
  /** "#RRGGBBFF", for the name and the padlock. */
  readonly color: string;
  /** The decoded secret; undefined when the text in Setup is not base32. */
  readonly secret: readonly number[] | undefined;
  readonly digits: number;
  readonly period: number;
  readonly demo: boolean;
}

/**
 * A public test key, not anyone's secret: it is the example in many TOTP guides and online generators, so anyone can
 * check that the demo codes match theirs. It lives here and not in settings.json, where a default value would be
 * kept on the bar as if it were a person's secret.
 */
const DEMO_SECRET = "JBSWY3DPEHPK3PXP";

export const DEMO: Account = {
  name: "Demo",
  color: "#4DA3FFFF",
  secret: base32Decode(DEMO_SECRET),
  digits: 6,
  period: 30,
  demo: true,
};

/** The color each slot has until the person picks one, so that accounts tell apart at a glance. */
const SLOT_COLORS = ["#4DA3FF", "#3DDC84", "#FFB020", "#FF6B9A", "#B48CFF", "#2ED3C6"];

function group(values: Record<string, unknown> | null, id: string): Record<string, unknown> | null {
  const g = values?.[id];
  return g !== null && typeof g === "object" ? (g as Record<string, unknown>) : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function color(value: unknown, fallback: string): string {
  const c = text(value);
  return /^#[0-9A-Fa-f]{6}$/.test(c) ? `${c.toUpperCase()}FF` : `${fallback}FF`;
}

/** The names on screen are ASCII: the bar's fonts draw other letters as boxes. */
function displayName(value: unknown, fallback: string): string {
  const name = text(value).replace(/[^\x20-\x7E]/g, "").trim();
  return name ? name.slice(0, 12) : fallback;
}

function decode(secret: string): number[] | undefined {
  try {
    return base32Decode(normalizeSecret(secret));
  } catch {
    return undefined;
  }
}

/** Every slot whose secret is filled in, in order. An empty list means: nothing set up yet. */
export function readAccounts(values: Record<string, unknown> | null): Account[] {
  const accounts: Account[] = [];
  for (let i = 1; i <= SLOTS; i++) {
    const g = group(values, `account${i}`);
    const secret = text(g?.secret);
    if (!secret) continue;
    accounts.push({
      name: displayName(g?.name, `Account ${i}`),
      color: color(g?.color, SLOT_COLORS[i - 1]),
      secret: decode(secret),
      digits: text(g?.digits) === "8" ? 8 : 6,
      period: text(g?.period) === "60" ? 60 : 30,
      demo: false,
    });
  }
  return accounts;
}
