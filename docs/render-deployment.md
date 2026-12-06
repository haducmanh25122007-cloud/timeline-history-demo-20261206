# Render deployment — 06/12/2026

Deploy the complete website and AI gateway from branch `codex/render-ai`.

| Setting | Value |
| --- | --- |
| Service | `timeline-history-ai` |
| Runtime | Node 22 |
| Region | Singapore |
| Compute | Free, $0/month |
| Build | `node build.mjs` |
| Start | `node server.mjs --dist` |
| Health check | `/api/ai/status` |
| Environment | `HOST=0.0.0.0`, `AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.1-flash-lite` |
| Secret | `GEMINI_API_KEY`, entered only in Render |

Keep `AI_API_BASE_URL = ''` to serve the website and API at the same origin.
Render provides `PORT` and `RENDER_EXTERNAL_URL`; no local `.env` is included.
Free instances sleep when inactive. Gemini API usage follows the provider account's separate quota.

## Verified before deployment

- Node v24.22.1: `npm test` passed 115 tests, with no failures or skipped tests.
- Pinned deployment runtime Node v22.23.5: all 115 tests passed and `node build.mjs` succeeded.
- `npm run build` succeeded: 28 pages, 132 events, 132 questions, 119 files in `dist`.
- Exact configured credentials and common credential patterns were absent from all 322 publication candidate files. `.env` is ignored.
- Render's public-repository form was prepared with Free compute and Singapore region.

These checks establish local readiness. A successful Render deployment and real public chat still require observation after deployment.

## Check the deployed service

1. Open the service's actual HTTPS URL from Render.
2. Read `/api/ai/status`; expect `configured: true` and no credential fields.
3. Open **Hỏi AI**, ask about Apollo 11, then ask a follow-up question.
4. Confirm both responses and the source links, including at a narrow viewport.

## Stop or roll back

Suspend the service in Render to stop handling requests. To roll back, deploy the last known working commit using Render's manual deployment controls. To disable generated answers while retaining local lookup, remove `GEMINI_API_KEY` from the service environment and redeploy.
