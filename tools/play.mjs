// Serves a finished build to play, on this machine only unless given another address of it to answer on. Unlike `pnpm dev` it does not reload while somebody is editing.
// node tools/play.mjs [folder] [port] [address]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

const root = resolve(process.argv[2] ?? 'dist'), port = +(process.argv[3] ?? 5260)
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.bin': 'application/wasm' }
/** Tells this server what goes wrong on a phone, where nobody can open the console. Goes nowhere else. */
const REPORTER = `<script>(() => {
  const t0 = performance.now(), id = Math.random().toString(36).slice(2, 6), say = (kind, what) => { try { navigator.sendBeacon('/report', JSON.stringify({ id, s: +((performance.now() - t0) / 1000).toFixed(1), kind, what: String(what).slice(0, 900) })) } catch {} }
  addEventListener('error', (e) => say('error', (e.message || 'failed to load ' + (e.target?.src || e.target?.href)) + ' ' + (e.error?.stack ?? '')), true)
  addEventListener('unhandledrejection', (e) => say('rejected', e.reason?.stack ? e.reason.message + ' ' + e.reason.stack : e.reason))
  for (const k of ['error', 'warn']) { const was = console[k]; console[k] = (...a) => { say('console.' + k, a.map((x) => x?.stack ?? x).join(' ')); was.apply(console, a) } }
  document.addEventListener('webglcontextlost', (e) => say('LOST the graphics', e.statusMessage || ''), true)
  addEventListener('pagehide', () => say('page closed', ''))
  document.addEventListener('visibilitychange', () => say('visible', !document.hidden))
  say('start', [innerWidth + 'x' + innerHeight + ' @' + devicePixelRatio, 'secure ' + isSecureContext, 'coarse ' + matchMedia('(pointer: coarse)').matches, 'cores ' + navigator.hardwareConcurrency, navigator.userAgent].join(', '))
  // how fast scripts run here: about 5 to 20 ms where they are compiled, hundreds where they are not
  { const t = performance.now(); let x = 1; for (let i = 0; i < 6e6; i++) x = (x * 1103515245 + 12345 + i) | 0; say('script speed', (performance.now() - t).toFixed(0) + ' ms ' + (x ? '' : ' ')) }
  let last = '', times = [], was = 0, kind = ''
  const tell = () => { if (times.length > 20) { times.sort((a, b) => a - b); const all = times.reduce((a, b) => a + b, 0), at = (p) => times[Math.floor(times.length * p)].toFixed(1); say('frames', kind + ': ' + (times.length / all * 1000).toFixed(0) + ' fps, half within ' + at(.5) + ' ms, 95% ' + at(.95) + ', worst ' + at(.9999) + ', ' + window.clod?.post?.quality + ' ' + window.clod?.post?.pixels?.toFixed(2) + 'x, ' + window.clod?.renderer?.domElement.width + 'x' + window.clod?.renderer?.domElement.height) } times = [] }
  const beat = (now) => {
    const k = window.clod?.game?.state?.kind ?? ''
    if (k !== kind || times.length > 400) { tell(); kind = k }
    if (was && now - was < 1500 && document.documentElement.dataset.ready) times.push(now - was)
    was = now
    requestAnimationFrame(beat)
  }
  requestAnimationFrame(beat)
  setInterval(() => {
    const now = document.documentElement.dataset.ready ? 'ready' : 'loading ' + (document.querySelector('#loading [data-doing]')?.textContent ?? '')
    if (now !== last) say('state', now + (now === 'ready' ? ', page ' + innerWidth + 'x' + innerHeight + ', screen ' + screen.width + 'x' + screen.height + ', drawing ' + window.clod?.renderer?.domElement.width + 'x' + window.clod?.renderer?.domElement.height : ''))
    last = now
  }, 500)
})()</script>`
const packed = new Map()
const read = (file) => (extname(file) === '.html' ? Buffer.from(readFileSync(file, 'utf8').replace('<head>', () => '<head>' + REPORTER)) : readFileSync(file))
const pack = (file, how) => {
  const key = `${how} ${file}`, at = statSync(file).mtimeMs
  // not every name changes when what is in it does
  if (packed.get(key)?.at !== at) packed.set(key, { at, body: how === 'br' ? brotliCompressSync(read(file), { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }) : gzipSync(read(file)) })
  return packed.get(key).body
}
const answer = (req, res) => {
  if (req.method === 'POST' && req.url === '/report') {
    let body = ''
    req.on('data', (d) => { if (body.length < 4000) body += d }).on('end', () => {
      console.log(new Date().toLocaleTimeString('en-US'), 'PHONE', req.socket.remoteAddress, body.replace(/\\n/g, ' | '))
      res.writeHead(204).end()
    })
    return
  }
  let path
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname) } catch { return void res.writeHead(400).end() }
  const file = normalize(join(root, path === '/' ? 'index.html' : path))
  console.log(new Date().toLocaleTimeString('en-US'), req.socket.remoteAddress, req.method, req.url, req.headers['user-agent']?.slice(0, 60))
  if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return void res.writeHead(404).end('Not here.')
  const kind = extname(file), type = TYPES[kind] ?? 'application/octet-stream', asks = req.headers['accept-encoding'] ?? '', how = ['.js', '.css', '.html', '.bin'].includes(kind) ? (/\bbr\b/.test(asks) ? 'br' : /\bgzip\b/.test(asks) ? 'gzip' : null) : null
  // names in assets change whenever what is in them does
  const head = { 'content-type': type, 'cache-control': path.startsWith('/assets/') ? 'max-age=31536000, immutable' : 'no-cache', vary: 'accept-encoding' }
  if (how) {
    const body = pack(file, how)
    res.writeHead(200, { ...head, 'content-encoding': how, 'content-length': body.length })
    return void res.end(req.method === 'HEAD' ? undefined : body)
  }
  res.writeHead(200, { ...head, 'content-length': statSync(file).size })
  if (req.method === 'HEAD') return void res.end()
  createReadStream(file).pipe(res)
}
for (const host of ['127.0.0.1', '::1', ...process.argv.slice(4)]) createServer(answer).listen(port, host, () => console.log(`http://localhost:${port} (${host})`)).on('error', (e) => { console.error(host, e.message); if (host === '127.0.0.1') process.exit(1) })
