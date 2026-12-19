import { build } from 'esbuild'
import { mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises'

// Build an explicit allowlist into a dedicated output folder. No server files.
await rm('dist', {recursive:true, force:true})
for (const dir of ['dist/art','dist/fonts']) await mkdir(dir,{recursive:true})
for (const name of [
  'styles.css','art/logo.svg','art/garden.png','art/fronds.svg',
  'fonts/dm-sans.woff2','fonts/fraunces.woff2',
  'fonts/dm-sans-LICENSE.txt','fonts/fraunces-LICENSE.txt'
]) await copyFile('web/'+name, 'dist/'+name)
const page = await readFile('web/index.html','utf8')
await writeFile('dist/index.html', page.replace('type="module"', 'defer'))
await writeFile('dist/.nojekyll', '')
await build({
  entryPoints:['web/sandbox.js'], outfile:'dist/sandbox.js',
  bundle:true, minify:true, target:'es2022', define:{STATIC_DEMO:'true'},
  charset:'utf8', format:'iife',
})
const bundle = await readFile('dist/sandbox.js','utf8')
if (/password|\/api\/|fetch\(|XMLHttpRequest|localStorage|sessionStorage/.test(bundle))
  throw new Error('Static sandbox must work offline without accounts or data storage.')
