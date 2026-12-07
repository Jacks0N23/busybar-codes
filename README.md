# 2FA Codes

Your two-factor codes on your desk. 2FA Codes shows TOTP codes for up to six accounts on the BUSY Bar, hidden until you press OK, with a bar that shows how long each code stays valid. Codes are worked out on the bar itself, offline. The back screen lists your accounts for the people around you and never shows a code.

<img src="screenshots/front-1@8x.png" width="576" alt="The code of an account in big digits, with an open padlock and the time bar under it">
<img src="screenshots/front-2@8x.png" width="576" alt="An account with its code hidden: a closed padlock, the name and OK to show">
<img src="screenshots/front-3@8x.png" width="576" alt="Another account, in its own color, after a turn of the wheel">
<img src="screenshots/front-4@8x.png" width="576" alt="A code in its last seconds: the time bar has turned amber">
<img src="screenshots/front-5@8x.png" width="576" alt="The demo account, shown while no account is set up">
<img src="screenshots/back-1@8x.png" width="480" alt="The back display: the list of accounts, the open one marked, no code">
<img src="screenshots/back-2@8x.png" width="480" alt="The back display in demo mode, with where to add accounts">

## How to use

- **Start**: Shows the code at once; press again to hide it
- **Wheel turn**: Goes to the next or previous account and hides the code
- **Wheel press**: Shows or hides the code
- **Back**: Hides the code, or quits the app

A shown code turns over by itself and hides again after at least 30 seconds, at the end of its period, so it never vanishes while you type it. With no accounts the app shows a **Demo** account with the public test key `JBSWY3DPEHPK3PXP`: add that key to any authenticator app and compare.

## Settings

Change them in the BUSY Bar's local web interface (http://10.0.4.20 over USB): Apps, 2FA Codes. Text fields cannot be typed on the bar itself. A running app picks up the change within five seconds. There are six slots, **Account 1** to **Account 6**; a slot with an empty secret is skipped. Each has:

- **Name**: up to 12 letters, shown on the front screen.
- **Secret key**: the service's setup key in base32 (A–Z, 2–7). Spaces, dashes, lower case and `=` padding are fine. A key that is not base32 shows as "Bad secret".
- **Digits**: 6 (default) or 8.
- **New code every**: 30 (default) or 60 seconds.
- **Color**: of the name and the padlock. Each slot starts with its own.

Only SHA-1 is supported, as used by nearly every service.

**Already have the account in an authenticator app?** The bar needs the account's setup key. Some authenticator apps and password managers show it in the account's details; Google Authenticator does not. The easy way: on the service, set up the authenticator app again (often "Change" next to two-factor sign-in) and add the new key both to your phone and to the bar. Both then show the same codes.

To remove an account, clear its secret key; the bar drops it within five seconds. Neither the web page nor the bar shows a saved key, as in most authenticator apps: if you lose it, set up two-factor sign-in on the service again.

## Security

The BUSY Bar keeps app settings, secret keys included, as plain text: `sensitive` only hides the field on screen. They can be read through the bar's API over USB without a password, over Wi-Fi when its HTTP API is turned on, and through BUSY Cloud when the bar is linked to an account. Anyone with the bar in their hands, or with access to the BUSY account, can copy the keys. Do not add your most important accounts (bank, main email, password manager), and give the Wi-Fi HTTP API a password if you turn it on. Before you delete the app, clear every secret key: deleting an app can leave its settings, keys included, on the bar.

On its side the app draws codes only on the front display, only on request, hides them again by itself, never draws a digit of a code on the back display, and makes no network request: it talks only to the bar it runs on.

## How it is made

- `src/totp.ts`: base32, SHA-1, HMAC-SHA1, HOTP and TOTP in plain JavaScript: the bar's runtime has no `crypto.subtle`, no `TextEncoder` and no BigInt.
- `src/ui.ts`: both displays as pure functions of the state; `src/bar.ts` sends only the elements that changed, one request at a time.
- `tests/totp.test.ts`: the test vectors of RFC 6238, RFC 4226 and RFC 4648, and a comparison with Node's own crypto.

## Build, test and install

```sh
npm ci
npm test              # the TOTP test vectors, Node 24 or newer
npm run build         # dist/io.github.jacks0n23.codes.tgz
npm run app:install   # on a BUSY Bar connected over USB
```

Or open the folder in BUSY Bar Emulator and press Refresh.

Made for [BUSY Bar](https://busy.app).
