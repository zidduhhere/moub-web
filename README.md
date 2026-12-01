# moub web

**moub** is a mobile-first marketing workspace for a business of one. A small team of AI teammates learns your brand, builds a brand kit, and turns approved briefs into posters, social posts, campaign plans and short videos.

This repository is the web version of the native moub app, built for hackathon round two (deadline 2 December 2026). It is a **prototype**: your brand, chats, projects and keys are stored in your browser, not in a database.

```bash
git clone https://github.com/zidduhhere/moub-web.git
cd moub-web
docker compose up --build
```

Open <http://localhost:3000>. No keys are needed to start; AI features switch on once you add them.

## Contents

- [Quick start](#quick-start)
- [What you can do](#what-you-can-do)
- [The team](#the-team)
- [Screens and addresses](#screens-and-addresses)
- [Architecture](#architecture)
- [API reference](#api-reference)
- [Keys, privacy and data](#keys-privacy-and-data)
- [Configuration](#configuration)
- [Docker](#docker)
- [Local development](#local-development)
- [Project structure](#project-structure)
- [Design rules](#design-rules)
- [Troubleshooting](#troubleshooting)
- [Limits](#limits)
- [Licences and credits](#licences-and-credits)

## Quick start

1. **Start the app** with the commands above.
2. **Sign in.** Without Auth0 configured, enter any email address. No code is sent or checked.
3. **Add keys.** Open **Settings** and paste an [OpenRouter](https://openrouter.ai/keys) key. Add [Sarvam](https://dashboard.sarvam.ai) for voice and [Google Gemini](https://aistudio.google.com/apikey) for AI video. You can also do this during setup.
4. **Set up your brand.** Talk with Wispr, or type your answers.
5. **Create.** Describe what you want on the home screen, check the plan, press **Generate**.

| Key | Needed for | Without it |
| --- | --- | --- |
| OpenRouter | Chat, brand design, images, campaigns, video scripts | No AI features |
| Sarvam | Speaking to moub, video voiceover | Type instead; videos are silent |
| Gemini | Rhea's AI video | Videos are made with Remotion in the browser |

## What you can do

### Set up a brand

- **Talk or type.** Speak in Malayalam, English or a mix. Speech comes back as English text, and moub extracts only the facts you stated, with a short quote as evidence. It asks about anything missing.
- **Design it.** Choose up to two voice traits, then pick colors, fonts (any Google Font), a logo and a tagline.
- **Brand board.** See the whole kit together and save it as a PDF through your browser's print dialog.

### Create with Wispr

Wispr asks short questions when something important is missing, then shows a **plan card**. Nothing is generated until you press **Generate**.

- The chat box has one main button: a **microphone** that turns into **Send** once you type.
- Pick an **aspect ratio** and **number of variations** in the chat box or on the plan card.
- Type `/` followed by a style name (for example `/minimal`) to add art direction.
- Attach up to three photos.
- **New creation** in the sidebar starts a clean chat; finished work stays in Projects.

| Output | Made by | Sizes |
| --- | --- | --- |
| Poster | Iris | A4, 18 × 24 in, 9:16, 4:5, 1:1, 16:9, 21:9 |
| Social creative | Iris | 4:5, 1:1, 3:4, 9:16, 1.91:1, 16:9 |
| Campaign plan | Milo | 2–4 posts |
| Video | Rhea | 9:16 or 16:9 |

### Edit pictures

Open a poster or social project and choose **Edit photo**.

| Tool | Does |
| --- | --- |
| Crop | Preset ratios, zoom, drag to position, rotate, flip |
| Adjust | Brightness and contrast |
| Colors | Saturation, hue, warmth, color tint with adjustable strength |
| Text | Draggable text in your brand fonts and any color |
| Logo | Place and resize your brand logo |

Editing runs in the browser and costs nothing. **Save** adds a new version and keeps the original. The **Ask Iris** box requests an AI change, which uses one image from your account.

### Campaigns

Milo returns a summary and a set of posts, each with a day, channel, visual brief and caption. **Make this creative** turns a post into its own Iris project. Check captions before publishing: the model can add claims you didn't give it.

### Video

**With a Gemini key**, Rhea writes a storyboard and Gemini Omni renders a short video.

**Without Gemini, or if it fails**, moub says so and uses Remotion: Rhea writes the scenes, your browser renders them, and a Sarvam voiceover is added when that key is set. You can edit the result in Video studio.

### Video studio

Open **Video studio** to build a video yourself, with no AI video cost.

1. Start a **Bold** (large words on your brand color) or **Photo** (full-screen pictures) video.
2. Edit up to 6 scenes: headline, supporting line, picture and length (up to 20 seconds each).
3. Choose vertical or landscape, colors, and whether to show the logo.
4. Optionally add a **Sarvam voiceover** in English or Malayalam (Priya, Ritu, Shubh or Aditya). Scenes lengthen to fit. Text is read as written, not translated.
5. Preview, then **Export video**. Download the file; a copy is saved to Projects.

Drafts save automatically. Browser rendering needs WebCodecs: Remotion lists Chrome 94+, Firefox 130+ and Safari 26+. moub has been tested in Chrome only.

### Projects

Search, filter by status and sort. The home screen shows your three most recent as compact cards. Revisions and edits are kept as versions.

### Learning memory

moub notes explicit preferences ("remember that…", "avoid…"), revision requests, plan edits and approvals. Visual lessons guide Iris and Rhea; copy lessons guide Milo. This is rule-based context, **not** model training. Review or delete lessons under **Account → Learning memory**.

## The team

| Agent | Role | On the web |
| --- | --- | --- |
| Wispr | Brand director and lead | Available |
| Milo | Campaign strategist | Available |
| Iris | Visual designer | Available |
| Rhea | Video producer | Available |
| Nora | SEO analyst | Not built |
| Axel | Ads specialist | Not built |

## Screens and addresses

Every screen has its own address, so reload and the browser's back button work.

| Screen | Address |
| --- | --- |
| Home, new creation | `/`, `/new` |
| Brand kit, Settings, Account | `/brand-kit`, `/settings`, `/account` |
| Projects | `/projects`, `/projects/{poster,social,campaign,video}` |
| One project, photo editor | `/project/{id}`, `/project/{id}/edit` |
| Video studio, one video | `/studio`, `/studio/{id}` |
| Team pages | `/team/{milo,nora,axel}` |
| Onboarding | `/onboarding/{step}` |

Wide screens have a docked sidebar that collapses to icons, with foldable groups. Phones have a bottom tab bar.

A project or video address works only in the browser that holds that data.

## Architecture

One conversational agent (Wispr) sits in front of fixed specialist pipelines. The browser holds the app's state; the server passes requests to AI providers and stores nothing about you.

```mermaid
flowchart TD
    subgraph Browser
      UI[React app] --> Local[(IndexedDB and localStorage)]
      UI --> Editor[Photo editor on canvas]
      UI --> Remotion[Remotion preview and rendering]
    end
    UI -->|JSON or WAV, plus own keys| API[Next.js route handlers]
    API --> Guard[Request guard and input limits]
    Guard --> OR[OpenRouter: chat and images]
    Guard --> SV[Sarvam: speech to text and text to speech]
    Guard --> GM[Gemini: video]
    Auth0[Auth0, optional] -.-> API
```

### How a creation flows

1. The browser sends the chat history to `/api/chat`. The model may call one of two tools: `ask` or `create`.
2. `create` renders a plan card. It never generates anything.
3. **Generate** creates a project and runs the pipeline for its output:

| Pipeline | Steps |
| --- | --- |
| Poster, social | `/api/creative` once per variation (it builds the prompt) → save each image |
| Campaign | `/api/campaign` → validated JSON plan → posts become Iris projects |
| Video | `/api/video` → script → Gemini video |
| Video fallback | `/api/video` (script only) → `/api/speak` per scene → Remotion render in the browser |

Model replies are checked before they reach the app (`parseCampaign`, `parseScript`, `parseExtraction`, `applyReply`). Saved workspace data is checked again when loaded (`normalizeWorkspaceData`).

### Rendering in the browser

- **Photo editor:** the preview and the saved file come from the same `render` function. Color changes are computed per pixel because Safari lacks canvas filters.
- **Remotion:** `ReelVideo` draws each frame from the video's data. The player previews it; `renderMediaOnWeb` encodes MP4 (H.264/AAC), or WebM (VP8/Opus) if MP4 isn't available. Compositions must stick to CSS the web renderer supports: no filters on Safari, no line clamping, no mixed z-index.

### Models

| Task | Model |
| --- | --- |
| Chat and writing | `google/gemini-3.8-flash` (OpenRouter) |
| Palette suggestions | `google/gemini-2.5-flash-lite` (OpenRouter) |
| Images | `openai/gpt-image-2.5-sunburst`, then `openai/gpt-image-2.5-flare` (OpenRouter) |
| Speech to English text | Sarvam `saaras:v4`, translate mode |
| Voiceover | Sarvam `bulbul:v3` |
| Video | `gemini-omni-1.2-flash` (Gemini API) |

Model ids change and get retired. They are set in `src/lib/server/ai.ts` and `src/lib/server/video.ts`.

### Stack

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, GSAP, Remotion 4, Node 24 in Docker. Tests use Node's built-in runner.

## API reference

The `POST` routes share a guard (`guarded` in `src/lib/server/ai.ts`) that:

- requires `Content-Type: application/json` (`audio/wav` for transcription),
- rejects cross-site requests,
- requires a session when Auth0 is configured,
- limits input sizes and returns safe messages as `{ "error": "..." }`.

The app sends keys as `x-moub-openrouter-key`, `x-moub-sarvam-key` and `x-moub-gemini-key`, each only to the routes that use it. If a header is absent, the server's `.env` value is used.

| Route | Request | Response | Keys |
| --- | --- | --- | --- |
| `POST /api/chat` | `{ history, brand, photos, choices, plan, memory }` | `{ message }` (text and tool calls) | OpenRouter |
| `POST /api/intake` | `{ text, focus? }` | `{ extraction }` | OpenRouter |
| `POST /api/suggest` | `{ kind: "voicePreview" \| "palettes" \| "taglines", brand, avoid? }` | `{ text }`, `{ palettes }` or `{ taglines }` | OpenRouter |
| `POST /api/logo` | `{ brand, style, direction?, refine? }` | `{ images }` (base64 PNGs) | OpenRouter |
| `POST /api/creative` | `{ brand, brief, output, presetId, variant, logo?, photos?, previous?, change?, shape?, memory? }` | `{ image }` | OpenRouter |
| `POST /api/campaign` | `{ brand, brief, posts, memory? }` | `{ plan }` | OpenRouter |
| `POST /api/video` | `{ brand, brief, presetId, memory?, scriptOnly? }` | `{ script, video }`, or `{ script }` | OpenRouter, Gemini |
| `POST /api/transcribe` | 16 kHz mono WAV, up to 30 seconds | `{ transcript }` in English | Sarvam |
| `POST /api/speak` | `{ text, language: "en-IN" \| "ml-IN", speaker }` | `{ audio, seconds }` (base64 WAV) | Sarvam |
| `POST /api/keys` | `{ openrouter?, sarvam?, gemini? }` | `{ accepted: true }` | Checks the keys sent |
| `GET /api/fonts` | none | `{ families, full }` | None |

Example:

```bash
curl -X POST http://localhost:3000/api/speak \
  -H 'Content-Type: application/json' \
  -H "x-moub-sarvam-key: $SARVAM_API_KEY" \
  -d '{"text":"Come and see us.","language":"en-IN","speaker":"priya"}'
```

Common statuses: `400` invalid input or rejected key, `401` sign-in required, `403` cross-site, `413` too large, `415` wrong content type, `429` quota, `502` provider failure, `503` key missing.

## Keys, privacy and data

### Keys

Keys entered in **Settings** are checked with the provider, then saved in the browser's local storage. They go to moub's server only with requests that need them, and the server does not store or log them. They are removed on sign-out.

Local storage can be read by any script running on the page, so **use keys with spending limits**. Keys from `.env` never reach the browser; Settings shows only their last four characters.

The compose file binds ports to `127.0.0.1` only, because anyone who can reach the app can spend credits from `.env` keys. Don't expose it publicly without sign-in configured.

### Where data lives

| Data | Location |
| --- | --- |
| Projects, chat, learning memory | IndexedDB `moub`, key `{user}/workspace` |
| Images, videos, attached photos | IndexedDB `{user}/image/…`, `{user}/photos/…` |
| Studio videos (scenes, pictures, audio) | IndexedDB `{user}/reels` |
| Brand and onboarding progress | localStorage `moub.onboarding.v1:{user}` |
| Keys, sidebar layout, prototype email | localStorage `moub.*` |

Clearing site data, signing out, or switching browser or port gives a fresh workspace. There is no sync.

### What leaves the browser

Briefs, brand facts, attached photos and images being revised go to OpenRouter; recordings and narration text to Sarvam; video prompts to Google. Remotion's renderer sends usage data (including the site's origin and your IP address) to Remotion. Fonts load from Google Fonts.

## Configuration

Optional. Copy `.env.example` to `.env`. Never prefix these with `NEXT_PUBLIC_`.

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Chat, writing and images |
| `SARVAM_API_KEY` | Speech and voiceover |
| `GEMINI_API_KEY` | AI video |
| `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET` | Email-code sign-in |
| `AUTH0_SECRET` | Session encryption: `openssl rand -hex 32` |
| `APP_BASE_URL` | If not served at `http://localhost:3000` |
| `PORT`, `DEV_PORT` | Host ports (3000 and 3001) |

Restart the containers after changing `.env`.

### Auth0 email codes (optional)

Sign-in with Auth0 is written but has not been set up or tested for this project.

1. Create a **Regular Web Application** (a native app client ID won't work).
2. Enable the **Passwordless OTP** grant type.
3. Under **Authentication → Passwordless**, enable **Email** for the application.
4. Add `http://localhost:3000/auth/callback` to Allowed Callback URLs and `http://localhost:3000` to Allowed Logout URLs.
5. Fill the four `AUTH0_*` variables and restart.

## Docker

| Goal | Command | Port |
| --- | --- | --- |
| Run the app | `docker compose up` | 3000 |
| Rebuild and run | `docker compose up --build` | 3000 |
| Rebuild automatically on changes | `docker compose up --build --watch` | 3000 |
| Hot reload for development | `docker compose --profile dev watch web-dev` | 3001 |
| Stop | `docker compose down` | |
| Stop and delete the volume | `docker compose down -v` | |

The production image is a multi-stage Node 24 Alpine build running Next's standalone server as a non-root user. Under `--watch`, each change rebuilds the image and replaces the container, so **reload open tabs**: they keep the old version until you do. The `moub-data` volume dates from earlier server-side key storage and is no longer used.

## Local development

Requires Node.js 24.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # unit tests
npm run lint
npm run build
```

Read `AGENTS.md` before changing Next.js code: this version differs from older ones, and its guides are in `node_modules/next/dist/docs/`.

### Tests

Unit tests cover the pure logic in `src/lib`: onboarding, routes, creative prompts, memory, keys, pipelines, saved-workspace validation, photo editor math, video scenes and voiceover timing. There is no committed browser test suite.

Before sharing a build, run `docker compose up --build` and walk through:

1. Sign in, set up a brand, save keys.
2. Ask for a poster, change the ratio, generate, then edit the photo.
3. Plan a campaign and make one post.
4. Ask for a video without a Gemini key; edit it in Video studio and export.
5. Reload on a project page, then use back and forward.

## Project structure

```text
src/
├── app/
│   ├── [[...slug]]/page.tsx   the app, for every address
│   ├── api/*/route.ts         server routes
│   └── globals.css            design tokens
├── components/                client UI
│   ├── onboarding.tsx, voice-intake.tsx, design-steps.tsx, brand-kit.tsx
│   ├── workspace.tsx, sidebar.tsx, home.tsx, plan-card.tsx
│   ├── workspace-store.ts     projects, chat and generation jobs
│   ├── projects.tsx, project-card.tsx
│   ├── photo-editor.tsx, editor-canvas.ts
│   ├── video-studio.tsx, reel-video.tsx, reel-export.ts, narrate.ts
│   └── settings.tsx, keys.tsx, key-store.ts
├── lib/                       logic shared by browser and server, with tests
│   └── server/                prompts, providers, key reading
└── proxy.ts                   Auth0 session handling
public/logos/                  provider logos
Dockerfile, docker-compose.yml
```

Where to change things:

| To change | Edit |
| --- | --- |
| Agent instructions and tools | `src/lib/server/skills.ts` |
| Output types and sizes | `src/lib/creative.ts` |
| A new address | `src/lib/routes.ts` |
| A video style | `src/lib/reel.ts` and `src/components/reel-video.tsx` |
| Voices and languages | `src/lib/voice.ts` |

## Design rules

- "moub" is always lowercase. The lead agent is **Wispr**.
- Dark only. Colors come from tokens in `src/app/globals.css`.
- Mobile first. Gate motion on `prefers-reduced-motion`.
- Text fields use the neutral `.field` style. The sign-in email is the one exception: it floods orange once valid.
- AI calls go through server routes. No key goes into the Docker image.
- Images and videos are only generated after the user presses a button.
- The Docker build must stay self-contained, and `docker compose up` must keep working.

## Troubleshooting

| Symptom | Likely cause and fix |
| --- | --- |
| "Add your … key" although you added one | Keys are saved per address. A key added on port 3001 isn't on 3000. Add it again in Settings. |
| A change you made isn't showing | Rebuild (`docker compose up --build`), then reload the tab. |
| A key is rejected | Check it was copied fully, the account is active, and the machine can reach the provider. |
| Voice does nothing | Add the Sarvam key, allow the microphone, and use `localhost` or HTTPS. |
| A video was made with Remotion | There is no Gemini key, or Gemini refused the request. |
| Video export fails | Use a recent Chrome. Keep the tab open; try fewer scenes. |
| "Voice needs updating" | The words or voice changed. Press **Update voiceover**. |
| Misspelled text in an image | Ask Iris to fix it, or cover it with the photo editor. |
| Port 3000 already in use | Stop the other server, or set `PORT`. |
| Data disappeared | Browser data was cleared, you signed out, or you're on another browser or port. |

Server errors are in `docker compose logs web`.

## Limits

- Data is stored in one browser; no accounts database or sync.
- Nora (SEO) and Axel (ads) are not built.
- Campaigns can't be scheduled or published.
- Gemini videos can't be revised, and the Gemini Omni path has not been tested with a real key. Remotion videos have no music.
- The photo editor has no undo (only Reset), object removal or freehand drawing, and leaving with the browser's back button discards unsaved edits.
- Browser rendering and the editor have been tested in Chrome only.
- Image and text quality depend on the provider models.

## Licences and credits

- **Remotion is not open source.** It is free for individuals, non-profits and for-profit organisations with up to 3 employees; others need a [company licence](https://www.remotion.dev/docs/license/terms). moub renders with `licenseKey: "free-license"`, which declares that eligibility. Change `src/components/reel-export.ts` if it doesn't apply to you.
- OpenRouter and Gemini marks are from [Simple Icons](https://simpleicons.org); the Sarvam mark is from Sarvam's brand assets. Trademarks belong to their owners.
- Brand fonts come from Google Fonts. The interface font, Sinteca, is bundled in `src/app/fonts`.
- This repository has no licence file of its own.
