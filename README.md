୨୧ ♡ PRINCESS BOT ♡ ୨୧

A powerful, customizable WhatsApp bot with a soft, girly style—cute hearts, bows, and pretty details in selected places, while keeping messages clear and readable. 🎀

Princess Bot brings together group moderation and protection, command tools, automation, media utilities, owner controls, and flexible settings in one project.

♡ Group protection: anti-link, anti-spam, bad-word filters, group mentions, and status controls
♡ Custom commands, aliases, prefix and bot-name settings
♡ Private and public modes with owner and group controls
♡ Welcome messages, warnings, moderation, and group management
♡ AI, media, search, utility, contact, and messaging commands
♡ Stylish princess-themed menus, reactions, and automatic replies

## Setup

1. Fork or clone this repository.
2. Install dependencies with `npm install`.
3. Copy `.env.example` to `.env` and fill in your own values.
4. Configure your owner number and deployment settings.
5. Deploy to Railway or another supported Node.js host.
6. Pair WhatsApp using the bot's supported setup flow.

See `PRINCESS-API-KEYS.md` for optional service keys and setup notes.

## Important

- Never commit WhatsApp session/auth files, passwords, or private API keys.
- Configure persistent storage for authentication data on your hosting platform.
- Third-party APIs may have usage limits, pricing, or availability changes.
- Test moderation settings in a private test group before enabling them widely.

୨୧ Made with love, cute details, and powerful tools. ♡


## Railway Pairing Website API

The separate pink-and-white pairing website talks to the bot's HTTP API:
- `GET /api/status` — reports service availability, WhatsApp connection state, and linked session count.
- `POST /api/pair` with JSON `{"number":"2348012345678"}` — requests a real WhatsApp pairing code.

Railway deployment notes:
1. Deploy this repository as a Node.js service with `npm start`.
2. Add a Railway persistent Volume mounted at `/data`.
3. Set `DATA_PATH=/data` and `SESSION_PATH=/data/auth_info` so the WhatsApp login survives restarts.
4. Set `PAIRING_SITE_ORIGIN` to your deployed website's exact origin (for example, `https://your-site.example`). Use `*` only temporarily while testing.
5. Railway supplies the `PORT` environment variable; the pairing API listens on it automatically.
6. Set your own `OWNER_NUMBER` and any needed bot environment values in Railway Variables. Never commit real API keys or auth/session files.

The pairing API supports one WhatsApp account/session for this bot instance. Once that account is linked, the website will report one connected session and new pairing requests will be refused until the stored session is reset. Do not delete the Railway volume unless you intend to unlink/reset the bot.
