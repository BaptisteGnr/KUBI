import type { CourseType } from '../services/adeParser';

export const COURSE_TYPE_COLORS: Record<CourseType, string> = {
  CM: '#2563EB',
  TD: '#16A34A',
  TP: '#9333EA',
  EXAM: '#DC2626',
  OTHER: '#64748B',
};

export const COURSE_TYPE_LABELS: Record<CourseType, string> = {
  CM: 'CM',
  TD: 'TD',
  TP: 'TP',
  EXAM: 'EXAM',
  OTHER: 'AUTRE',
};
