import { z } from 'zod';
import type { ApiClient } from '../../lib/api/client';
import { createMyScheduleApi } from './my-schedule-api';
import { schoolPeriodSchema } from './school-periods';
import { addSchoolDays, schoolDay } from './school-dates';
import {
  daySchema,
  instantSchema,
  lessonSchema,
  positiveIdSchema,
  uuidSchema,
} from '../../lib/api/contracts';

export const intervalSchema = z
  .object({ starts_at: instantSchema, ends_at: instantSchema })
  .superRefine((value, context) => {
    if (Date.parse(value.ends_at) <= Date.parse(value.starts_at))
      context.addIssue({
        code: 'custom',
        message: 'Конец урока должен быть позже начала.',
        path: ['ends_at'],
      });
    if (
      new Date(value.starts_at).toISOString().slice(0, 10) !==
      new Date(value.ends_at).toISOString().slice(0, 10)
    )
      context.addIssue({
        code: 'custom',
        message: 'Урок должен начинаться и заканчиваться в один день UTC.',
        path: ['ends_at'],
      });
  });
export const createLessonInputSchema = intervalSchema.safeExtend({
  class_id: positiveIdSchema,
  teacher_id: uuidSchema,
  subject_id: positiveIdSchema,
});
export const updateLessonInputSchema = intervalSchema.safeExtend({
  expected_version: positiveIdSchema,
});
export type CreateLessonInput = z.infer<typeof createLessonInputSchema>;
export type UpdateLessonInput = z.infer<typeof updateLessonInputSchema>;

export const directoryClassSchema = z.object({
  id: positiveIdSchema,
  name: z.string().min(1),
});
export const directorySubjectSchema = z.object({
  id: positiveIdSchema,
  name: z.string().min(1).nullable(),
});
export const directorySchema = z.object({
  classes: z.array(directoryClassSchema),
  subjects: z.array(directorySubjectSchema),
  periods: z.array(schoolPeriodSchema),
});
export const teacherOptionSchema = z.object({
  id: uuidSchema,
  full_name: z.string().min(1),
  email: z.string(),
});
const namedLessonSchema = lessonSchema.extend({ teacher_name: z.string().min(1).optional() });
export type NamedLesson = z.infer<typeof namedLessonSchema>;
export type Directory = z.infer<typeof directorySchema>;
export type TeacherOption = z.infer<typeof teacherOptionSchema>;

export function createScheduleApi(client: ApiClient) {
  return {
    ...createMyScheduleApi(client),
    directory(signal?: AbortSignal) {
      return client.json('/api/v1/schedule/directory', { signal }, directorySchema);
    },
    searchTeachers(q: string, signal?: AbortSignal) {
      const query = new URLSearchParams({ q });
      return client.json(
        `/api/v1/schedule/teachers?${query}`,
        { signal },
        z.array(teacherOptionSchema),
      );
    },
    async listLessons(classId: number, day: string, signal?: AbortSignal) {
      // School midnight (+05) starts on the preceding UTC date. Preserve the
      // legacy UTC-day transport and keep only rows starting on this school day.
      const selectedDay = daySchema.parse(day);
      const class_id = String(positiveIdSchema.parse(classId));
      const get = (date: string) => {
        const query = new URLSearchParams({ class_id, date, include_teacher_names: 'true' });
        return client.json(
          `/api/v1/schedule/lessons?${query}`,
          { signal },
          z.array(namedLessonSchema),
        );
      };
      const days = await Promise.all([get(selectedDay), get(addSchoolDays(selectedDay, -1))]);
      const rows = new Map<number, NamedLesson>();
      for (const lesson of days.flat()) {
        if (schoolDay(new Date(lesson.starts_at)) === selectedDay && !rows.has(lesson.id))
          rows.set(lesson.id, lesson);
      }
      return [...rows.values()];
    },
    createLesson(input: CreateLessonInput, idempotencyKey: string) {
      return client.json(
        '/api/v1/schedule/lessons',
        {
          method: 'POST',
          headers: { 'Idempotency-Key': z.string().min(1).parse(idempotencyKey) },
          body: JSON.stringify(createLessonInputSchema.parse(input)),
        },
        lessonSchema,
      );
    },
    updateLesson(id: number, input: UpdateLessonInput) {
      return client.json(
        `/api/v1/schedule/lessons/${positiveIdSchema.parse(id)}`,
        { method: 'PATCH', body: JSON.stringify(updateLessonInputSchema.parse(input)) },
        lessonSchema,
      );
    },
    cancelLesson(id: number, expectedVersion: number) {
      return client.json(
        `/api/v1/schedule/lessons/${positiveIdSchema.parse(id)}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({ expected_version: positiveIdSchema.parse(expectedVersion) }),
        },
        lessonSchema,
      );
    },
  };
}
