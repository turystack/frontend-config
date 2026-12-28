import type { ViteUserConfig } from 'vitest/config'

/**
 * The coverage floor a Turystack frontend is held to.
 */
export declare const FLOOR: number

/**
 * Options a frontend may override.
 *
 * Everything but `plugins` belongs to Vitest's `test` block, which is where
 * these land. `plugins` is hoisted to the Vite config, because that is the only
 * place Vite reads it from.
 */
export type WebTestOverrides = NonNullable<ViteUserConfig['test']> & {
	plugins?: ViteUserConfig['plugins']
}

/**
 * The default test configuration for a Turystack web application.
 *
 * Runs Testing Library's `cleanup` after every test (when the app has
 * `@testing-library/react`), so no test sees another's render. `setupFiles`
 * given here run after that one, never instead of it.
 */
export declare function web(overrides?: WebTestOverrides): ViteUserConfig
