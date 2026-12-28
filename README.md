<div align="center">
  <a href="https://tury.dev"><img src="https://tury.dev/logo.svg" alt="Turystack" width="88" height="88" /></a>
  <h1>@turystack/frontend-config</h1>
  <p>Biome, TypeScript, Vitest and Vite presets for Turystack web apps.</p>
  <p>
    <a href="https://www.npmjs.com/package/@turystack/frontend-config"><img src="https://img.shields.io/npm/v/@turystack/frontend-config" alt="npm version" /></a>
    <a href="https://github.com/turystack/frontend-config/actions/workflows/validate.yml"><img src="https://github.com/turystack/frontend-config/actions/workflows/validate.yml/badge.svg?branch=main" alt="Validate" /></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript" /></a>
    <a href="https://github.com/turystack/frontend-config/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license" /></a>
  </p>
  <p>
    <a href="https://tury.dev/libs/frontend-config">Documentation</a> ·
    <a href="https://www.npmjs.com/package/@turystack/frontend-config">npm</a> ·
    <a href="https://github.com/turystack/frontend-config/issues">Issues</a>
  </p>
</div>

## What it solves

Shared biome, TypeScript, Vitest and Vite build config for turystack web apps. The test harness and the E2E suite live in `@turystack/react-testing` (web) and `@turystack/native-testing` (native).

- **Presets by specifier:** `/biome`, `/tsconfig.web`, `/vitest` and `/vite`.
- **A page budget:** the build fails when the first load or a page goes over it.
- **A skeleton in `index.html`**, on screen before the scripts arrive.

## Installation

```bash
pnpm add -D @turystack/frontend-config
```

## Presets

```json
{
  "extends": ["@turystack/frontend-config/biome"]
}
```

Available: `@turystack/frontend-config/biome`, `@turystack/frontend-config/tsconfig.web`, `@turystack/frontend-config/vitest`, `@turystack/frontend-config/vite`

## The build

`webBuild` is one plugin for every web app of a product: what every page opens with goes out in one file, what half of the routes share in another, the rest is split by route, and the build fails over the budget.

```ts
import { webBuild } from '@turystack/frontend-config/vite'

export default defineConfig({
  plugins: [
    webBuild({
      budget: {
        firstLoad: 330, // gzipped kB of what index.html asks for
        page: 700, // the first load, the layouts around the page and the page
      },
      skeleton: {
        frames: [{ layout: 'sidebar' }], // or 'split', 'centered', each with a condition
      },
    }),
  ],
})
```

`skeleton` writes the outline of the app into `index.html`, drawn by `LayoutSkeleton` of `@turystack/react-ui`: it is on screen with the stylesheet, seconds before the scripts on a weak connection, and leaves when the app draws its own `Layout`.

## Documentation

**https://tury.dev/libs/frontend-config**

## Development

```bash
pnpm install
pnpm check:types
pnpm check:baseline
pnpm check:fixtures
```

## License

[MIT](https://github.com/turystack/frontend-config/blob/main/LICENSE) © Turystack
