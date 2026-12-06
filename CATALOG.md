**Your two-factor codes, on your desk.** 2FA Codes turns the BUSY Bar into an authenticator: TOTP codes for up to six accounts, worked out on the bar itself and hidden until you press OK.

You type a 2FA code many times a day: GitHub, AWS, Google, the VPN. Each time you pick up the phone, unlock it, find the app, and lose the thread of what you were doing. Here the code is a glance away, on a screen that is already in front of you.

## How it works

- The front screen shows the account in its color, with a closed padlock. Press **OK** or **Start**, and the code appears in big digits, with a bar under it that shows how long it stays valid. The bar turns amber in the last five seconds.
- While it is shown, the code turns over by itself. It hides again after at least 30 seconds, at the end of its period, so it never vanishes while you type it.
- Turn the wheel to go through your accounts. Switching hides the code.
- The back screen faces the room: it lists your accounts and which one is open, **never a digit of a code**.
- Codes are worked out on the bar, offline: no network requests, no server, no account.

## Try it before you set it up

With no accounts set up, the app shows a **Demo** account with the public test key JBSWY3DPEHPK3PXP, the example key of many TOTP guides. Add that key to any authenticator app or online TOTP generator: the codes match the bar's.

## Setup

Open the BUSY Bar's web page (http://10.0.4.20 over USB, or the bar's address on Wi-Fi), then Apps, 2FA Codes, Setup. Names and keys can be typed only there, not on the bar itself. For each account:

- **Name**: up to 12 letters, such as GitHub.
- **Secret key**: the setup key the service shows next to its QR code, often behind "Can't scan it?". It is base32: letters A to Z and digits 2 to 7. Spaces and dashes are fine.
- **Digits** (6 or 8) and **New code every** (30 or 60 seconds): most services use 6 digits every 30 seconds.
- **Color**: for the name and the padlock. Every slot has its own color from the start.

It works with services that use standard TOTP with SHA-1, as nearly all do: GitHub, Google, Microsoft, AWS, Cloudflare, Discord and many more. A key that is not base32 shows as "Bad secret" until you fix it.

## Security: please read

This is a convenience for everyday accounts, not a vault.

- The BUSY Bar keeps app settings, secret keys included, as plain text. A field marked as sensitive is only hidden on screen.
- Anyone who can reach the bar's API can read them: over USB, with no password; over Wi-Fi, when the HTTP API is turned on (it is off by default and can have a password); and through BUSY Cloud, when the bar is linked to your account.
- So anyone with your bar in their hands, or with access to your BUSY account, can copy your keys and make your codes. The same holds for every app that keeps a key or a token in its settings.
- **Do not add your most important accounts**, such as your bank, your main email or your password manager. Keep those on your phone.
- If you turn on the HTTP API over Wi-Fi, give it a password.

What the app does on its side: codes appear only on the front screen, only when you ask, and hide themselves again; the back screen never shows one; nothing leaves the bar.

## Good to know

- A code is only as right as the bar's clock. If the clock has not been set, the app says "Clock not set" instead of showing wrong codes.
- SHA-1 only for now. The rare service that asks for SHA-256 or SHA-512 will not match.
