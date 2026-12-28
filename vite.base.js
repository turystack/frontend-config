import { globSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

/** The component of a route file, split off by TanStack Router: `…/routes/_app/orders/index.tsx?tsr-split=component`. */
const PAGE = /[\\/]routes[\\/](.+)\.[jt]sx?\?.*tsr-split=component/

const HTML_ASSET = /(?:src|href)="[^"]*?([^"/]+\.(?:js|css))"/g

function weightOf(file) {
	return gzipSync(file.code ?? file.source, { level: 9 }).length
}

/** A file and everything it imports before it runs, its stylesheets included. */
function closureOf(names, bundle) {
	const found = new Set()
	const pending = [...names]

	while (pending.length > 0) {
		const name = pending.pop()
		const file = bundle[name]

		if (file === undefined || found.has(name)) {
			continue
		}

		found.add(name)
		pending.push(
			...(file.imports ?? []),
			...(file.viteMetadata?.importedCss ?? []),
		)
	}

	return found
}

/** The layouts a page is drawn inside: `_app/orders/index` sits in `_app/orders` and `_app`, where they exist. */
function layoutsOf(page, pages) {
	const parts = page.split('/')

	return parts
		.slice(0, -1)
		.map((_, index) => parts.slice(0, index + 1).join('/'))
		.filter((layout) => pages.has(layout))
}

/**
 * What a person downloads, in gzipped bytes: `firstLoad`, everything
 * `index.html` asks for, and per page, that plus the layouts around it and the
 * page itself. Exported for its test.
 */
export function measureLoads(bundle) {
	const html = String(bundle['index.html']?.source ?? '')
	const asked = [...html.matchAll(HTML_ASSET)].map(([, name]) =>
		Object.keys(bundle).find((file) => file.endsWith(name)),
	)
	const opening = closureOf(asked, bundle)
	const total = (names) =>
		[...names].reduce((sum, name) => sum + weightOf(bundle[name]), 0)
	const pages = new Map(
		Object.values(bundle).flatMap((file) => {
			const route = PAGE.exec(file.facadeModuleId ?? '')?.[1]

			return route ? [[route.replaceAll('\\', '/'), file.fileName]] : []
		}),
	)

	return {
		firstLoad: total(opening),
		pages: [...pages]
			.map(([page, file]) => ({
				page,
				weight: total(
					new Set([
						...opening,
						...closureOf(
							[
								file,
								...layoutsOf(page, pages).map((layout) => pages.get(layout)),
							],
							bundle,
						),
					]),
				),
			}))
			.sort((a, b) => b.weight - a.weight),
	}
}

/**
 * What half of the routes share goes out in one file: nearly every page asks
 * for it, and in pieces it is a hundred requests on a weak connection. Below
 * half, a page would download what only its neighbours use.
 */
function commonGroup(root) {
	const routes = globSync('src/routes/**/*.tsx', { cwd: root }).length

	return routes > 1
		? [{ minShareCount: Math.ceil(routes / 2), name: 'common', priority: 1 }]
		: []
}

const ROOT_ID = 'root'
const APP_ROOT = `<div id="${ROOT_ID}"></div>`

/** The outline comes from the react-ui the app installs, so it is drawn with the app's own shell. */
async function skeletonOf(root, options) {
	const app = createRequire(join(root, 'package.json'))
	const { renderLayoutSkeleton } = await import(
		pathToFileURL(app.resolve('@turystack/react-ui/layout-skeleton')).href
	)

	return renderLayoutSkeleton({ ...options, rootId: ROOT_ID })
}

const kilobytes = (bytes) => `${(bytes / 1000).toFixed(0)} kB`

/** One plugin, so every web app of a product is split, measured and refused the same way. The types say how to use it. */
export function webBuild({ budget, skeleton }) {
	let appRoot = process.cwd()

	return {
		apply: 'build',
		config: ({ root = process.cwd() }) => ({
			build: {
				rolldownOptions: {
					output: {
						codeSplitting: {
							// What every page opens with goes out in one file. Left to
							// itself it is dozens, each carrying the list of what to
							// preload after it.
							groups: [
								{ name: 'start', priority: 2, tags: ['$initial'] },
								...commonGroup(root),
							],
						},
					},
				},
			},
		}),
		configResolved({ root }) {
			appRoot = root
		},
		name: 'turystack-web-build',
		transformIndexHtml: {
			async handler(html) {
				if (skeleton === undefined) {
					return html
				}

				if (!html.includes(APP_ROOT)) {
					throw new Error(`web build: index.html has no ${APP_ROOT} to draw in`)
				}

				const drawn = await skeletonOf(appRoot, skeleton)

				return html.replace(
					APP_ROOT,
					() =>
						`${drawn.html}${APP_ROOT}<script>${drawn.script}</script>`,
				)
			},
			order: 'post',
		},
		writeBundle(_, bundle) {
			const { firstLoad, pages } = measureLoads(bundle)

			if (firstLoad === 0) {
				throw new Error('web build: no index.html to measure')
			}

			const [heaviest] = pages
			const over = pages.filter(({ weight }) => weight > budget.page * 1000)

			this.info(
				`first load ${kilobytes(firstLoad)} of ${budget.firstLoad} kB` +
					(heaviest
						? ` · heaviest page ${heaviest.page} ${kilobytes(heaviest.weight)} of ${budget.page} kB`
						: ''),
			)

			if (firstLoad > budget.firstLoad * 1000 || over.length > 0) {
				throw new Error(
					[
						'web build: over the budget of vite.config',
						...(firstLoad > budget.firstLoad * 1000
							? [
									`  first load: ${kilobytes(firstLoad)}, the budget is ${budget.firstLoad} kB`,
								]
							: []),
						...over.map(
							({ page, weight }) =>
								`  ${page}: ${kilobytes(weight)}, the budget of a page is ${budget.page} kB`,
						),
						'  Load on demand what the page does not draw at once: lazy(() => import(…)).',
					].join('\n'),
				)
			}
		},
	}
}
