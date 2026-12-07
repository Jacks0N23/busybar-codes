/**
 * 2FA Codes: your two-factor codes on your desk.
 *
 * Time-based one-time passwords (TOTP) for up to six accounts, worked out on the bar itself: no network, no server.
 * Front display: the account, and its code once you press OK, with a bar that shows how long it stays valid; the code
 * hides itself again after half a minute. Back display: the account list for the people around you, never a code.
 */
import { DEMO, readAccounts, type Account } from "./accounts.ts";
import { APP, readSettings, Screen } from "./bar.ts";
import { frame } from "./ui.ts";

/** A shown code stays at least this long, then until its period ends, so it never vanishes halfway. */
const SHOW_MS = 30_000;
/** While nothing is shown, the clock is looked at this often: it may be set by then, or lost. */
const CLOCK_CHECK_MS = 60_000;
/** While no code is shown, the settings are read again this often: an account saved on the web page shows up on its own. */
const SETTINGS_CHECK_MS = 5_000;
/** A clock before this year has not been set: the bar starts from an old date until it learns the time. */
const FIRST_YEAR = 2025;

function report(err: unknown): void {
  console.error(`${APP}: ${String((err as Error)?.message ?? err)}`);
}

class App {
  private readonly screen = new Screen(report);
  private accounts: readonly Account[] = [DEMO];
  private index = 0;
  private shown = false;
  private hideAt = 0;
  private fixHint = false;
  private clockSet = true;
  private ready = false;
  private stopped = false;
  /** The settings as last read, to tell when they change; and whether a read is out now. */
  private settingsText = "";
  private reading = false;

  private ticker: ReturnType<typeof setTimeout> | undefined;
  private readonly clock = setInterval(() => this.checkClock(), CLOCK_CHECK_MS);
  private readonly settingsCheck = setInterval(() => void this.reload().catch(report), SETTINGS_CHECK_MS);
  private readonly unbind = listen("input", (event) => this.onInput(event));

  start(): void {
    void this.begin().catch((err) => {
      report(err);
      // Whatever failed, show what can be shown: the demo, or the accounts read so far.
      this.ready = true;
      this.draw();
    });
  }

  private async begin(): Promise<void> {
    const values = await readSettings();
    this.settingsText = JSON.stringify(values);
    this.useAccounts(readAccounts(values));
    this.ready = true;
    this.checkClock();
    this.draw();
  }

  /** The accounts to show, the demo when there are none; the selection stays on the same name where it can. */
  private useAccounts(accounts: readonly Account[]): void {
    const name = this.accounts[this.index].name;
    this.accounts = accounts.length > 0 ? accounts : [DEMO];
    const same = this.accounts.findIndex((a) => a.name === name);
    this.index = same >= 0 ? same : Math.min(this.index, this.accounts.length - 1);
    console.log(`${APP}: ${accounts.length > 0 ? `${accounts.length} account(s)` : "demo account"}`);
  }

  /** Reads the settings again; when they changed on the web page, shows the new accounts at once. */
  private async reload(): Promise<void> {
    if (!this.ready || this.stopped || this.shown || this.reading) return;
    this.reading = true;
    try {
      const values = await readSettings();
      // A read that failed changes nothing: the accounts on screen stay.
      if (values === null || this.stopped || this.shown) return;
      const text = JSON.stringify(values);
      if (text === this.settingsText) return;
      this.settingsText = text;
      this.fixHint = false;
      this.useAccounts(readAccounts(values));
      this.draw();
    } finally {
      this.reading = false;
    }
  }

  /** `Date.now()` on the bar is UTC whatever time zone the bar is set to, as TOTP wants it. */
  private checkClock(): void {
    const set = new Date(Date.now()).getUTCFullYear() >= FIRST_YEAR;
    if (set === this.clockSet) return;
    this.clockSet = set;
    if (!set) this.hide();
    this.draw();
  }

  private draw(): void {
    if (this.stopped || !this.ready) return;
    this.screen.show(
      frame({
        accounts: this.accounts,
        index: this.index,
        shown: this.shown,
        fixHint: this.fixHint,
        clockSet: this.clockSet,
        now: Date.now(),
      }),
    );
  }

  private reveal(): void {
    const account = this.accounts[this.index];
    if (!account.secret || !this.clockSet) return;
    const periodMs = account.period * 1000;
    this.shown = true;
    this.hideAt = (Math.floor((Date.now() + SHOW_MS) / periodMs) + 1) * periodMs;
    this.draw();
    this.schedule();
  }

  private hide(): void {
    this.shown = false;
    if (this.ticker !== undefined) clearTimeout(this.ticker);
    this.ticker = undefined;
  }

  /** While a code is shown, the next redraw just after the next whole second: the bar shrinks, the code turns over. */
  private schedule(): void {
    if (this.ticker !== undefined) clearTimeout(this.ticker);
    this.ticker = setTimeout(() => {
      this.ticker = undefined;
      if (!this.shown || this.stopped) return;
      if (Date.now() >= this.hideAt) this.hide();
      else this.schedule();
      this.draw();
    }, 1000 - (Date.now() % 1000) + 20);
  }

  private onInput(event: BusyInputEvent): void {
    if (this.stopped || !this.ready) return;

    if (event.key === "encoder") {
      const count = this.accounts.length;
      if (count < 2 && !this.shown) return;
      this.hide();
      this.fixHint = false;
      this.index = (((this.index + event.delta) % count) + count) % count;
      this.draw();
      return;
    }
    if (event.action !== "short") return;

    switch (event.key) {
      case "ok":
      case "start": {
        if (!this.clockSet) {
          this.checkClock();
          return;
        }
        if (!this.accounts[this.index].secret) {
          this.fixHint = !this.fixHint;
          this.draw();
          return;
        }
        if (this.shown) {
          this.hide();
          this.draw();
        } else {
          this.reveal();
        }
        break;
      }
      case "back":
        // Firmware 1.3.1 clears the app's screen on a short Back: whatever stays, draw it whole again.
        this.screen.invalidate();
        if (this.shown || this.fixHint) {
          this.hide();
          this.fixHint = false;
          this.draw();
        } else {
          this.stop();
        }
        break;
    }
  }

  /** Releases every timer and the input handler: with nothing left, the app ends and the BUSY Bar takes the screen. */
  private stop(): void {
    this.stopped = true;
    this.hide();
    clearInterval(this.clock);
    clearInterval(this.settingsCheck);
    this.screen.close();
    // Not from inside the handler that is running now: the app would end while it still runs.
    setTimeout(this.unbind, 0);
  }
}

new App().start();
