// Device-only preview of the exported member simulator. No packages required.
import { createServer } from 'node:http'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { extname, join, sep } from 'node:path'

const dir = fileURLToPath(new URL('./public/', import.meta.url))
const types = {
  '.css':'text/css', '.js':'text/javascript', '.html':'text/html; charset=utf-8',
  '.json':'application/json', '.webmanifest':'application/manifest+json',
  '.woff2':'font/woff2', '.ico':'image/x-icon', '.svg':'image/svg+xml',
  '.webp':'image/webp', '.png':'image/png', '.glb':'model/gltf-binary', '.txt':'text/plain'
}
const assets = new Map([['/', fileURLToPath(new URL('./fleet.html', import.meta.url))]])
for (const entry of await readdir(dir, {recursive:true, withFileTypes:true})) {
  const path = join(entry.parentPath, entry.name)
  if (entry.isFile() && Object.hasOwn(types, extname(path))) {
    assets.set('/' + path.slice(dir.length).split(sep).join('/'), path)
  }
}
const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options','nosniff')
  response.setHeader('Cache-Control','no-store')
  if (!['GET','HEAD'].includes(request.method)) return response.writeHead(405).end()
  const route = request.url.split('?')[0]
  if (route === '/signin-with-chatgpt' || route === '/admin' || route === '/signout-with-chatgpt') {
    return response.writeHead(200, {'Content-Type':types['.html']}).end(
      '<meta name="viewport" content="width=device-width"><title>Local demo</title><body style="color:#f9f9f7;background:#191a1e;font:18px/1.6 system-ui;margin:12% auto;padding:20px;max-width:32em"><h1>Local demo</h1><p>For synced sign-in and administration, use the full app described in START-HERE.txt. To explore this demo, choose Log in and then Continue as guest.</p><a style="color:#ffc34e" href="/#login">Back to login</a></body>')
  }
  const file = assets.get(route)
  if (!file) return response.writeHead(404).end()
  try {
    const bytes = await readFile(file)
    response.writeHead(200, {'Content-Type':types[extname(file)],'Content-Length':bytes.length})
    response.end(request.method === 'HEAD' ? undefined : bytes)
  } catch {
    response.writeHead(500).end('Could not read this file. Extract the entire archive and try again.')
  }
})
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? 'Port 4788 is already in use. Close any earlier demo before starting again.' : error.message)
  process.exitCode = 1
})
server.listen(4788,'127.0.0.1', () => {
  console.log('Zcash Fleet demo   |   Open http://127.0.0.1:4788/   |   Ctrl+C to stop')
})
