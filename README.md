# HackUC3M ’27

Spanish event site, organizer editor, and priority waitlist. Cloudflare Workers via OpenNext; Cloudflare D1 stores content and waitlist membership. Amazon SES sends confirmations. The confirmed event is **19–20 February 2027, EPS · Campus de Leganés**.

## Local development

Use Node.js 22+ and `npm ci`, then:

```sh
npm run db:local
npm run dev
```

The public page is `/`, the editor is `/admin`, and the document pages are `/privacidad`, `/codigo-de-conducta` and `/creditos`. Local D1 data lives in `.wrangler/`, separate from production. `npm run preview` builds and runs in the Workers runtime. `npm run build`, `npm run lint` and `npm test` check the application.

## Structure and design

- `app/(landing)/`: the landing ("Los Ilustrados"), one component per section plus `landing.css` and `datos.ts` (agenda, figures and prize, not yet editable from the admin; tracks and companies live in D1 (`companies`, `company_roles`, `tracks`, migration `0002_empresas.sql`) and are shuffled on every request).
- `app/globals.css`: design tokens in `:root` and the shared components and micro-animations. Plain CSS, no Tailwind. `app/pie.tsx` is the shared footer; `app/interior.css` keeps the 404 styles; the organiser panel lives in `app/admin/` with its own `admin.css`.
- Document pages (`/privacidad`, `/codigo-de-conducta`, `/creditos`) share the template in `app/documento/`. Their text is Markdown in `contenido/*.md` (header, `##` sections, `>` margin note, `###`, lists, `**bold**`, links, `---` fleuron; see `lib/documento.ts`), read at build time, so the pages are static. `/creditos` is generated from `assets/creditos.json`.
- `public/grabados/`, `public/campus/`, `public/logos/`: engravings, skyline and logos served by the site. Every file in `public/grabados/` needs an entry in `assets/creditos.json` (`npm test` checks it).
- Fonts are loaded with `next/font/google` and served from the site's own domain.
- `DESIGN.md` is the design reference; `docs/diseno-landing.md` records why each decision was made.

Scroll animations run natively in CSS where `animation-timeline` exists (Chrome, Edge, Safari 26+) and through `app/desplazamiento.tsx` elsewhere (Firefox, older Safari). To check the fallback without Firefox, load the page in Playwright's Chromium with a route that rewrites `@supports (animation-timeline: view())` in every CSS response so it fails, plus an init script that makes `CSS.supports` return `false` for `animation-timeline`; `<html>` should get the `sv` class.

`npm test` checks the design tokens, the colour literals in `app/`, the engraving credits and the `lib/` unit tests (including the Markdown reader and every file in `contenido/`).

## Team workflow and deployment

Use a feature branch, push it to GitHub, and open a pull request. GitHub Actions runs lint and the full OpenNext/Cloudflare build. The workflow only validates; it has no deployment job or production credentials. Configure branch protection on `main` to require `Lint and Cloudflare build` and the team's chosen reviews.

Production is deployed by **Cloudflare Workers Builds**, using its native GitHub integration. In the existing `hackuc3m` Worker, go to **Settings → Builds → Connect repository** and select `AISC-Madrid/hackuc3m-website`. Authorize the Cloudflare GitHub application for this repository if prompted; do not create a second Worker.

Use these settings:

| Setting           | Value                                                   |
| ----------------- | ------------------------------------------------------- |
| Production branch | `main`                                                  |
| Root directory    | Repository root (`/`)                                   |
| Build command     | `npm run lint && npm run build:cloudflare`              |
| Deploy command    | `npm run db:remote && npx opennextjs-cloudflare deploy` |
| Build variable    | `NODE_VERSION=22`                                       |

Cloudflare creates or lets you select its build token; **no Cloudflare API token is needed in GitHub**. The selected Cloudflare build token must also have **Account → D1 → Edit**, because the deploy command applies database migrations. The automatically generated default token may need that permission added in Cloudflare's **My Profile → API Tokens**. Keep the AWS SES keys in the existing Worker's runtime secrets; do not put it in build variables.

### Preview builds

