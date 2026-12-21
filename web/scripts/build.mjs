import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const webDir = path.resolve(__dirname, '..')
const serverWebDir = path.resolve(webDir, '../server/web')

function runVite(surface) {
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'build'],
    {
      cwd: webDir,
      stdio: 'inherit',
      env: { ...process.env, VITE_SURFACE: surface },
    },
  )
}

function syncSurface(distDir, htmlName, targetDir, preserveFiles = []) {
  const preserved = new Map()
  for (const name of preserveFiles) {
    const src = path.join(targetDir, name)
    if (fs.existsSync(src)) {
      preserved.set(name, fs.readFileSync(src))
    }
  }

  fs.rmSync(targetDir, { recursive: true, force: true })
  fs.mkdirSync(targetDir, { recursive: true })
  fs.cpSync(distDir, targetDir, { recursive: true })

  const builtHtml = path.join(targetDir, htmlName)
  const indexHtml = path.join(targetDir, 'index.html')
  if (fs.existsSync(builtHtml)) {
    fs.renameSync(builtHtml, indexHtml)
  }

  for (const [name, buf] of preserved.entries()) {
    fs.writeFileSync(path.join(targetDir, name), buf)
  }
}

console.log('==> Building public archive surface...')
runVite('archive')
syncSurface(
  path.join(webDir, 'dist/public'),
  'archive.html',
  path.join(serverWebDir, 'public'),
  ['og.png'],
)

console.log('==> Building admin console surface...')
runVite('admin')
syncSurface(
  path.join(webDir, 'dist/admin'),
  'admin.html',
  path.join(serverWebDir, 'admin'),
)

console.log('==> Synced dist artifacts to server/web/{public,admin}')
