/**
 * What the two displays show. Every function here is pure: it turns the app's state into display elements, and
 * `Screen` in bar.ts sends only those that changed.
 *
 * The code itself is drawn on the front display only. The back display faces the people around the desk: it lists
 * the accounts and which one is open, never a digit of a code.
 */
import type { Account } from "./accounts.ts";
import type { Element } from "./bar.ts";
import { backLock, clockIcon, lockIcon } from "./icons.ts";
import { secondsLeft, totp } from "./totp.ts";

export interface State {
  /** Never empty: the demo account stands in while nothing is set up. */
  readonly accounts: readonly Account[];
  readonly index: number;
  /** The code of the selected account is on the front display. */
  readonly shown: boolean;
  /** OK was pressed on an account whose secret is not base32: say where to fix it. */
  readonly fixHint: boolean;
  /** False while the bar's clock is clearly not set: no code would be right. */
  readonly clockSet: boolean;
  /** Unix ms. */
  readonly now: number;
}

const WHITE = "#FFFFFFFF";
const DIM = "#FFFFFF99";
const WARN = "#FFC21AFF";
const ERROR = "#FF6B6BFF";
const GRAY_LOCK = "#8A8F98FF";

const TEXT_X = 16;
const LINE_1 = 0;
const LINE_2 = 8;
/** The time bar under the code: from the text's left edge to one pixel before the scroll bar. */
const BAR_X = TEXT_X;
const BAR_Y = 13;
const BAR_W = 54;
/** The bar turns amber this many seconds before the code changes. */
const WARN_S = 5;

function text(
  id: string,
  value: string,
  x: number,
  y: number,
  font: string,
  color: string,
  extra: Record<string, unknown> = {},
): Element {
  return { id, type: "text", text: value, x, y, font, color, align: "top_left", ...extra };
}

function rect(id: string, x: number, y: number, width: number, height: number, color: string, extra: Record<string, unknown> = {}): Element {
  return { id, type: "rectangle", x, y, width, height, fill: "solid", fill_colors: [color], border_width: 0, ...extra };
}

function icon(data: string): Element {
  return { id: "f_icon", type: "xpmbitmap", data, x: 1, y: 2, align: "top_left" };
}

