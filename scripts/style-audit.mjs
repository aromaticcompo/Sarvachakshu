// Fails if a stylesheet breaks the Azure Sky rules: colours outside the token
// blocks, !important, glass/gradients, left stripes, shouting labels, stray shadows.
// Usage: node scripts/style-audit.mjs [file ...]   (default: the site, token and sign-in stylesheets)
import { readFileSync } from 'node:fs'

const files = process.argv.slice(2).length ? process.argv.slice(2) : ['src/tokens.css', 'src/styles.css', 'gate/gate.css']
const rules = [
  [/!important/, '!important (only allowed inside @media print)', 'print-ok'],
  [/backdrop-filter/, 'backdrop-filter (no blur)'],
  [/(conic|linear|radial)-gradient/, 'gradient'],
  [/background-clip:\s*text/, 'gradient text'],
  [/border-left:\s*(\d*\.?\d+)px/, 'border-left wider than 1px', 'width'],
  [/text-transform:\s*uppercase/, 'uppercase label'],
  [/box-shadow:(?!\s*(var\(--shadow\)|none)\s*(!important)?\s*[;}])/, 'box-shadow other than var(--shadow) or none'],
]

let findings = 0
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/)
  let inTokens = false
  let printDepth = 0
  let depth = 0
  lines.forEach((line, index) => {
    const at = file + ':' + (index + 1) + '  '
    if (line.includes('tokens:start')) inTokens = true
    if (line.includes('tokens:end')) inTokens = false
    if (/@media\s+print/.test(line)) printDepth = depth + 1
    const code = line.replace(/\/\*.*?\*\//g, '')
    if (!inTokens && /#[0-9a-f]{3,8}\b/i.test(code)) { console.log(at + 'hex colour outside the token blocks'); findings++ }
    for (const [pattern, message, kind] of rules) {
      const match = code.match(pattern)
      if (!match) continue
      if (kind === 'print-ok' && printDepth) continue
      if (kind === 'width' && Number(match[1]) <= 1) continue
      console.log(at + message); findings++
    }
    for (const char of code) {
      if (char === '{') depth++
      if (char === '}') { depth--; if (printDepth && depth < printDepth) printDepth = 0 }
    }
  })
}
if (findings) { console.log('\n' + findings + ' finding(s)'); process.exit(1) }
console.log('style audit: clean')
