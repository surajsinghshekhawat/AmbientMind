import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import {
  describeMemory,
  formatClock,
  formatDay,
  matchDeviceAsk,
  type DeviceAsk
} from '@shared/deviceAsk'
import { dryRunOnly, guideBlocks } from '@shared/companionMode'
import type { ChatReply } from '@shared/types'
import { helperHas, helperReady, helperRequest } from '../native/helper'
import { os } from '../platform'
import { chooseEngine, ollamaModelFor } from './ai'
import { loadConfig } from './config'
import { memorySnapshot } from './memoryStore'

const execFileAsync = promisify(execFile)

function reply(text: string, extra: Partial<ChatReply> = {}): ChatReply {
  return { reply: text, actions: extra.actions ?? [], changed: extra.changed ?? false, ...extra }
}

async function batteryLine(): Promise<string> {
  if (os === 'mac') {
    const { stdout } = await execFileAsync('/usr/bin/pmset', ['-g', 'batt'])
    const pct = stdout.match(/(\d+)%/)?.[1]
    const charging = /charging|charged|AC Power/i.test(stdout) && !/discharging/i.test(stdout)
    if (!pct) return 'I could not read the battery.'
    return charging ? `Battery is ${pct} percent and charging.` : `Battery is ${pct} percent.`
  }
  if (os === 'win') {
    const { stdout } = await execFileAsync('powershell.exe', [
      '-NoProfile',
      '-Command',
      '(Get-CimInstance Win32_Battery | Select-Object -First 1 EstimatedChargeRemaining, BatteryStatus | ConvertTo-Json -Compress)'
    ])
    const parsed = JSON.parse(stdout || '{}') as { EstimatedChargeRemaining?: number; BatteryStatus?: number }
    if (parsed.EstimatedChargeRemaining == null) return 'I could not read the battery.'
    const charging = parsed.BatteryStatus === 2
    return charging
      ? `Battery is ${parsed.EstimatedChargeRemaining} percent and charging.`
      : `Battery is ${parsed.EstimatedChargeRemaining} percent.`
  }
  return 'I can read the battery on Mac and Windows.'
}

async function modelLine(): Promise<string> {
  const engine = await chooseEngine('chat')
  if (engine === 'apple') return 'I am running Apple’s on-device model.'
  if (engine === 'ollama') return `I am running the local model ${ollamaModelFor('chat')}.`
  return 'No local model is available right now.'
}

async function setBluetooth(on: boolean): Promise<string> {
  if (helperReady() && helperHas('system')) {
    try {
      const result = await helperRequest('system.bluetooth', { on })
      return result.on ? 'Bluetooth is on.' : 'Bluetooth is off.'
    } catch {
      /* Fall through to the settings pane. */
    }
  }
  if (os === 'mac') {
    await execFileAsync('/usr/bin/open', ['x-apple.systempreferences:com.apple.BluetoothSettings'])
    return on
      ? 'I opened Bluetooth settings. Turn Bluetooth on there if it is still off.'
      : 'I opened Bluetooth settings. Turn Bluetooth off there if it is still on.'
  }
  if (os === 'win') {
    await execFileAsync('cmd.exe', ['/c', 'start', '', 'ms-settings:bluetooth'], { windowsHide: true })
    return 'I opened Bluetooth settings.'
  }
  return 'I cannot change Bluetooth on this computer.'
}

async function wifiDevice(): Promise<string | null> {
  if (os !== 'mac') return null
  const { stdout } = await execFileAsync('/usr/sbin/networksetup', ['-listallhardwareports'])
  const match = stdout.match(/Hardware Port: Wi-Fi\nDevice: (\S+)/)
  return match?.[1] ?? 'en0'
}

async function setWifi(on: boolean): Promise<string> {
  if (os === 'mac') {
    const device = await wifiDevice()
    if (!device) return 'I could not find the Wi-Fi interface.'
    await execFileAsync('/usr/sbin/networksetup', ['-setairportpower', device, on ? 'on' : 'off'])
    return on ? 'Wi-Fi is on.' : 'Wi-Fi is off.'
  }
  if (os === 'win') {
    await execFileAsync('netsh', ['interface', 'set', 'interface', 'Wi-Fi', on ? 'enabled' : 'disabled'])
    return on ? 'Wi-Fi is on.' : 'Wi-Fi is off.'
  }
  return 'I cannot change Wi-Fi on this computer.'
}

async function radioStatus(kind: 'bluetooth' | 'wifi'): Promise<string> {
  if (kind === 'bluetooth' && helperReady() && helperHas('system')) {
    try {
      const result = await helperRequest('system.bluetooth', {})
      return result.on ? 'Bluetooth is on.' : 'Bluetooth is off.'
    } catch {
      /* Fall through. */
    }
  }
  if (kind === 'wifi' && os === 'mac') {
    const device = await wifiDevice()
    if (!device) return 'I could not find the Wi-Fi interface.'
    const { stdout } = await execFileAsync('/usr/sbin/networksetup', ['-getairportpower', device])
    return /:\s*On/i.test(stdout) ? 'Wi-Fi is on.' : 'Wi-Fi is off.'
  }
  return kind === 'bluetooth' ? 'Ask me to turn Bluetooth on or off.' : 'Ask me to turn Wi-Fi on or off.'
}

export async function runDeviceAsk(ask: DeviceAsk, now = new Date()): Promise<ChatReply> {
  const mode = loadConfig().companionMode
  if (ask.kind === 'time') return reply(`It is ${formatClock(now)}.`)
  if (ask.kind === 'date') return reply(`Today is ${formatDay(now)}.`)
  if (ask.kind === 'battery') return reply(await batteryLine())
  if (ask.kind === 'model') return reply(await modelLine())
  if (ask.kind === 'memory') {
    const config = loadConfig()
    const snap = memorySnapshot()
    return reply(
      describeMemory({
        name: config.displayName,
        aboutMe: config.aboutMe,
        role: snap.role,
        facts: snap.facts.map((fact) => fact.text)
      })
    )
  }

  const radio = ask.kind
  if (ask.on == null) return reply(await radioStatus(radio))
  if (guideBlocks(mode)) return reply(`Guide does not turn ${radio === 'wifi' ? 'Wi-Fi' : 'Bluetooth'} ${ask.on ? 'on' : 'off'}.`)
  if (dryRunOnly(mode)) return reply(`Dry-run: would turn ${radio === 'wifi' ? 'Wi-Fi' : 'Bluetooth'} ${ask.on ? 'on' : 'off'}.`)
  try {
    return reply(radio === 'bluetooth' ? await setBluetooth(ask.on) : await setWifi(ask.on), { changed: true })
  } catch (err) {
    return reply((err as Error).message)
  }
}

export async function tryDeviceAsk(text: string): Promise<ChatReply | null> {
  const ask = matchDeviceAsk(text)
  if (!ask) return null
  return runDeviceAsk(ask)
}