Pull request branches deploy as [Worker Previews](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/#configure-preview-builds). Previews inherit no bindings, vars or secrets from production; the `previews` block in `wrangler.jsonc` points them to a separate D1 database (`hackuc3m-preview`). Since previews have no AWS SES keys, they never send email. Do not add them with `wrangler preview base-config secret put`.

In **Settings → Build**, switch the Worker to Worker Previews (a one-time change), enable preview builds under **Branch control**, and set:

| Setting         | Value                         |
| --------------- | ----------------------------- |
| Preview command | `npm run preview:cloudflare`  |

That command applies the branch's migrations to the preview database (via `wrangler.preview-migrations.jsonc`) and runs `wrangler preview`. When you add a binding (D1, R2, KV…) at the top level, add it under `previews` too, pointing to a preview resource. Every branch shares the preview database; if branches leave it inconsistent, recreate it and run `npm run db:preview`.

Merge reviewed changes to `main`; Cloudflare then builds and deploys that commit. Disconnect the old Vercel deployment as part of the platform cutover so there is one production deployment path. Connecting GitHub, configuring the native build, changing DNS, and disconnecting Vercel are dashboard setup steps, not changes performed by a local deploy command.

## Cloudflare

The project is configured for the AISC Cloudflare account (`aisc.asoc@uc3m.es`). The `hackuc3m` D1 database is already created in Western Europe. Version database changes in `migrations/`; the Cloudflare deploy command applies them. Generate binding types after changing configuration with `npm run cf:typegen`. Use `npm run build:cloudflare` to validate locally and `npm run preview` for the local Workers runtime. Local development and review must not modify production.

`hackuc3m.com/*` is configured as a Worker route in `wrangler.jsonc`. Its DNS record must have the Cloudflare proxy enabled. The direct Worker address is https://hackuc3m.aisc-asoc.workers.dev.

## Organizer access

The editor API denies all access until configured. Create a Cloudflare Access self-hosted application covering **both** `hackuc3m.com/admin*` and `hackuc3m.com/api/admin/*`; allow only `aisc.asoc@uc3m.es` using email one-time PIN. Put the Access team hostname (e.g. `your-team.cloudflareaccess.com`, without `https://`) and application AUD into `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` in `wrangler.jsonc`, then submit the change through a PR. The backend validates the signed Access JWT, issuer, audience, expiry, algorithm, and organizer email. Forging the email header does not grant access. Company logos are uploaded from the editor to the private R2 bucket `hackuc3m-media` (binding `MEDIA`; local runs use Miniflare) and served at `/media/<key>`. The production bucket must exist before deploying. Start the dev server with `npm run dev` on `localhost`: with `-H 0.0.0.0`, Next builds request URLs with that host and the editor's same-origin check rejects saves made from `localhost`. With `next dev` (and only there: `NODE_ENV=development`), `/admin` and `/api/admin/*` open without login so the editor can be tried against local D1; `next build`, `npm run preview` and production always require Access.

The editor publishes date, venue, introduction, tracks, sponsor names/links, FAQs and waitlist status. It exports waitlist membership as CSV in original signup order. Confirmed sponsors are rendered as text links until logo management is added.

## Registration (closed)

`/inscripcion` and `POST /api/inscripcion` save a registration and email its owner a personal link. Both are **off** unless `INSCRIPCION_ABIERTA` is `"si"` and `INTERNA_URL` is set (`wrangler.jsonc`): the page is a 404 and the API answers 409. This site only creates registrations; viewing, editing and reviewing them happens in [hackuc3m-internal](https://github.com/AISC-Madrid/hackuc3m-internal), which owns the tables (its `migrations/`). `lib/inscripcion.ts` is a copy of the file with the same name there: change both.

If the email already has an account nothing is changed; its owner gets a 15-minute access link. The API answers the same in both cases. CVs and photos go to the private bucket `hackuc3m-privado` (binding `ARCHIVOS`), which this site never serves.

To try the whole journey locally, run `npm run db:local` in `hackuc3m-internal`, start it on another port (`npx next dev -p 3001`), and here:

```sh
printf 'INSCRIPCION_ABIERTA=si\nINTERNA_URL=http://localhost:3001\n' > .dev.vars
BASE_LOCAL=../hackuc3m-internal/.wrangler/state/v3 npm run dev
```

No email is sent: the link is printed in the terminal.

**Before merging:** create the buckets `hackuc3m-privado` and `hackuc3m-privado-preview`, or the deploy fails. **Before opening:** apply the internal migrations to production, deploy the internal site, and publish the final legal texts (then update `VERSION_TEXTOS`).

## Amazon SES

Email goes out through Amazon SES (API v2) in **eu-north-1** (Stockholm), from the AISC AWS account, which has production access there. **hackuc3m.com** is a verified SES identity with Easy DKIM and the custom MAIL FROM domain `mail.hackuc3m.com`; its three DKIM CNAMEs (DNS only, not proxied) and the `mail` MX and TXT records live in Cloudflare DNS.

The Worker signs requests with the access key of the IAM user `hackuc3m-worker-ses`. Its only permission is an inline policy allowing `ses:SendEmail` on `arn:aws:ses:eu-north-1:<account>:identity/hackuc3m.com` with the condition `ses:FromAddress = hola@hackuc3m.com`. Store the key as Worker secrets; never commit it:

```sh
wrangler secret put AWS_ACCESS_KEY_ID
wrangler secret put AWS_SECRET_ACCESS_KEY
```

The region is the `AWS_REGION` var in `wrangler.jsonc`. The sender is `HackUC3M <hola@hackuc3m.com>`; replies go to `aisc.asoc@uc3m.es`. Add the keys to `.dev.vars` only for local email testing. Without them, signups are still saved and confirmations remain pending. The editor can send pending confirmations in batches of five after configuration. These are real sends; they should be used only for consenting waitlist members. SES has no idempotency key, so `sendConfirmation` claims the row (`confirmation_sent_at`) before sending and releases it if SES rejects the message; concurrent sends skip a claimed row.

## Priority and registration

Share a pre-registration link like `https://hackuc3m.com/?ref=instagram#inscripcion` to track its source. Generate these links in the organizer panel (**Preinscritos → Crear un enlace**): type where it will be posted and copy the production URL; the label is derived from that name. Nothing is stored until someone signs up with it; the same block lists the labels in use with their signups and share. The landing keeps a valid label in `sessionStorage` for the rest of the tab's visit, so it survives navigating to other pages and back. Use a short channel label of up to 64 ASCII letters, digits, hyphens or underscores, starting with a letter or digit. The first signup for each email stores the label in lowercase. The organizer CSV shows it in the **Procedencia** column, which is blank for older signups and submissions without a valid label.

Each normalized email has one record. Repeated submissions preserve its original ID and timestamp. The database stores consent version and email status. Signup requests are limited to 60 per IP-derived ten-minute bucket; raw IPs are not stored. The form also has a honeypot, same-origin validation, server validation and a waitlist-open check.

The list records eligibility for priority; registration itself is a future flow. Before opening it, decide the early-access window and connect registration to verified email membership (or hashed invitation tokens). Columns are reserved for invitation tokens, expiry, invitation delivery, and registration. Do not infer a confirmed event place from waitlist membership. No registration invitations are sent automatically.

Before public launch, the organizer should confirm the final privacy contact/retention wording and complete email and Access configuration. No email key, signing secret or personal waitlist export belongs in Git.
