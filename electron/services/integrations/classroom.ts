import { resolveWhen } from '@shared/capture'
import {
  isClassroomMail,
  parseClassroomMail,
  taskFromCoursework,
  type ClassroomAnnouncement,
  type ClassroomCourse,
  type ClassroomSubmission,
  type ClassroomWork
} from '@shared/classroom'
import { describeGoogleError } from '@shared/googleError'
import { judgeAuthority } from '@shared/authority'
import type { MessageInput } from '../extract'
import { chooseEngine } from '../ai'
import { extractTasksDetailed } from '../extract'
import { googleFetch, hasClassroomScopes } from '../googleAuth'
import { recordSkip } from '../skipStore'
import { isProcessed, markProcessed, type NewTask } from '../taskStore'

const API = 'https://classroom.googleapis.com/v1'

async function json<T>(url: string): Promise<T> {
  const response = await googleFetch(url)
  if (!response.ok) {
    throw new Error(describeGoogleError('Classroom', response.status, await response.text()))
  }
  return (await response.json()) as T
}

async function listPages<T>(url: string, key: string): Promise<T[]> {
  const collected: T[] = []
  let pageToken: string | undefined
  for (let page = 0; page < 10; page++) {
    const joined = new URL(url)
    if (pageToken) joined.searchParams.set('pageToken', pageToken)
    const data = (await json<Record<string, unknown>>(joined.toString())) as Record<string, unknown>
    const items = data[key]
    if (Array.isArray(items)) collected.push(...(items as T[]))
    pageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken : undefined
    if (!pageToken) break
  }
  return collected
}

export async function listCourses(): Promise<ClassroomCourse[]> {
  const courses = await listPages<ClassroomCourse>(`${API}/courses?studentId=me&courseStates=ACTIVE`, 'courses')
  return courses.filter((course) => course.id && course.name)
}

export async function listCourseWork(courseId: string): Promise<ClassroomWork[]> {
  return listPages<ClassroomWork>(
    `${API}/courses/${encodeURIComponent(courseId)}/courseWork?courseWorkStates=PUBLISHED`,
    'courseWork'
  )
}

export async function listAnnouncements(courseId: string): Promise<ClassroomAnnouncement[]> {
  return listPages<ClassroomAnnouncement>(
    `${API}/courses/${encodeURIComponent(courseId)}/announcements?announcementStates=PUBLISHED`,
    'announcements'
  )
}

export async function mySubmission(courseId: string, workId: string): Promise<ClassroomSubmission | null> {
  const data = await json<{ studentSubmissions?: ClassroomSubmission[] }>(
    `${API}/courses/${encodeURIComponent(courseId)}/courseWork/${encodeURIComponent(workId)}/studentSubmissions?userId=me`
  )
  return data.studentSubmissions?.[0] ?? null
}

function courseworkTask(course: ClassroomCourse, work: ClassroomWork, submission: ClassroomSubmission | null): NewTask | null {
  const mapped = taskFromCoursework(course, work, submission)
  if (!mapped) return null
  return {
    title: mapped.title,
    deadline: mapped.deadline,
    priority: 'medium',
    source: 'classroom',
    sourceId: mapped.sourceId,
    sourceUrl: mapped.sourceUrl,
    people: [],
    rawContext: mapped.rawContext,
    confidence: 1,
    evidence: mapped.evidence,
    status: 'pending',
    authority: 'trusted'
  }
}

function announcementMessage(course: ClassroomCourse, announcement: ClassroomAnnouncement): MessageInput {
  return {
    sender: `${course.name} <classroom@classroom.google.com>`,
    recipients: '',
    sentAt: announcement.creationTime ?? new Date().toISOString(),
    subject: course.name,
    body: announcement.text ?? '',
    labels: ['CLASSROOM']
  }
}

export async function fetchClassroomTasks(options: {
  userName?: string
  userEmail?: string
  aboutMe?: string
}): Promise<{ tasks: NewTask[]; scanned: number; skipped: number }> {
  const tasks: NewTask[] = []
  let scanned = 0
  let skipped = 0
  const courses = await listCourses()
  for (const course of courses) {
    const work = await listCourseWork(course.id)
    for (const item of work) {
      scanned++
      let submission: ClassroomSubmission | null = null
      try {
        submission = await mySubmission(course.id, item.id)
      } catch {
        // Submissions are best-effort: a missing one still becomes a due task.
      }
      const task = courseworkTask(course, item, submission)
      if (!task) {
        skipped++
        continue
      }
      tasks.push(task)
    }

    const announcements = await listAnnouncements(course.id)
    if (!(await chooseEngine())) continue
    for (const announcement of announcements) {
      scanned++
      const message = announcementMessage(course, announcement)
      const sourceId = `ann:${course.id}:${announcement.id}`
      if (isProcessed('classroom', sourceId)) continue
      const extraction = await extractTasksDetailed(message, {
        ...(options.userName ? { userName: options.userName } : {}),
        ...(options.userEmail ? { userEmail: options.userEmail } : {}),
        ...(options.aboutMe ? { aboutMe: options.aboutMe } : {})
      })
      const verdict = judgeAuthority({
        sender: message.sender,
        subject: message.subject,
        body: message.body,
        ...(options.userEmail ? { userEmail: options.userEmail } : {}),
        taskTitles: extraction.tasks.map((task) => task.title)
      })
      markProcessed('classroom', sourceId, extraction.tasks.length > 0 ? 'extracted' : 'skipped', extraction.tasks.length)
      if (extraction.tasks.length === 0 && extraction.skip) {
        recordSkip({
          source: 'classroom',
          sourceId,
          subject: message.subject,
          sender: message.sender,
          reason: extraction.skip.reason,
          detail: extraction.skip.detail
        })
        skipped++
        continue
      }
      if (verdict.level === 'blocked') {
        recordSkip({
          source: 'classroom',
          sourceId,
          subject: message.subject,
          sender: message.sender,
          reason: 'authority_blocked',
          detail: verdict.reasons[0] ?? 'The sender is not trusted'
        })
      }
      for (const task of extraction.tasks) {
        tasks.push({
          title: task.title,
          deadline: task.deadline,
          priority: task.priority,
          source: 'classroom',
          sourceId: `${sourceId}:${task.title.slice(0, 40)}`,
          sourceUrl: announcement.alternateLink ?? null,
          people: task.people,
          rawContext: message.body.slice(0, 2000),
          confidence: task.confidence,
          evidence: task.evidence,
          status: verdict.level === 'trusted' ? 'suggested' : 'suggested',
          authority: verdict.level,
          authorityReasons: verdict.reasons
        })
      }
    }
  }
  return { tasks, scanned, skipped }
}

/**
 * When Classroom API scopes are missing, turn a Classroom notification email
 * into a due task in code. No model.
 */
export function taskFromClassroomMail(message: {
  id: string
  sender: string
  subject: string
  body: string
  sentAt: string
}): NewTask | null {
  const parsed = parseClassroomMail(message)
  if (!parsed) return null
  const deadline = parsed.dueHint ? resolveWhen(parsed.dueHint, new Date(message.sentAt)) : null
  return {
    title: parsed.title,
    deadline,
    priority: 'medium',
    source: 'classroom',
    sourceId: `mail:${message.id}`,
    sourceUrl: `https://mail.google.com/mail/u/0/#all/${message.id}`,
    people: [],
    rawContext: `${message.subject}\n\n${message.body.slice(0, 2000)}`,
    confidence: 1,
    evidence: message.subject,
    status: 'pending',
    authority: 'trusted'
  }
}

export { isClassroomMail, hasClassroomScopes }
