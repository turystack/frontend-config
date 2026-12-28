#!/usr/bin/env node

/**
 * `webBuild` measures what a person downloads. Proved on a bundle small enough
 * to count by hand: what `index.html` asks for, the layouts around a page, and
 * nothing that is loaded on demand.
 */

import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { gzipSync } from 'node:zlib'

import { measureLoads, webBuild } from '../vite.base.js'

// Random, so gzip cannot fold one file into nothing.
const text = (kilobytes) => randomBytes(kilobytes * 500).toString('hex')
const weigh = (...sources) =>
	sources.reduce((sum, source) => sum + gzipSync(source, { level: 9 }).length, 0)

const code = {
	dialog: text(9),
	layout: text(3),
	page: text(4),
	start: text(5),
	styles: text(2),
	table: text(6),
}
const route = (path) => `/app/src/routes/${path}.tsx?tsr-split=component`
const bundle = {
	'assets/dialog.js': { code: code.dialog, fileName: 'assets/dialog.js' },
	'assets/layout.js': {
		code: code.layout,
		facadeModuleId: route('_app'),
		fileName: 'assets/layout.js',
		imports: ['assets/start.js'],
	},
	'assets/orders.js': {
		code: code.page,
		dynamicImports: ['assets/dialog.js'],
		facadeModuleId: route('_app/orders/index'),
		fileName: 'assets/orders.js',
		imports: ['assets/start.js', 'assets/table.js'],
	},
	'assets/start.js': { code: code.start, fileName: 'assets/start.js' },
	'assets/styles.css': { fileName: 'assets/styles.css', source: code.styles },
	'assets/table.js': { code: code.table, fileName: 'assets/table.js' },
	'index.html': {
		source:
			'<link rel="stylesheet" href="/assets/styles.css"><script type="module" src="/assets/start.js"></script>',
	},
}

const { firstLoad, pages } = measureLoads(bundle)

assert.equal(firstLoad, weigh(code.start, code.styles))
assert.deepEqual(pages, [
	{
		page: '_app/orders/index',
		weight: weigh(code.start, code.styles, code.layout, code.page, code.table),
	},
	{
		page: '_app',
		weight: weigh(code.start, code.styles, code.layout),
	},
])

const build = (budget) =>
	webBuild({ budget }).writeBundle.call({ info() {} }, {}, bundle)

assert.doesNotThrow(() => build({ firstLoad: 100, page: 100 }))
assert.throws(() => build({ firstLoad: 1, page: 100 }), /first load/)
assert.throws(() => build({ firstLoad: 100, page: 8 }), /_app\/orders\/index/)

console.log('✓ webBuild measures the first load and each page, and refuses both')
