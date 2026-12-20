/**
 * Authority gate: should this sender be asking the user to do this?
 *
 * Extraction answers "what does this ask?". This module answers the second
 * question, with deterministic signals only — no extra model call. Unverified
 * and blocked requests still surface as suggestions with the clues attached;
 * they are never auto-added to the list.
 */

export type AuthorityLevel = 'trusted' | 'unverified' | 'blocked'

export interface AuthorityInput {
  sender: string
  subject: string
  body: string
  labels?: string[]
  authResults?: string
  /** Addresses the user has written to, lowercased. Empty means "unknown". */
  knownSenders?: Iterable<string>
  userEmail?: string
  /** Extracted titles, when the gate runs after extraction. */
  taskTitles?: string[]
}

export interface AuthoritySignals {
  spamLabel: boolean
  authFail: boolean
  unknownSender: boolean
  brandMismatch: boolean
  lookalike: boolean
  recipientSpoof: boolean
  linkMismatch: boolean
  riskyAsk: boolean
}

export interface AuthorityVerdict {
  level: AuthorityLevel
  reasons: string[]
  signals: AuthoritySignals
}

const URL_HOST = /\bhttps?:\/\/([a-z0-9.-]+)/gi
const LINK_PLACEHOLDER = /\[link: ([a-z0-9.-]+)\]/gi

/** Public suffixes where the registrable name is three labels. */
const COMPOUND_SUFFIX = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'gov.uk',
  'com.au',
  'net.au',
  'co.nz',
  'co.za',
  'co.in',
  'com.sg',
  'com.my',
  'co.zm',
  'com.ng',
  'com.br',
  'co.jp',
  'co.kr',
  'com.mx',
  'com.hk'
])

/**
 * Brands phishing mail impersonates. Official domains are the only ones that
 * may use the name in the From display or subject.
 */
const BRANDS: { name: string; aliases: string[]; domains: string[] }[] = [
  { name: 'Apple', aliases: ['apple', 'icloud', 'itunes'], domains: ['apple.com', 'icloud.com'] },
  { name: 'Google', aliases: ['google', 'gmail'], domains: ['google.com', 'gmail.com', 'googlemail.com'] },
  { name: 'Microsoft', aliases: ['microsoft', 'outlook', 'office 365', 'office365'], domains: ['microsoft.com', 'outlook.com', 'live.com', 'office.com'] },
  { name: 'Amazon', aliases: ['amazon'], domains: ['amazon.com'] },
  { name: 'PayPal', aliases: ['paypal'], domains: ['paypal.com'] },
  { name: 'DHL', aliases: ['dhl'], domains: ['dhl.com', 'dhl.de'] },
  { name: 'FedEx', aliases: ['fedex'], domains: ['fedex.com'] },
  { name: 'UPS', aliases: ['ups'], domains: ['ups.com'] },
  { name: 'Chase', aliases: ['chase'], domains: ['chase.com', 'jpmorganchase.com'] },
  { name: 'Wells Fargo', aliases: ['wells fargo'], domains: ['wellsfargo.com'] },
  { name: 'Bank of America', aliases: ['bank of america'], domains: ['bankofamerica.com'] },
  { name: 'IRS', aliases: ['irs'], domains: ['irs.gov'] },
  { name: 'cPanel', aliases: ['cpanel'], domains: ['cpanel.net', 'cpanel.com'] },
  { name: 'Dropbox', aliases: ['dropbox'], domains: ['dropbox.com'] },
  { name: 'Netflix', aliases: ['netflix'], domains: ['netflix.com'] },
  { name: 'LinkedIn', aliases: ['linkedin'], domains: ['linkedin.com'] },
  { name: 'Adobe', aliases: ['adobe'], domains: ['adobe.com'] },
  { name: 'Meta', aliases: ['facebook', 'instagram', 'whatsapp'], domains: ['facebook.com', 'meta.com', 'instagram.com', 'whatsapp.com', 'fb.com'] },
  { name: 'DocuSign', aliases: ['docusign'], domains: ['docusign.com', 'docusign.net'] }
]

/** Hosts that often appear in real mail without matching the From domain. */
const LINK_ALLOW = new Set([
  'google.com',
  'googleusercontent.com',
  'gstatic.com',
  'youtube.com',
  'microsoft.com',
  'office.com',
  'sharepoint.com',
  'linkedin.com',
  'zoom.us',
  'calendly.com',
  'docusign.com',
  'docusign.net',
  'github.com'
])

const RISKY_ASK =
  /\b(?:wire transfer|wire the|transfer (?:funds|money)|send (?:over )?(?:your )?(?:login|password|credentials|login details|login info)|(?:your )?(?:password|passw[oо]rd|credentials?|login details)\b|verify (?:your )?(?:account|email|mailbox|identity)|confirm (?:your )?(?:identity|account|delivery|shipment|waybill)|keep existing passw|release pending|mailbox.{0,40}(?:full|terminat)|account.{0,20}terminat|click (?:here|below) to (?:verify|secure|unlock|restore)|download (?:your )?(?:waybill|invoice)|download (?:and (?:install|execute) )?(?:the )?(?:attached )?(?:security )?update)\b/i

const AUTH_FAIL = /(?:spf|dkim|dmarc)\s*=\s*(?:fail|softfail)\b/i

export function parseFrom(from: string): { display: string; email: string; domain: string | null } {
  const trimmed = from.trim()
  const angled = /^(?:"?([^"<]*)"?\s*)?<([^>]+)>/.exec(trimmed)
  if (angled) {
    const email = angled[2]!.trim().toLowerCase()
    return { display: (angled[1] ?? '').trim(), email, domain: domainOf(email) }
  }
  const email = trimmed.replace(/^<|>$/g, '').toLowerCase()
  return { display: '', email, domain: domainOf(email) }
}

