import { parseFrom } from './authority'

/** Read-only Classroom scopes from the product brief. Never Drive. */
export const CLASSROOM_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.me.readonly'
] as const

export interface ClassroomDate {
  year: number
  month: number
  day: number
}

export interface ClassroomTime {
  hours?: number
  minutes?: number
  seconds?: number
}

export interface ClassroomCourse {
  id: string
  name: string
  section?: string
  courseState?: string
}

export interface ClassroomWork {
  id: string
  title: string
  description?: string
  state?: string
  alternateLink?: string
  dueDate?: ClassroomDate
  dueTime?: ClassroomTime
  maxPoints?: number
}

export interface ClassroomAnnouncement {
  id: string
  text?: string
  alternateLink?: string
  creationTime?: string
}

export interface ClassroomSubmission {
  id?: string
  state?: string
}

export const SUBMITTED = new Set(['TURNED_IN', 'RETURNED'])

export function classroomDeadline(dueDate: ClassroomDate, dueTime?: ClassroomTime | null, now = new Date()): string {
  const hours = dueTime?.hours ?? 23
  const minutes = dueTime?.minutes ?? 59
  const seconds = dueTime?.seconds ?? 0
  const local = new Date(dueDate.year, dueDate.month - 1, dueDate.day, hours, minutes, seconds, 0)
  if (Number.isNaN(local.getTime())) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 0, 0).toISOString()
  }
  return local.toISOString()
}

export function workTitle(course: ClassroomCourse, work: ClassroomWork): string {
  const courseName = course.name.trim()
  const title = work.title.trim()
  if (!courseName) return title
  if (title.toLowerCase().startsWith(courseName.toLowerCase())) return title
  return `${courseName}: ${title}`
}

/**
 * Coursework with a due date becomes a task in code. Unpublished or already
 * submitted work is not a task — we do not complete homework.
 */
export function taskFromCoursework(
  course: ClassroomCourse,
  work: ClassroomWork,
  submission?: ClassroomSubmission | null
): { title: string; deadline: string; sourceId: string; sourceUrl: string | null; evidence: string; rawContext: string } | null {
  if (!work.dueDate) return null
  if (work.state && work.state !== 'PUBLISHED') return null
  if (submission && SUBMITTED.has(submission.state ?? '')) return null
  const title = workTitle(course, work)
  if (!title) return null
  return {
    title,
    deadline: classroomDeadline(work.dueDate, work.dueTime ?? null),
    sourceId: `${course.id}:${work.id}`,
    sourceUrl: work.alternateLink ?? null,
    evidence: work.title,
    rawContext: [course.name, work.title, work.description ?? ''].filter(Boolean).join('\n\n')
  }
}

const CLASSROOM_HOST = /(?:^|@)(?:comments-noreply\.|mailer-daemon\.|noreply\.)?classroom\.google\.com$/i
const CLASSROOM_FROM = /classroom\.google\.com/i

export function isClassroomMail(message: { sender: string; subject?: string }): boolean {
  const from = parseFrom(message.sender)
  if (from.domain === 'classroom.google.com') return true
  if (CLASSROOM_HOST.test(from.email)) return true
  return CLASSROOM_FROM.test(message.sender)
}

const NEW_ASSIGNMENT = /^(?:\[[^\]]+\]\s*)?(?:new assignment|assigned|posted):\s*(.+)$/i
const DUE_SOON = /^(?:\[[^\]]+\]\s*)?(.+?)\s+is due\s+(today|tomorrow|tonight|this week|[A-Za-z]+ \d{1,2})\b/i
const DUE_DATE =
  /\bdue\s+(?:on\s+)?(today|tomorrow|tonight|this week|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day(?: \d{1,2}(?:,\s*\d{4})?)?|[A-Za-z]+ \d{1,2}(?:,\s*\d{4})?|\d{1,2} [A-Za-z]+(?: \d{4})?)\b/i

export interface ParsedClassroomMail {
  title: string
  dueHint: string | null
  course: string | null
}

/**
 * Fallback when Classroom API scopes are missing (college admin blocked the
 * app). Reads the notification Gmail that Classroom already sends. No model.
 */
export function parseClassroomMail(message: { sender: string; subject: string; body: string }): ParsedClassroomMail | null {
  if (!isClassroomMail(message)) return null
  const subject = message.subject.trim()
  const assigned = NEW_ASSIGNMENT.exec(subject)
  const dueSoon = DUE_SOON.exec(subject)
  const title = (assigned?.[1] ?? dueSoon?.[1] ?? subject.replace(/^\[[^\]]+\]\s*/, '')).trim()
  if (!title) return null
  const from = parseFrom(message.sender)
  const course = from.display && !/^classroom$/i.test(from.display) ? from.display : null
  const dueHint = dueSoon?.[2] ?? DUE_DATE.exec(`${subject}\n${message.body}`)?.[1] ?? null
  return { title: course && !title.toLowerCase().includes(course.toLowerCase()) ? `${course}: ${title}` : title, dueHint, course }
}
