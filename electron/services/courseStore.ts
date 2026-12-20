import { randomUUID } from 'node:crypto'
import type { Course } from '@shared/fileIndex'
import { getTaskStore } from './taskStore'

export type { Course }

interface CourseRow {
  id: string
  title: string
  folder: string
  created_at: string
  updated_at: string
}

function toCourse(row: CourseRow): Course {
  return {
    id: row.id,
    title: row.title,
    folder: row.folder,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

export function listCourses(): Course[] {
  return getTaskStore()
    .prepare<[], CourseRow>(`SELECT * FROM courses ORDER BY updated_at DESC`)
    .all()
    .map(toCourse)
}

export function getCourse(id: string): Course | null {
  const row = getTaskStore()
    .prepare<[string], CourseRow>(`SELECT * FROM courses WHERE id = ?`)
    .get(id)
  return row ? toCourse(row) : null
}

export function addCourse(title: string, folder: string): Course {
  const now = new Date().toISOString()
  const row: CourseRow = {
    id: randomUUID(),
    title: title.trim() || folder.split(/[/\\]/).filter(Boolean).pop() || 'Course',
    folder,
    created_at: now,
    updated_at: now
  }
  getTaskStore()
    .prepare(
      `INSERT INTO courses (id, title, folder, created_at, updated_at)
       VALUES (@id, @title, @folder, @created_at, @updated_at)
       ON CONFLICT (folder) DO UPDATE SET title = excluded.title, updated_at = excluded.updated_at`
    )
    .run(row)
  const stored = getTaskStore()
    .prepare<[string], CourseRow>(`SELECT * FROM courses WHERE folder = ?`)
    .get(folder)
  return toCourse(stored ?? row)
}

export function removeCourse(id: string): void {
  getTaskStore().prepare(`DELETE FROM courses WHERE id = ?`).run(id)
}
