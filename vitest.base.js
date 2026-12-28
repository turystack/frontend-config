import { fileURLToPath } from 'node:url'
import { coverage, FLOOR } from '@turystack/config/vitest'
import { defineConfig } from 'vitest/config'

/**
 * The default test configuration for a Turystack frontend.
 *
 * Same two decisions as the backend, for the same reasons: a suite that passes
 * with no tests is a gate that cannot fail, and the floor is a number rather
 * than an intention. The number itself is the backend's too — it comes from
 * `@turystack/config`, which is what stops the two from drifting apart.
 */
export { FLOOR }

const SETUP = fileURLToPath(new URL('./vitest.setup.js', import.meta.url))

export function web({ plugins, setupFiles = [], ...overrides } = {}) {
	return defineConfig({
		// Plugins are a Vite concern, not a test one. They used to be spread into
		// `test` along with everything else, where Vitest silently ignored them —
		// so the React plugin was absent from every generated app's test run and
		// the first `.tsx` test failed on syntax it should have understood.
		plugins,
		resolve: {
			// The cleanup setup file lives in this package; its import of Testing
			// Library is resolved from the app's root instead, so it finds the
			// app's copy — the one whose mounted trees the tests filled.
			dedupe: ['@testing-library/react'],
			// `@/` means the src of whichever package the importing file belongs
			// to: an app's test that reaches a workspace package through its
			// `development` export reads that package's own `@/`, not the app's.
			tsconfigPaths: true,
		},
		test: {
			// The business scope of `@turystack/proof-mode-gates`, which
			// `coverage()` reads: an SPA's features, ui, hooks and support. Routes
			// (`TST-9`, `RTE-7`: proved by the app's e2e project), the router,
			// `main.tsx`, `~sdk` and `routeTree.gen.ts` are outside it — for the
			// gate and the floor alike, from one list.
			coverage: coverage(),
			environment: 'jsdom',
			passWithNoTests: false,
			...overrides,
			// Unmounts every render after each test (Testing Library's own
			// auto-cleanup needs `globals`, which the preset leaves off). An app's
			// setup files run after it, never instead of it.
			setupFiles: [SETUP, ...[setupFiles].flat()],
		},
	})
}
