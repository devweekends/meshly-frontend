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

The build lands in `dist/`. For now the control plane serves the dashboard itself: it embeds a copy of this build in its `internal/cp/ui`, so `go build` there needs no Node. After a change here, build, copy `dist/` over meshly-control-plane's `internal/cp/ui`, and commit it there too. Serving the frontend on its own (on Vercel) comes later.
