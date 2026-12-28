import { afterEach, vi } from 'vitest'

/**
 * Unmounts what each test rendered, after every test.
 *
 * Testing Library only registers its own cleanup when `afterEach` is a global,
 * and the preset does not turn `globals` on. Without this file every `render`
 * stayed in the document for the rest of the file, so the second test of a
 * suite saw the first one's buttons and `getByRole` found two.
 *
 * `@testing-library/react` is an optional peer: an app that does not render
 * components in its tests does not need it, and then there is nothing to clean.
 */
const TESTING_LIBRARY = '@testing-library/react'

let cleanup

try {
	// A variable, not a literal: Vite resolves a literal import while it
	// transforms this file, and an app without the package would fail there,
	// before the `catch` could see it.
	;({ cleanup } = await import(/* @vite-ignore */ TESTING_LIBRARY))
} catch (error) {
	if (!isMissing(error)) {
		throw error
	}
}

function isMissing(error) {
	return (
		error?.code === 'ERR_MODULE_NOT_FOUND' ||
		/Cannot find (module|package)|Could not resolve|Failed to (load|resolve)/.test(
			String(error?.message),
		)
	)
}

if (cleanup) {
	afterEach(() => {
		cleanup()
	})
}

/**
 * A case that fakes the clock (a resend countdown) never hands it to the next
 * one: the real timers come back after every test, so no test file restores
 * them by hand.
 */
afterEach(() => {
	vi.useRealTimers()
})