export function domainOf(address: string): string | null {
  const match = /@([a-z0-9.-]+)/i.exec(address)
  return match?.[1]?.toLowerCase().replace(/\.$/, '') ?? null
}

export function registrable(host: string): string {
  const parts = host.toLowerCase().replace(/\.$/, '').split('.').filter(Boolean)
  if (parts.length <= 2) return parts.join('.')
  const lastTwo = parts.slice(-2).join('.')
  if (COMPOUND_SUFFIX.has(lastTwo)) return parts.slice(-3).join('.')
  return lastTwo
}

export function linkHosts(text: string): string[] {
  const hosts = new Set<string>()
  for (const pattern of [URL_HOST, LINK_PLACEHOLDER]) {
    pattern.lastIndex = 0
    for (const match of text.matchAll(pattern)) hosts.add(match[1]!.toLowerCase().replace(/\.$/, ''))
  }
  return [...hosts]
}

function word(alias: string): RegExp {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i')
}

function brandFor(text: string, display: string): (typeof BRANDS)[number] | null {
  for (const brand of BRANDS) {
    for (const alias of brand.aliases) {
      // Three-letter names ("UPS") only count in the display name, not "sign ups".
      if (alias.length <= 3) {
        if (word(alias).test(display)) return brand
      } else if (word(alias).test(text)) {
        return brand
      }
    }
  }
  return null
}

function official(brand: (typeof BRANDS)[number], domain: string | null): boolean {
  if (!domain) return false
  const got = registrable(domain)
  return brand.domains.some((allowed) => got === allowed || got.endsWith(`.${allowed}`))
}

function lookalikeDomain(domain: string | null): (typeof BRANDS)[number] | null {
  if (!domain) return null
  const got = registrable(domain)
  const compact = got.replace(/[^a-z0-9]/g, '')
  for (const brand of BRANDS) {
    if (official(brand, domain)) continue
    for (const alias of brand.aliases) {
      const needle = alias.replace(/[^a-z0-9]/g, '')
      if (needle.length < 4) continue
      if (compact.includes(needle)) return brand
    }
  }
  return null
}

export function riskyAskText(text: string): boolean {
  return RISKY_ASK.test(text)
}

export function judgeAuthority(input: AuthorityInput): AuthorityVerdict {
  const from = parseFrom(input.sender)
  const displaySubject = `${from.display} ${input.subject}`
  const taskBlob = (input.taskTitles ?? []).join('\n')
  const askText = `${input.subject}\n${input.body}\n${taskBlob}`
  const labels = input.labels ?? []
  const known = input.knownSenders ? new Set([...input.knownSenders].map((s) => s.toLowerCase())) : null

  const spamLabel = labels.includes('SPAM') || labels.includes('PHISHING')
  const authFail = !!input.authResults && AUTH_FAIL.test(input.authResults)
  const unknownSender = !!known && known.size > 0 && !known.has(from.email)
  const brand = brandFor(displaySubject, from.display)
  const brandMismatch = !!brand && !official(brand, from.domain)
  const lookalikeBrand = lookalikeDomain(from.domain)
  const lookalike = !!lookalikeBrand
  const userDomain = input.userEmail ? domainOf(input.userEmail) : null
  const userReg = userDomain ? registrable(userDomain) : null
  const senderReg = from.domain ? registrable(from.domain) : null
  const recipientSpoof =
    !!userReg &&
    !!senderReg &&
    senderReg !== userReg &&
    (word(userReg).test(from.display) || word(userReg.split('.')[0] ?? '').test(from.display))
  const foreignLinks = linkHosts(`${input.subject}\n${input.body}`).filter((host) => {
    const got = registrable(host)
    if (LINK_ALLOW.has(got)) return false
    if (!senderReg) return true
    return got !== senderReg
  })
  const linkMismatch = foreignLinks.length > 0
  const riskyAsk = riskyAskText(askText)

  const reasons: string[] = []
  if (spamLabel) reasons.push('Gmail labelled this as spam or phishing')
  if (authFail) reasons.push('The sending domain failed SPF, DKIM or DMARC')
  if (unknownSender) reasons.push(`First time seeing ${from.email || 'this sender'}`)
  if (brandMismatch && brand) {
    reasons.push(`Claims to be ${brand.name}, but the address is ${from.email || from.domain || 'unknown'}`)
  }
  if (lookalike && lookalikeBrand) {
    reasons.push(`The sending domain looks like ${lookalikeBrand.name} (${from.domain})`)
  }
  if (recipientSpoof) reasons.push(`The display name copies ${userReg}, but the address is ${from.email}`)
  if (linkMismatch) {
    const host = foreignLinks[0]
    reasons.push(`A link goes to ${host}, not ${senderReg ?? 'the sender'}`)
  }
  if (riskyAsk) reasons.push('The ask is a payment, password or account-recovery step')

  const impersonation = brandMismatch || lookalike || recipientSpoof
  let level: AuthorityLevel = 'trusted'
  if (spamLabel || (impersonation && (riskyAsk || linkMismatch))) {
    level = 'blocked'
  } else if (impersonation || linkMismatch || authFail || unknownSender || (riskyAsk && linkMismatch)) {
    level = 'unverified'
  }

  return {
    level,
    reasons,
    signals: {
      spamLabel,
      authFail,
      unknownSender,
      brandMismatch,
      lookalike,
      recipientSpoof,
      linkMismatch,
      riskyAsk
    }
  }
}

/** Auto-accept is only for senders the gate already trusts. */
export function mayAutoAccept(level: AuthorityLevel): boolean {
  return level === 'trusted'
}
