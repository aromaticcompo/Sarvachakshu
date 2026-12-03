// Fails the build if the sign-in bundle (served before sign-in) contains app code or data endpoints.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = 'dist/gate'
const banned = ['India daily briefing', '/api/reports', '/api/feed', '/api/markets', '/api/preferences']
if (!existsSync(join(root, 'index.html'))) { console.log('missing ' + root + '/index.html'); process.exit(1) }

const files = []
const walk = dir => readdirSync(dir).forEach(name => {
  const path = join(dir, name)
  statSync(path).isDirectory() ? walk(path) : files.push(path)
})
walk(root)

let bad = 0
for (const file of files) {
  const text = readFileSync(file, 'latin1')
  for (const needle of banned) if (text.includes(needle)) { console.log(file + ' contains "' + needle + '"'); bad++ }
}
if (bad) process.exit(1)
console.log('gate bundle: ' + files.length + ' files, no app code or data endpoints')
