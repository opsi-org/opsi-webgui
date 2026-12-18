<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./frontend/app/assets/images/opsi-webgui-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="./frontend/app/assets/images/opsi-webgui-light.svg">
    <img src="./frontend/app/assets/images/opsi-webgui-light.svg" alt="opsi-webgui" width="220">
  </picture>
</p>

<p align="center">
  <a href="https://www.gnu.org/licenses/agpl-3.0">
    <img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg" alt="License: AGPL-3.0">
  </a>
  <a href="https://docs.opsi.org/opsi-docs-en/4.3/gui/webgui.html">
    <img src="https://img.shields.io/badge/Documentation-docs.opsi.org-green.svg" alt="Documentation">
  </a>
  <a href="https://opsi.org/de/blog/">
    <img src="https://img.shields.io/badge/Blog-opsi.org-blue.svg" alt="Blog">
  </a>
  <img src="https://img.shields.io/badge/nuxt-4-00DC82?logo=nuxt.js" alt="Nuxt 4">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript" alt="TypeScript">
</p>

**OPSI-WebGUI** is the browser-based management interface for [OPSI](https://www.opsi.org). Manage clients, deploy software, configure servers and inspect logs from your browser.

![OPSI-WebGUI clients overview](./screenshots/readme/opsi-webgui-clients.png)

## Install

### Package manager

```bash
sudo apt update && sudo apt install opsi-webgui
sudo systemctl restart opsiconfd
```

Open `https://<SERVER>:4447/addons/webgui/app`.

### Manual addon upload

Download [opsi-webgui.zip](https://tools.43.opsi.org/stable/opsi-webgui.zip) and upload it via the opsiconfd admin interface at `https://<SERVER>:4447/admin/#addons`.

If an update does not take effect, remove `/usr/lib/opsiconfd/addons/webgui` so opsiconfd uses `/var/lib/opsiconfd/addons/webgui`.

## Development

Open this repository in VS Code and choose **Reopen in Container**. After initialization, run project commands inside the container under `/workspace`.

Developer-facing behavior specifications are in [OpenSpec](./openspec/specs/).

## Testing

Tests use **Vitest** for frontend units, **pytest** for backend integration, and **Playwright** for E2E, visual regression and accessibility. The shared UI runner (`frontend/tests/e2e/runner/runUITest.ts`) runs in Docker against a real `opsiconfd` backend and checks workflows, screenshots and WCAG 2.1 AA.

|          | Chromium (merge requests) | Firefox (nightly) |
| -------- | ------------------------- | ----------------- |
| Locale   | DE                        | DE + EN           |
| Theme    | Light                     | Light + Dark      |
| Viewport | Desktop                   | Desktop + Mobile  |

The Firefox nightly matrix also generates documentation and marketing screenshots as CI artifacts.

### Frontend unit tests

```bash
cd frontend
pnpm run test:unit
pnpm run test:unit:coverage
```

Security and performance tests:

```bash
pnpm exec vitest run tests/unit/security/
pnpm exec vitest run tests/unit/performance/
```

### E2E tests

Run Playwright tests through the dev-container wrapper:

```bash
scripts/dev-e2e.sh
```

Port settings come from `docker/.env`. The wrapper uses `OPSICONFD_PORT` (default `4447`); direct Playwright runs default to `3000`. Use `--live` with a running Nuxt dev server to target `ADDON_DEV_PORT` (default `3000`).

Run the Firefox locale/theme matrix or update visual baselines with:

```bash
E2E_BROWSER=firefox E2E_PIPELINE_SOURCE=schedule scripts/dev-e2e.sh
scripts/dev-e2e.sh -u
```

### Backend tests

```bash
cd docker/opsiconfd
uv sync
.venv/bin/python -m pytest /workspace/backend/tests -v
```

## Contributing

Bug fixes and useful features are welcome. Please open an issue and discuss the proposal before creating a pull request, to ensure it fits project needs and avoid unnecessary review effort. We are not accepting UI/UX pull requests while the redesign is underway, but suggestions are welcome in issues.

### Reporting issues

Report issues on [GitHub Issues](https://github.com/opsi-org/opsi-webgui/issues) with the OPSI-WebGUI version, reproduction steps and expected versus actual behavior. The version appears on the login page or top bar.

### Security vulnerabilities

Do not open public issues for security bugs. Report them confidentially to [security@opsi.org](mailto:security@opsi.org).

### Translations

Translations are managed on [Transifex](https://app.transifex.com/opsi-org/opsiorg/opsi-webguijson/). Completed translations are included in future releases.

## License

[AGPL-3.0](LICENSE) Copyright (c) uib GmbH &lt;info@uib.de&gt;
