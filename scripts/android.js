// Builds the Android app (android/, made with Capacitor) from the game in this folder:
//
//   npm run android            build, install and start it on the running emulator or connected phone
//   npm run android:release    build the signed file for Google Play (.aab)
//
// Both first build the game (dist/) and copy it into the Android project, so the app always has the
// newest code. Needs Android Studio, opened once so that it has installed the Android SDK. Its own Java
// is used, so no other Java is needed. Somewhere else: set JAVA_HOME and ANDROID_HOME.

import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const android = join(root, 'android')
const home = process.env.USERPROFILE ?? process.env.HOME

const firstThatExists = (paths) => paths.filter(Boolean).find((path) => existsSync(path))

const java = firstThatExists([
  process.env.JAVA_HOME,
  'C:/Program Files/Android/Android Studio/jbr',
  '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
  '/opt/android-studio/jbr',
])
const sdk = firstThatExists([
  process.env.ANDROID_HOME,
  join(home, 'AppData/Local/Android/Sdk'),
  join(home, 'Library/Android/sdk'),
  join(home, 'Android/Sdk'),
])

function stop(message) {
  console.error(message)
  process.exit(1)
}

const job = process.argv[2]
if (job !== 'run' && job !== 'release') stop('Use: npm run android, or npm run android:release')
if (!java) stop('No Java found. Install Android Studio, or set JAVA_HOME.')
if (!sdk) stop('No Android SDK found. Open Android Studio once and finish its setup, or set ANDROID_HOME.')
if (job === 'release' && !existsSync(join(android, 'keystore.properties')))
  stop('android/keystore.properties is missing: it says which key signs the app (see android/app/build.gradle).')

const env = { ...process.env, JAVA_HOME: java, ANDROID_HOME: sdk }
const run = (command, cwd = root) => execSync(command, { cwd, env, stdio: 'inherit' })
const gradle = process.platform === 'win32' ? '.\\gradlew.bat' : './gradlew'

try {
  run('npm run build')
  run('npx cap sync android')
  if (job === 'run') {
    run(`${gradle} installDebug`, android)
    run(`"${join(sdk, 'platform-tools/adb')}" shell am start -n io.github.edev21.dropsleuth/.MainActivity`)
  } else {
    run(`${gradle} bundleRelease`, android)
    console.log('\nFor Google Play: android/app/build/outputs/bundle/release/app-release.aab')
  }
} catch {
  process.exit(1) // the command that failed has already said why
}
