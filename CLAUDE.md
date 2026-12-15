# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Session Handoff & Deployment Notes

- Latest handoff context: [docs/handoff/handoff-20261211-2224.md](docs/handoff/handoff-20261211-2224.md).
- Production hosting is Cloudflare Pages project `namngaymephai` (not Git-connected; deployed via Wrangler):
  - Set `$env:CLOUDFLARE_ACCOUNT_ID = '97e2a9a8e38a7303432d6b6f24b97020'` before running `npx wrangler pages deploy dist --project-name namngaymephai --branch main` (default shell account ID may differ).
  - To check what is live, compare the `app-*.js` hash in `https://namngaymephai.com/app/` with `dist/app/index.html`.
- `git push origin main` on this machine has hit a proxy CA error (`SEC_E_UNTRUSTED_ROOT`) before.
