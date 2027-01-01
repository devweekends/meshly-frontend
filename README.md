# Meshly frontend

Meshly's dashboard and landing page: React 18, TypeScript, Vite and Tailwind CSS, with components in `src/components/ui`. It covers sign-up and sign-in, the community cloud and organization clouds, apps, VPSs, machines people share, the download page, the admin pages, and the privacy policy and terms.

Meshly is a DevWeekends project, open source under the MIT license. Its code lives in four repositories, each with its full history:

| Repository | What is in it |
| --- | --- |
| [meshly-control-plane](https://github.com/devweekends/meshly-control-plane) | the API, the database, the scheduler, the Labs API, the VPS gateway, the contracts and the docs |
| [meshly-agent](https://github.com/devweekends/meshly-agent) | what runs on shared machines: the agent, the `meshly` CLI and the desktop app |
| [meshly-frontend](https://github.com/devweekends/meshly-frontend) (this one) | the dashboard and landing page |
| [meshly-sdk](https://github.com/devweekends/meshly-sdk) | the JavaScript SDK for the Labs API |

## Safety first

Run the worm guard after every pull and before any npm command. It fails on the signs of the worm that hit Meshly's repository in October and November 2026, which hid code in npm scripts and build configs:

```bash
bash scripts/ci-guard.sh
```

Install without install scripts; the build doesn't need them:

```bash
npm ci --ignore-scripts
```

## Develop

```bash
npm run dev
```

The dev server proxies `/api`, `/download/` and `/install.sh` to a control plane on `127.0.0.1:9080` (see `scripts/dev-up.sh` in meshly-control-plane).

## Build

```bash
npm run build
```

The build lands in `dist/`. Each page's code is a file of its own, loaded when the page is first opened. `dist/pages.txt` lists every page's address, from `src/pages.ts`: the control plane answers 404 for any other. A new page goes in that file and in `routes` in `src/main.tsx`; the types make sure of both.

The control plane also serves the dashboard itself: it embeds a copy of this build in its `internal/cp/ui`, so `go build` there needs no Node. After a change here, build, copy `dist/` over meshly-control-plane's `internal/cp/ui`, and commit it there too.

## Vercel

The dashboard is moving to Vercel. `vercel.json` says how it is built and served:

- **Build:** the worm guard, then `npm ci --ignore-scripts`, then `npm run build` into `dist/`.
- **`/api/`** passes on to the control plane at `https://meshlycloud.com`, so the session cookie lives on the dashboard's own host and no CORS is needed.
- **Downloads and install scripts** (`/download/...`, `/install.sh`, `/install-gateway.sh`) redirect to the control plane, which serves them.
- **Every other path** serves `index.html` (the app's own routes). Vercel answers 200 for an address that is no page, where the control plane answers 404; the page says "Page not found" either way.
- **Security headers** keep other sites from framing the dashboard, as the control plane's own do (its `internal/cp/pages.go`): change both together.

WebSockets can't go through Vercel, so the VPS terminal asks the API for a single-use pass and connects to the control plane's address it comes with. The download page takes the control plane's address from `/api/v1/downloads`.

Machines, the CLI, the desktop app and Edorax's labs talk to the control plane's own address (WebSockets again), so that address stays on the server. If the control plane moves to another address, change it in `vercel.json`.

On the control plane, set `DASHBOARD_URL` to the dashboard's address on Vercel, and update the Google and GitHub sign-in callbacks (see meshly-control-plane's `docs/operations.md`, "A dashboard served from Vercel"). Preview deployments work with email and password; Google and GitHub sign-in come back to `DASHBOARD_URL` only.
