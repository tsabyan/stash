# mymind browser extension

Manifest V3 extension to save the current page to mymind in one click.

## Load it (development)

1. Make sure the app is running at the `APP_URL` in `config.js`
   (defaults to `http://localhost:3000`).
2. Open `chrome://extensions`.
3. Enable **Developer mode** (top-right).
4. Click **Load unpacked** → select this `extension/` folder.
5. Pin the extension, click it, sign in with your mymind account, then **Save to mymind**.

## Config

Edit `config.js`:

- `SUPABASE_URL` / `SUPABASE_ANON_KEY` — public Supabase values (same as the web app).
- `APP_URL` — your deployment URL. Update for production and add it to
  `host_permissions` in `manifest.json`.

## How auth works

The popup signs in against Supabase Auth (REST) and stores the session in
`chrome.storage.local`. Saving calls the app's `POST /api/capture` with the
access token as a Bearer header; the token is refreshed automatically on 401.
No cookies, so it works cross-origin from the extension.
