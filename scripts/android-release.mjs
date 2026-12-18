// Build file AAB (bundleRelease) để đưa lên Google Play.
// Chạy sau `npm run build:native` (npm run android:bundle làm cả hai bước).
//
//   node scripts/android-release.mjs [--build <n>] [-- <tham số thêm cho Gradle>]
//
// Ký bản release: xem android/keystore.properties.example và docs/native/android-release.md.
import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { androidVersion, buildNumberFromArgs, readPackageVersion } from './android-version.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const androidDir = join(root, 'android')
const isWindows = process.platform === 'win32'

const argv = process.argv.slice(2)
const split = argv.indexOf('--')
const ownArgs = split >= 0 ? argv.slice(0, split) : argv
const gradleArgs = split >= 0 ? argv.slice(split + 1) : []

let version
try {
  version = androidVersion(readPackageVersion(), buildNumberFromArgs(ownArgs))
} catch (e) {
  console.error(e.message)
  process.exit(1)
}

if (!existsSync(join(androidDir, 'app/src/main/assets/public/index.html'))) {
  console.error('Chưa có web assets trong android/. Chạy `npm run build:native` trước (hoặc dùng `npm run android:bundle`).')
  process.exit(1)
}

// Gradle cần JDK và Android SDK. Nếu chưa đặt biến môi trường thì thử các vị trí mặc định của Android Studio.
const env = { ...process.env }
function fallback(name, candidates) {
  if (env[name]) return
  const found = candidates.find((p) => p && existsSync(p))
  if (found) {
    env[name] = found
    console.log(`${name} chưa đặt, dùng ${found}`)
  }
}
fallback('JAVA_HOME', [
  isWindows && 'C:\\Program Files\\Android\\Android Studio\\jbr',
  process.platform === 'darwin' && '/Applications/Android Studio.app/Contents/jbr/Contents/Home'
])
fallback('ANDROID_HOME', [
  env.ANDROID_SDK_ROOT,
  isWindows && env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Android', 'Sdk'),
  process.platform === 'darwin' && env.HOME && join(env.HOME, 'Library/Android/sdk'),
  env.HOME && join(env.HOME, 'Android/Sdk')
])

// Gradle (task nnmpValidateRelease) dừng build nếu thiếu hoặc sai cấu hình ký, nên không bao giờ ra AAB chưa ký.
// Ở đây chỉ báo sớm trường hợp hay gặp nhất cho dễ hiểu.
const hasKeystoreConfig = Boolean(env.NNMP_KEYSTORE_PROPERTIES) || existsSync(join(androidDir, 'keystore.properties')) ||
  gradleArgs.some((a) => a.startsWith('-PnnmpKeystoreProperties='))
if (!hasKeystoreConfig) {
  console.error('Chưa có android/keystore.properties nên không ký được AAB. Xem android/keystore.properties.example và docs/native/android-release.md (mục 3).')
  process.exit(1)
}
console.log(`Build AAB ${version.versionName} (versionCode ${version.versionCode})`)

const hasFirebaseConfig = existsSync(join(androidDir, 'app/google-services.json'))
if (!hasFirebaseConfig) {
  console.warn('Cảnh báo: chưa có android/app/google-services.json, đăng nhập Google trong bản này sẽ không chạy.')
}

const args = [
  'bundleRelease',
  `-PnnmpBuildNumber=${version.build}`,
  // Gradle tự tính lại versionCode và dừng nếu lệch với số ở đây.
  `-PnnmpExpectVersionCode=${version.versionCode}`,
  ...gradleArgs
]
const result = isWindows
  ? // File .bat phải chạy qua shell; đường dẫn tuyệt đối trong ngoặc kép để không phụ thuộc PATH hay khoảng trắng.
    // Ghép sẵn một dòng lệnh, bọc ngoặc kép tham số có khoảng trắng (Node không tự bọc khi shell: true).
    spawnSync(
      [`"${join(androidDir, 'gradlew.bat')}"`, ...args.map((a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a))].join(' '),
      { cwd: androidDir, env, stdio: 'inherit', shell: true }
    )
  : spawnSync('./gradlew', args, { cwd: androidDir, env, stdio: 'inherit' })
if (result.error) {
  console.error(result.error.message)
  process.exit(1)
}
if (result.status !== 0) process.exit(result.status ?? 1)

const aab = join(androidDir, 'app/build/outputs/bundle/release/app-release.aab')
if (!existsSync(aab)) {
  console.error(`Gradle chạy xong nhưng không thấy ${aab}`)
  process.exit(1)
}
console.log(`\nXong: ${aab} (${(statSync(aab).size / 1048576).toFixed(1)} MB)`)
console.log(`versionName ${version.versionName}, versionCode ${version.versionCode}`)
if (!hasFirebaseConfig) console.log('Lưu ý: bản này thiếu google-services.json, đừng tải lên Google Play.')
