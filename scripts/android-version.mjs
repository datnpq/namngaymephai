// Tính versionName / versionCode cho bản Android từ "version" trong package.json.
//
// Quy tắc (phải khớp với android/app/build.gradle, sửa một nơi thì sửa cả hai):
//   versionCode = major * 1_000_000 + minor * 10_000 + patch * 100 + build
//   - build (0..99): số lần build lại của cùng một versionName.
//   - major 1..2099, minor và patch 0..99 (Play giới hạn versionCode ở 2_100_000_000).
//
// Dùng:  node scripts/android-version.mjs [--build <n>]
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export function androidVersion(version, build = 0) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(version))
  if (!m) throw new Error(`package.json version '${version}' phải có dạng X.Y.Z (không hậu tố) để tính versionCode`)
  const [major, minor, patch] = m.slice(1).map(Number)
  const b = Number(build)
  if (!/^\d{1,2}$/.test(String(build))) throw new Error(`Số build '${build}' phải là số nguyên 0..99`)
  if (major < 1 || major > 2099 || minor > 99 || patch > 99) {
    throw new Error(`Phiên bản ${version} vượt giới hạn của quy tắc versionCode (major 1..2099, minor/patch 0..99)`)
  }
  return { versionName: m[0], versionCode: major * 1_000_000 + minor * 10_000 + patch * 100 + b, build: b }
}

export function readPackageVersion() {
  return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
}

/** Số build lấy từ `--build <n>`, rồi tới biến môi trường NNMP_BUILD_NUMBER, mặc định 0. */
export function buildNumberFromArgs(argv, env = process.env) {
  const i = argv.indexOf('--build')
  if (i >= 0) return argv[i + 1] ?? ''
  const eq = argv.find((a) => a.startsWith('--build='))
  if (eq) return eq.slice('--build='.length)
  return env.NNMP_BUILD_NUMBER || '0'
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const v = androidVersion(readPackageVersion(), buildNumberFromArgs(process.argv.slice(2)))
    console.log(`versionName=${v.versionName}`)
    console.log(`versionCode=${v.versionCode}`)
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
