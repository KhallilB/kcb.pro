import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { gameEventPath } from './app/eclipse/game-events'
import { localGameEvent } from './scripts/local-game-events'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-game-events',
      configureServer(server) {
        server.middlewares.use(gameEventPath, (req, res) => {
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value)
          }
          const protocol = server.config.server.https ? 'https' : 'http'
          const request = new Request(
            protocol + '://' + req.headers.host + gameEventPath,
            {
              method: req.method,
              headers,
            }
          )
          const result = localGameEvent(request)
          res.writeHead(result.status, Object.fromEntries(result.headers))
          res.end()
        })
      },
    },
  ],
  resolve: {
    alias: {
      '@app': '/app',
    },
  },
  build: {
    outDir: 'build',
  },
})
