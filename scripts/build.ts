import { join } from 'node:path'

// The repo's own tools: a missing install fails here instead of using a global or a download.
const bin = (tool: string) => join('node_modules', '.bin', tool)

const STEPS = [
  [bin('tsc'), '-b'],
  [bin('vite'), 'build'],
  [
    bin('vite'),
    'build',
    '--ssr',
    'app/entry-server.tsx',
    '--outDir',
    'build-ssr',
  ],
  ['bun', 'scripts/prerender.ts'],
  [
    'bun',
    'build',
    'server/game-events.ts',
    '--target=browser',
    '--outfile=build/_worker.js',
  ],
]

for (const cmd of STEPS) {
  const { exitCode } = Bun.spawnSync(cmd, {
    env: process.env,
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
  })
  if (exitCode !== 0) process.exit(exitCode ?? 1)
}
