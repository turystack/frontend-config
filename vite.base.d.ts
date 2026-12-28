import type { Plugin } from 'vite'

/** Gzipped kilobytes (1 kB = 1000 bytes), scripts and stylesheets together. */
export type WebBudget = {
	/** What `index.html` asks for: every visit pays it, on any page. */
	firstLoad: number
	/** One page opened from nothing: the first load, the layouts around the page and the page. */
	page: number
}

/** Something the page can tell before any script of the app runs. */
export type WebSkeletonCondition =
	| {
			/** The value kept there; without it, any value will do. */
			is?: string
			/** A key of localStorage. */
			storage: string
	  }
	| {
			is: string
			/** A parameter of the address. */
			search: string
	  }

/**
 * The outline of the app, written into `index.html`: on screen with the
 * stylesheet, long before the scripts on a weak connection. Drawn by
 * `LayoutSkeleton` of the `@turystack/react-ui` the app installs.
 *
 * It covers the app and leaves by itself, once the app draws a `Layout` or
 * anything there is to read.
 */
export type WebSkeleton = {
	/** The first frame whose condition holds is drawn; one without a condition always does. */
	frames: {
		layout: 'centered' | 'sidebar' | 'split'
		when?: WebSkeletonCondition
	}[]
	/** Draws nothing otherwise, e.g. for who is about to be sent to sign in. */
	onlyWhen?: WebSkeletonCondition
}

export type WebBuildOptions = {
	budget: WebBudget
	skeleton?: WebSkeleton
}

/** What was measured, in bytes. */
export type WebLoads = {
	firstLoad: number
	pages: {
		page: string
		weight: number
	}[]
}

export declare function measureLoads(bundle: Record<string, unknown>): WebLoads

/**
 * The production build of a Turystack web app: what every page opens with in
 * one file, what half of the routes share in another, the rest split by route,
 * and the build failing when the first load or a page goes over the budget.
 *
 * The app's entry file awaits inside a function, never at its top level: the
 * files it waits for may import from the one it was built into, and the page
 * would stay blank with no error.
 *
 * The sum of every file is not measured: nobody downloads it. What a page
 * imports on demand after it is drawn — a dialog, the texts of a language —
 * is outside both numbers.
 *
 * ```ts
 * export default defineConfig({
 *   plugins: [
 *     webBuild({
 *       budget: {
 *         firstLoad: 330,
 *         page: 700,
 *       },
 *       skeleton: {
 *         frames: [
 *           {
 *             layout: 'sidebar',
 *           },
 *         ],
 *       },
 *     }),
 *   ],
 * })
 * ```
 */
export declare function webBuild(options: WebBuildOptions): Plugin
