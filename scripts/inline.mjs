// Inline a Vite build (one JS + one CSS file) into a single self-contained HTML page.
// Usage: node scripts/inline.mjs <distDir> <outFile>
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'

const [dist, out] = process.argv.slice(2)
const assets = join(dist, 'assets')
const files = readdirSync(assets)
const js = files.filter((f) => f.endsWith('.js'))
const css = files.filter((f) => f.endsWith('.css'))
if (js.length !== 1) throw new Error(`Expected one JS bundle, found ${js.length}: ${js.join(', ')}`)
const raw = readFileSync(join(assets, js[0]), 'utf8')
// The app's code travels gzipped (about a third of the size) and is unpacked by the browser.
// Apps Script fetches, caches and serves this page for every visit, so a smaller page is a faster first screen.
const packed = gzipSync(Buffer.from(raw, 'utf8'), { level: 9 }).toString('base64')
const loader = `
(async () => {
  try {
    const bin = Uint8Array.from(atob(document.getElementById('app-gz').textContent.trim()), (c) => c.charCodeAt(0))
    const text = await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
    const s = document.createElement('script')
    s.type = 'module'
    s.textContent = text
    document.body.appendChild(s)
  } catch (e) {
    document.getElementById('root').textContent = 'AppVenture could not start in this browser. Please update Chrome and reload. (' + e + ')'
  }
})()`
const style = css.map((f) => readFileSync(join(assets, f), 'utf8')).join('\n').replace(/@import url\([^)]*\);?/g, '')
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AppVenture</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@500;700;800;900&display=swap">
<style>${style}</style>
</head>
<body>
<div id="root"><div style="font:800 1.2rem system-ui;text-align:center;padding:20vh 16px;color:#5b678f">⚡ Loading AppVenture…</div></div>
<script type="application/octet-stream" id="app-gz">${packed}</script>
<script>${loader}</script>
</body>
</html>
`
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, html)
console.log(`Wrote ${out} (${Math.round(html.length / 1024)} KB)`)
