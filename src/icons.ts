/**
 * Icons drawn as XPM bitmaps.
 *
 * Front (color, 12×12): a padlock, its shackle in steel and its body in the account's color, three tones each, lit
 * from the top right as the BUSY design guidelines ask. Closed while the code is hidden, open while it is shown.
 * A clock disc in amber when the bar's clock cannot be trusted. Back (16 grays, 7×7): the same padlock, flat.
 */

const LOCK_CLOSED = [
  "....####....",
  "...##..##...",
  "..##....##..",
  "..##....##..",
  "..##....##..",
  ".##########.",
  ".##########.",
  ".####..####.",
  ".####..####.",
  ".##########.",
  ".##########.",
  "..########..",
];

/** The same lock with the right leg of the shackle out of the body. */
const LOCK_OPEN = LOCK_CLOSED.map((row, y) => (y === 3 || y === 4 ? "..##........" : row));

/** First row of the body: everything above it is the shackle. */
const BODY_TOP = 5;
const KEYHOLE = [7, 8];

/** A 12-pixel disc drawn with the midpoint circle algorithm: the same in all four quadrants. */
const DISC = [
  "....####....",
  "..########..",
  ".##########.",
  ".##########.",
  "############",
  "############",
  "############",
  "############",
  ".##########.",
  ".##########.",
  "..########..",
  "....####....",
];

const CLOCK_HANDS = [
  "............",
  "............",
  ".....##.....",
  ".....##.....",
  ".....##.....",
  ".....#####..",
  ".....#####..",
  "............",
  "............",
  "............",
  "............",
  "............",
];

const STEEL = { light: "#E6EBF2", base: "#A9B4C2", dark: "#5E6875" };

/** Builds an XPM2 image: `rows` use one character per pixel, `colors` maps those characters to hex colors. */
function xpm(rows: readonly string[], colors: Record<string, string>): string {
  const keys = Object.keys(colors);
  const header = `${rows[0].length} ${rows.length} ${keys.length + 1} 1`;
  return ["! XPM2", header, ". c none", ...keys.map((k) => `${k} c ${colors[k]}`), ...rows].join("\n");
}

function hex2(n: number): string {
  const s = Math.round(Math.max(0, Math.min(255, n))).toString(16).toUpperCase();
  return s.length === 1 ? `0${s}` : s;
}

/** `color` ("#RRGGBB" or "#RRGGBBAA") moved towards `to` by `amount` (0–1), as "#RRGGBB". */
function mix(color: string, to: number, amount: number): string {
  let out = "#";
  for (let i = 1; i <= 5; i += 2) {
    const c = parseInt(color.slice(i, i + 2), 16);
    out += hex2(c + (to - c) * amount);
  }
  return out;
}

const cache = new Map<string, string>();

/** The 12×12 padlock in an account's color: `open` while its code is shown. */
export function lockIcon(color: string, open: boolean): string {
  const key = `${color}:${open}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const shape = open ? LOCK_OPEN : LOCK_CLOSED;
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = "";
    for (let x = 0; x < 12; x++) {
      if (shape[y][x] !== "#") {
        row += KEYHOLE.includes(y) && (x === 5 || x === 6) ? "k" : ".";
      } else if (y < BODY_TOP) {
        // The shackle: its right leg and the top right of the arch catch the light, the left leg is in shadow.
        if (x >= 9 || (y === 0 && x >= 6) || (y === 1 && x === 8)) row += "S";
        else if (x <= 2 || (y === 1 && x === 3)) row += "s";
        else row += "m";
      } else if (y === BODY_TOP || x === 10) {
        // The body: the top and right edges are lit, the bottom and left ones in shadow.
        row += x === 10 && y === 10 ? "b" : "L";
      } else if (y === 11 || x === 1) {
        row += "D";
      } else {
        row += "b";
      }
    }
    rows.push(row);
  }
  const data = xpm(rows, {
    S: STEEL.light,
    m: STEEL.base,
    s: STEEL.dark,
    L: mix(color, 255, 0.5),
    b: color.slice(0, 7),
    D: mix(color, 0, 0.5),
    k: mix(color, 0, 0.82),
  });
  cache.set(key, data);
  return data;
}

/** The 12×12 amber clock: the bar's clock is not set, so no code can be right. */
export function clockIcon(): string {
  const hit = cache.get("clock");
  if (hit) return hit;
  const rows: string[] = [];
  for (let y = 0; y < 12; y++) {
    let row = "";
    for (let x = 0; x < 12; x++) {
      if (DISC[y][x] !== "#") row += ".";
      else if (CLOCK_HANDS[y][x] === "#") row += "g";
      else if (x - y >= 6) row += "l";
      else if (x - y <= -6) row += "d";
      else row += "b";
    }
    rows.push(row);
  }
  const data = xpm(rows, { l: "#FFE98A", b: "#F5C518", d: "#A87F00", g: "#3A2A00" });
  cache.set("clock", data);
  return data;
}

const BACK_CLOSED = ["..###..", ".#...#.", ".#...#.", "#######", "###.###", "###.###", "#######"];
const BACK_OPEN = ["..###..", ".#...#.", ".#.....", "#######", "###.###", "###.###", "#######"];

/** The 7×7 padlock of the back display, in one gray. */
export function backLock(open: boolean, tone: string): string {
  const key = `b:${open}:${tone}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const rows = (open ? BACK_OPEN : BACK_CLOSED).map((r) => r.replace(/#/g, "w"));
  const data = xpm(rows, { w: tone });
  cache.set(key, data);
  return data;
}
