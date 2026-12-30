# Inside Scabera Code

This repository contains the desktop application, tests, documentation and packaging tools. Start with `README.md` to run the window or `docs/EDITION.md` for private packaging and recovery.

## Follow a comparison

1. Start in `ui/app.tsx`. Trace the model picker, the Compare button and the submission of a single prompt to several targets. Attachments are copied into the message as text.
2. Open `src/engine.mjs` to see how local requests queue, stream replies and handle cancellation. The app keeps each response separate so you can inspect its own progress and result.
3. Compare the reply renderer in `ui/app.tsx` with the copy action. Markdown can hide formatting characters that are still present in the copied text.
4. Follow `src/history.mjs` to see which earlier messages appear in a follow-up. `src/protected-history.mjs` handles protection for saved text.

## Coding skills

`ui/skills.tsx` searches the bundled catalog in `skills/catalog.json` and inserts instructions into the composer. The guides are plain text. See `skills/README.md` for the upstream projects, changes and supplied licenses.

## Routing and verification

- `src/routing.mjs` groups tasks and ranks available local models. `src/model-memory.mjs` records outcomes with their replies.
- `ui/code-tools.tsx` contains ratings, the test file loader and Model memory. `src/verify-solution.mjs` and `src/verify-worker.mjs` run supported synchronous JavaScript checks in isolated QuickJS contexts.

## Desktop and local models

| Start here | What to look for |
| --- | --- |
| `ui/index.html` and `ui/brand.png` | The application shell and Scabera hat. |
| `src/main.mjs` and `src/preload.cjs` | The Electron window, user profile and operations exposed to the interface. |
| `src/providers/` and `src/runtime.mjs` | Connections to local Ollama and LM Studio servers, Unsloth Studio integration, file discovery and direct GGUF loading. |
| `src/integrations.mjs`, `src/providers/` and `ui/usage.tsx` | Optional Codex, Claude Code, Antigravity and Vibe connections. Scabera starts with cloud access off, shows cloud destinations in the composer and shows reported usage windows. |
| `src/host-client.mjs` and `src/local-host.mjs` | Requests to the local model process, loading and switching. |
| `src/backup.mjs` and `scripts/restore-backup.mjs` | Backup contents, checksums and restoring to a new profile. |
| `package.json` and `package-lock.json` | Commands, direct dependencies and locked versions. |
| `scripts/` and `test/` | Build and verification tools plus automated checks. |

## What you supply

Install dependencies and Electron using npm. Choose a compatible local model and inference runtime or install a supported agent and sign in separately. This package includes no model weights, training code, agent binaries, subscriptions, provider accounts, saved user records, credentials, signing keys or application downloads. Organization administration, server-side permissions, independent review and audit services stay outside this edition.

The Scabera Personal Use License 1.0 permits individuals to build and privately modify the covered materials for personal, noncommercial use. Read `LICENSE` in the source or `LICENSE-Scabera` beside the packaged documents. Section 4 covers sharing. Professional, client, organizational or revenue-generating use requires separate written permission from reda@scabera.com. See `THIRD_PARTY_NOTICES.md` for separately licensed materials.

Keep private test builds on devices you control. Windows distribution checks require approved signatures and digests. The Mac build still needs native testing, Developer ID signing, notarization and Gatekeeper checks.
