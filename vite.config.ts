import { defineConfig, normalizePath, type Plugin } from 'vite'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

// 맵 편집기의 "게임에 적용": only while developing on this PC, the editor sends its layout here and
// it is written to server/shared/map-layout.json (checked with the game's own readLayout). Any change
// to that file (from here, git or by hand) is not sent as a normal page update: the modules are
// dropped and a message goes out instead, so the editor keeps its state and game tabs reload (main.ts);
// the local API (로컬실행.cmd) restarts on the same file.
const layoutFile = normalizePath(fileURLToPath(new URL('./server/shared/map-layout.json', import.meta.url)))
// Read again whenever the rules file changes (Node keeps an imported module for good otherwise).
const rulesPath = fileURLToPath(new URL('./server/shared/map-layout.mjs', import.meta.url))
const layoutRules = async () => import(pathToFileURL(rulesPath).href + '?v=' + (await stat(rulesPath)).mtimeMs)
const mapEditorSave: Plugin = {
 name: 'map-editor-save',
 apply: 'serve',
 configureServer(server) {
  server.middlewares.use('/__map-layout', (req, res) => {
   const reply = (status: number, body: object) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)) }
   const origin = req.headers.origin
   if (req.method === 'GET') { void readFile(layoutFile, 'utf8').then(text => { res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(text) }, () => reply(404, { error: '배치 파일이 없어요.' })); return }
   // A page from another site cannot send the custom header without a preflight this server never answers.
   if (req.method !== 'POST' || req.headers['x-map-editor'] !== '1' || (origin && new URL(origin).host !== req.headers.host)) return reply(403, { error: '맵 편집기에서만 적용할 수 있어요.' })
   let body = ''
   req.setEncoding('utf8')
   req.on('data', chunk => { body += chunk; if (body.length > 1_000_000) req.destroy() })
   req.on('end', async () => {
    try {
     const { readLayout, mapHalfSize } = await layoutRules()
     const layout = readLayout(JSON.parse(body), mapHalfSize)
     await writeFile(layoutFile, JSON.stringify(layout, null, 2) + '\n')
     reply(200, { ok: true })
    } catch (error) {
     reply(400, { error: error instanceof Error ? error.message : '배치를 적용하지 못했어요.' })
    }
   })
  })
 },
 hotUpdate(options) {
  if (normalizePath(options.file) !== layoutFile) return
  for (const module of options.modules) this.environment.moduleGraph.invalidateModule(module)
  if (this.environment.name === 'client') this.environment.hot.send('map-layout:applied', {})
  return []
 },
}

// 배포 감지: each build gets its own id, written to dist/version.json for the server to hand out;
// a page from an older build reloads when it connects (src/net/Network.ts checkBuild). 'dev' while developing.
const buildVersion = (build: string): Plugin => ({
 name: 'build-version',
 apply: 'build',
 generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) + '\n' }) },
})

const apiPort=process.env.CRAZY_PLAZA_LOCAL==='1'?18080:8080
export default defineConfig(({ command }) => {
 const build = command === 'build' ? new Date().toISOString().replace(/\D/g, '').slice(0, 14) + '-' + Math.random().toString(36).slice(2, 8) : 'dev'
 return {
  plugins: [mapEditorSave, buildVersion(build)],
  define: { __BUILD_ID__: JSON.stringify(build) },
  // ws: the plaza's WebSocket (/api/plaza/ws) goes through to the API too.
  server: { proxy: { '/api/': { target: `http://127.0.0.1:${apiPort}`, ws: true } } },
 }
})
