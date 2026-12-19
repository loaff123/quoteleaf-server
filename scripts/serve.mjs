import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {pathToFileURL} from 'node:url'

const types = {'.css':'text/css','.html':'text/html','.js':'text/javascript',
  '.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain'}
const prefix = '/quoteleaf-server/'
export async function serve(port=0, host='127.0.0.1') {
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    if (['/',prefix.slice(0,-1)].includes(path)) {
      res.writeHead(302, {Location:prefix}).end()
      return
    }
    const name = path.slice(prefix.length) || 'index.html'
    if (path.startsWith(prefix) && /^[a-zA-Z0-9_./-]+$/.test(name) && !name.includes('..')) {
      try {
        const data = await readFile('dist/'+name)
        res.writeHead(200, {'Content-Type':(types[extname(name)] ?? 'application/octet-stream'),
          'Cache-Control':name.startsWith('art/') || name.startsWith('fonts/') ? 'public, max-age=600' : 'no-store'}).end(data)
        return
      } catch { /* Missing file */ }
    }
    res.writeHead(404).end()
  })
  await new Promise((ok,fail) => server.once('error',fail).listen(port,host,ok))
  return {server,url:'http://127.0.0.1:'+server.address().port+prefix}
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {url} = await serve(Number(process.env.PORT || 4173),process.env.HOST || '127.0.0.1')
  console.log('Serving Quoteleaf at '+url)
}
