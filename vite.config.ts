import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
import path from 'node:path'

const DATASET_DIR = path.resolve(__dirname, 'ikea-manual-dataset')

const MIME: Record<string, string> = {
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.obj': 'text/plain',
}

// Serve the (large) dataset directory directly from disk, no copying.
function datasetPlugin(): Plugin {
  return {
    name: 'dataset-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url || '').split('?')[0])

        // Directory listing: GET /dataset-list/<relpath> -> JSON array of entries
        if (url.startsWith('/dataset-list/')) {
          const rel = url.slice('/dataset-list/'.length)
          const target = path.join(DATASET_DIR, rel)
          if (!target.startsWith(DATASET_DIR)) {
            res.statusCode = 403
            return res.end('Forbidden')
          }
          try {
            const items = fs.readdirSync(target, { withFileTypes: true })
              .map((d) => ({ name: d.name, dir: d.isDirectory() }))
            res.setHeader('Content-Type', 'application/json')
            return res.end(JSON.stringify(items))
          } catch {
            res.statusCode = 404
            return res.end('Not found')
          }
        }

        // File serving: GET /dataset/<relpath>
        if (url.startsWith('/dataset/')) {
          const rel = url.slice('/dataset/'.length)
          const target = path.join(DATASET_DIR, rel)
          if (!target.startsWith(DATASET_DIR)) {
            res.statusCode = 403
            return res.end('Forbidden')
          }
          if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
            res.statusCode = 404
            return res.end('Not found')
          }
          res.setHeader('Content-Type', MIME[path.extname(target).toLowerCase()] || 'application/octet-stream')
          return fs.createReadStream(target).pipe(res)
        }

        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), datasetPlugin()],
})
