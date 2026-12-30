// Runs the built site and its API on this computer: npm run build && node test/serve.js
import { createServer } from 'node:http'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { BlobsServer } from '@netlify/blobs/server'

// Netlify checks "only if new" and writes in one step. The local stand-in does it in two,
// so conditional writes wait their turn here.
let turn = Promise.resolve()
const plain = globalThis.fetch
globalThis.fetch = (url, o = {}) => {
  const h = new Headers(o.headers)
  if (!h.has('if-none-match') && !h.has('if-match')) return plain(url, o)
  const run = turn.then(() => plain(url, o))
  turn = run.catch(() => {})
  return run
}

export async function serve(port = 8110) {
  const blobs = new BlobsServer({ directory: mkdtempSync(join(tmpdir(), 'touba-')), token: 'local' })
  const { port: bp } = await blobs.start()
  const edgeURL = `http://localhost:${bp}`
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL, uncachedEdgeURL: edgeURL, siteID: 'local', token: 'local' })).toString('base64')
  process.env.OWNER_SETUP_CODE ||= 'local-setup-code'
  const { default: handler } = await import('../netlify/functions/api.js')
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' }
  const server = createServer(async (q, s) => {
    const url = new URL(q.url, `http://localhost:${port}`)
    if (url.pathname.startsWith('/api/')) {
      const chunks = []
      for await (const c of q) chunks.push(c)
      const r = await handler(new Request(url, { method: q.method, headers: q.headers, body: q.method === 'GET' ? undefined : Buffer.concat(chunks) }), { ip: q.headers['x-test-ip'] || '127.0.0.1' })
      s.writeHead(r.status, Object.fromEntries(r.headers))
      return s.end(Buffer.from(await r.arrayBuffer()))
    }
    let f = join('dist', url.pathname)
    if (url.pathname === '/' || !existsSync(f)) f = 'dist/index.html'
    s.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' })
    s.end(readFileSync(f))
  })
  await new Promise((r) => server.listen(port, r))
  return async () => { server.close(); server.closeAllConnections(); await blobs.stop() }
}
if (process.argv[1]?.endsWith('serve.js')) serve().then(() => console.log('http://localhost:8110'))
