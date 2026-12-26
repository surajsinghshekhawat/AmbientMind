import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { HelperError, type HelperEvents, type HelperMethod, type HelperMethods } from '@shared/helperProtocol'
import { devEnv, devHooks } from '../devHooks'
import { isMac, os } from '../platform'
import { HelperClient, type HelperState } from './helperClient'

/**
 * The one helper process for the app's lifetime: Swift on Mac, PowerShell UIA on Windows.
 *
 * Packaged, it sits beside the app binary in Contents/MacOS, so it is signed
 * with the app and macOS attributes its permission prompts to AmbientMind.
 * In development it comes from `./dev npm run helper`; AMBIENTMIND_HELPER
 * points elsewhere when set.
 */
let client: HelperClient | null = null

export function helperPath(): string {
  const override = devEnv('AMBIENTMIND_HELPER')
  if (override) return override
  if (os === 'win') {
    const packed = join(app.getAppPath(), 'native', 'win-helper', 'helper.ps1')
    const unpacked = packed.replace('app.asar', 'app.asar.unpacked')
    return existsSync(unpacked) ? unpacked : packed
  }
  if (app.isPackaged) return join(process.resourcesPath, '..', 'MacOS', 'ambientmind-helper')
  return join(app.getAppPath(), '.local', 'build', 'mac-helper', 'release', 'ambientmind-helper')
}

/** The helper reads AMBIENTMIND_QA itself, so a release build must not pass it on. */
function helperEnv(): NodeJS.ProcessEnv {
  if (devHooks) return process.env
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('AMBIENTMIND_QA')))
}

export function startHelper(): HelperClient | null {
  if (client) return client
  if (!isMac && os !== 'win') return null
  const path = helperPath()
  if (!existsSync(path)) {
    console.warn(`[helper] not found at ${path}; using fallbacks (build it with ./dev npm run helper)`)
    return null
  }
  const command = os === 'win' ? 'powershell.exe' : path
  client = new HelperClient({
    command,
    ...(os === 'win' ? { args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path] } : {}),
    env: helperEnv(),
    log: (message) => console.log(`[helper] ${message}`)
  })
  client.on('state', (state: HelperState) => {
    console.log(`[helper] ${state}`)
    relay.emit('state', state)
  })
  client.on('event', (name: string, data: unknown) => relay.emit(`event:${name}`, data))
  client.start()
  return client
}

const relay = new EventEmitter()

/** Subscribes to one kind of helper event, across restarts. Returns the unsubscribe. */
export function onHelperEvent<E extends keyof HelperEvents>(name: E, handler: (data: HelperEvents[E]) => void): () => void {
  relay.on(`event:${name}`, handler)
  return () => relay.off(`event:${name}`, handler)
}

/** Fires on every state change, e.g. to re-register hotkeys once the helper is ready again. */
export function onHelperState(handler: (state: HelperState) => void): () => void {
  relay.on('state', handler)
  return () => relay.off('state', handler)
}

export async function stopHelper(): Promise<void> {
  const running = client
  client = null
  await running?.stop()
}

export function helperReady(): boolean {
  return client?.state === 'ready'
}

/** Whether the running helper has a feature; an older build simply lacks it. */
export function helperHas(feature: string): boolean {
  return helperReady() && (client?.hello?.features.includes(feature) ?? false)
}

/** Rejects with `unavailable` off the Mac or when the helper is not running. */
export function helperRequest<M extends HelperMethod>(
  method: M,
  params: HelperMethods[M]['params'],
  options: { timeoutMs?: number } = {}
): Promise<HelperMethods[M]['result']> {
  if (!client) return Promise.reject(new HelperError('unavailable', 'No helper on this platform or build'))
  return client.request(method, params, options)
}
