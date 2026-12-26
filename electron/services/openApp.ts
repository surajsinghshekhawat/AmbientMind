import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { os } from '../platform'

const execFileAsync = promisify(execFile)

/** Launch a named app. No shell interpolation: the name is one argv entry. */
export async function openApp(target: string): Promise<void> {
  const name = target.trim()
  if (!name) throw new Error('No app name.')
  if (os === 'mac') {
    await execFileAsync('/usr/bin/open', ['-a', name])
    return
  }
  if (os === 'win') {
    await execFileAsync('cmd.exe', ['/c', 'start', '', name], { windowsHide: true })
    return
  }
  throw new Error('Opening apps is only wired on Mac and Windows.')
}