/** "123 456" or "1234 5678": two halves, as authenticator apps show them. */
export function grouped(code: string): string {
  const half = code.length / 2;
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

/** Where the shown account is in the list: a 1 px track on the right edge with a thumb, like a scroll bar. */
function scrollbar(position: number, total: number): Element[] {
  if (total < 2) return [];
  const thumb = Math.max(2, Math.floor(16 / total));
  const y = Math.round(((16 - thumb) * position) / (total - 1));
  return [
    rect("f_sbtrack", 71, 0, 1, 16, "#FFFFFF1F"),
    rect("f_sbthumb", 71, y, 1, thumb, DIM, { z_index: 1 }),
  ];
}

/** The account's name on the first line, clipped to the space before the scroll bar. */
function nameLine(account: Account): Element {
  return text("f_line1", account.name, TEXT_X, LINE_1, "small", account.color, { width: BAR_W });
}

/**
 * Every front state uses the same five elements, so that a change of state is one request that replaces them: no
 * moment with nothing on screen, and none with two states on top of each other. What a state does not use is drawn
 * empty: a text with no letters, a bar with no color.
 */
const NO_LINE = text("f_line2", "", TEXT_X, LINE_2, "small", "#00000000");
const NO_TRACK = rect("f_track", BAR_X, BAR_Y, 1, 1, "#00000000");
const NO_BAR = rect("f_bar", BAR_X, BAR_Y, 1, 1, "#00000000", { z_index: 1 });

function front(state: State): Element[] {
  if (!state.clockSet) {
    return [
      icon(clockIcon()),
      text("f_line1", "Clock not set", TEXT_X, LINE_1, "small", WHITE),
      text("f_line2", "Connect Wi-Fi", TEXT_X, LINE_2, "small", DIM),
      NO_TRACK,
      NO_BAR,
    ];
  }

  const account = state.accounts[state.index];
  const position = scrollbar(state.index, state.accounts.length);

  if (!account.secret) {
    return [
      icon(lockIcon(GRAY_LOCK, false)),
      nameLine(account),
      text("f_line2", state.fixHint ? "Fix in Setup" : "Bad secret", TEXT_X, LINE_2, "small", state.fixHint ? WHITE : ERROR),
      NO_TRACK,
      NO_BAR,
      ...position,
    ];
  }

  if (!state.shown) {
    return [
      icon(lockIcon(account.color, false)),
      nameLine(account),
      text("f_line2", "OK to show", TEXT_X, LINE_2, "small", DIM),
      NO_TRACK,
      NO_BAR,
      ...position,
    ];
  }

  const seconds = state.now / 1000;
  const code = grouped(totp(account.secret, seconds, account.period, account.digits));
  const left = secondsLeft(seconds, account.period);
  const filled = Math.max(1, Math.round((BAR_W * left) / account.period));
  return [
    icon(lockIcon(account.color, true)),
    // Six digits fit in the biggest font next to the padlock; eight take the compact one made for PIN codes.
    account.digits === 6
      ? text("f_line1", code, TEXT_X, 0, "extra_large", WHITE)
      : text("f_line1", code, TEXT_X, 2, "condensed", WHITE),
    NO_LINE,
    rect("f_track", BAR_X, BAR_Y, BAR_W, 1, "#FFFFFF26"),
    rect("f_bar", BAR_X, BAR_Y, filled, 1, left <= WARN_S ? WARN : DIM, { z_index: 1 }),
    ...position,
  ];
}

/** Back display: 160×80 in grays, the right 12 px belong to the firmware's status bar. */
const BACK_W = 148;
const ROW_H = 11;
const LIST_Y = 15;

function back(state: State): Element[] {
  const b = (e: Element): Element => ({ ...e, display: "back" });
  const demo = state.accounts.length === 1 && state.accounts[0].demo;
  const elements: Element[] = [
    b(text("b_title", "2FA CODES", 2, 1, "small", "#888888FF")),
    b(rect("b_rule", 2, 11, BACK_W - 4, 1, "#444444FF")),
  ];
  if (demo) elements.push(b(text("b_tag", "DEMO", BACK_W - 2, 1, "small", WHITE, { align: "top_right" })));

  if (!state.clockSet) {
    elements.push(
      b(text("b_l1", "CLOCK NOT SET", 2, 18, "bold", WHITE)),
      b(text("b_l2", "Codes depend on the exact time.", 2, 34, "small", "#AAAAAAFF")),
      b(text("b_l3", "Connect the bar to Wi-Fi", 2, 45, "small", "#AAAAAAFF")),
      b(text("b_l4", "so it can set its clock.", 2, 56, "small", "#AAAAAAFF")),
    );
    return elements;
  }

  state.accounts.forEach((account, i) => {
    const y = LIST_Y + i * ROW_H;
    const selected = i === state.index;
    const open = selected && state.shown;
    // A mark on the left edge, not a filled row: the back display draws a rectangle over text whatever its z_index.
    if (selected) elements.push(b(rect("b_mark", 0, y, 2, 9, WHITE)));
    elements.push(
      b({ id: `b_lock${i}`, type: "xpmbitmap", data: backLock(open, selected ? "#FFFFFF" : "#777777"), x: 5, y: y + 1, align: "top_left" }),
      b(text(`b_name${i}`, account.name, 16, y, "small", selected ? WHITE : "#999999FF")),
    );
    const note = !account.secret ? "BAD SECRET" : open ? "OPEN" : "";
    if (note) elements.push(b(text(`b_note${i}`, note, BACK_W - 3, y, "small", selected ? WHITE : "#999999FF", { align: "top_right" })));
  });

  if (demo) {
    elements.push(
      b(text("b_h1", "ADD YOUR ACCOUNTS IN SETUP:", 2, 32, "small", "#888888FF")),
      b(text("b_h2", "Bar's web page > Apps >", 2, 43, "small", "#AAAAAAFF")),
      b(text("b_h3", "2FA Codes > Setup", 2, 52, "small", "#AAAAAAFF")),
      b(text("b_h4", "Over USB: http://10.0.4.20", 2, 66, "small", "#888888FF")),
    );
  }
  return elements;
}

/** Every element of both displays for this state. */
export function frame(state: State): Element[] {
  return [...front(state), ...back(state)];
}
