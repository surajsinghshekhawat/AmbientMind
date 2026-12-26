import { stripSpokenFillers } from './spokenFillers'

const SITES: Record<string, string> = {
  youtube: 'https://www.youtube.com',
  gmail: 'https://mail.google.com',
  google: 'https://www.google.com',
  github: 'https://github.com',
  classroom: 'https://classroom.google.com',
  drive: 'https://drive.google.com',
  maps: 'https://maps.google.com',
  docs: 'https://docs.google.com'
}

export interface OpenInside {
  site: string
  url: string
  app: string
}

/** “Open YouTube inside Google Chrome” is a site in an app, not an app name. */
export function parseOpenInside(text: string): OpenInside | null {
  const line = stripSpokenFillers(text).replace(/[.!]+$/g, '').trim()
  const match = /^open\s+(.+?)\s+(?:in|inside|on)\s+(.+)$/i.exec(line)
  if (!match?.[1] || !match[2]) return null
  const site = match[1].replace(/^(the|a)\s+/i, '').trim()
  const app = match[2].replace(/^(the|my)\s+/i, '').replace(/\s(app|application|browser)$/i, '').trim()
  if (!site || !app) return null
  const key = site.toLowerCase()
  const url = SITES[key] ?? (/^https?:\/\//i.test(site) ? site : site.includes('.') ? `https://${site}` : null)
  if (!url) return null
  return { site, url, app }
}
