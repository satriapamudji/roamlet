# Roamlet

**Offline-first group travel Telegram Mini App (and standalone PWA) with a built-in local Telegram Host & Bot Emulator.**

Roamlet eliminates the two biggest failures in group travel planning: friends refusing to install another app/create accounts, and travel apps breaking with blank screens or paywalls when roaming offline.

- **Dual-Mode `HostBridge`:** Runs natively inside Telegram (`window.Telegram.WebApp`), inside our local split-screen **Telegram Host Emulator**, or standalone as an offline-capable mobile PWA.
- **Spec-Compliant `initData` Auth:** Real HMAC-SHA-256 signing and backend verification without external Telegram accounts or internet access.
- **Staggered-Arrival Group Itineraries + Offline City POI Packs:** Bundled offline Tokyo & Lisbon POI datasets with coordinates, opening hours, and multi-member flight arrival awareness.
- **Multi-Currency Expense Ledger:** Integer minor-unit accounting (`JPY`, `USD`, `EUR`, `GBP`, `SGD`) with frozen FX snapshots and live Bot chat digests.

## Quickstart

```bash
npm install
npm run build
npm test
npm run dev
```

- **Local Telegram Host Emulator (Recommended entry):** `http://localhost:5175`
- **Standalone Mini App / PWA:** `http://localhost:5174`
- **API & Mock Telegram Bot Server:** `http://localhost:4002`

## Workspace Layout

- `packages/core` (`@roamlet/core`) — Shared domain types, universal pure-TS Telegram `initData` HMAC-SHA-256 signer/verifier, minor-unit currency helpers, Zod schemas, and bundled offline Tokyo/Lisbon POI packs.
- `apps/api` (`@roamlet/api`) — Fastify REST API + `better-sqlite3` (WAL mode) + TMA `initData` auth middleware + Mock Telegram Bot command/message engine.
- `apps/miniapp` (`@roamlet/miniapp`) — React + Vite + Tailwind mobile-first Mini App & PWA with IndexedDB offline cache (`idb`) and pluggable `HostBridge`.
- `apps/tg-emulator` (`@roamlet/tg-emulator`) — Desktop split-screen simulator with a mock Telegram Group Chat (persona switcher + slash commands + inline buttons) and a 390×844 WebView phone shell (theme, keyboard height, and Airplane Mode toggles).

## License

MIT — see [LICENSE](./LICENSE).
