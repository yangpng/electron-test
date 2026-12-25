// 把 dist 根目录下的打包产物移动到 dist/<platform>，实现三平台产物分目录存放
// 用法：node scripts/move-dist.mjs <win|mac|linux>
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'fs'
import { join } from 'path'

const PLATFORMS = ['win', 'mac', 'linux']
const target = process.argv[2]

if (!PLATFORMS.includes(target)) {
  console.error(`用法: node scripts/move-dist.mjs <${PLATFORMS.join('|')}>`)
  process.exit(1)
}

const dist = join(process.cwd(), 'dist')
if (!existsSync(dist)) {
  console.error('dist 目录不存在，请先执行打包')
  process.exit(1)
}

const outDir = join(dist, target)
mkdirSync(outDir, { recursive: true })

let moved = 0
for (const name of readdirSync(dist)) {
  // 三个平台目录本身不移动，其余（安装包、latest.yml、*-unpacked 等）全部归入当前平台
  if (PLATFORMS.includes(name)) continue
  const from = join(dist, name)
  const to = join(outDir, name)
  if (existsSync(to)) rmSync(to, { recursive: true, force: true })
  renameSync(from, to)
  moved++
}

console.log(`已移动 ${moved} 项产物到 dist/${target}`)
