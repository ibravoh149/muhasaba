import type { TFunction } from 'i18next';

import { CATEGORY_IMAGES } from '@/components/goal-config/category-images';
import type { ChallengeSchedule, WeekDay } from '@/types/challenge';

const PLACEHOLDER_IMAGE = require('@/assets/images/goals/salat.png');
const DAY_MS = 86_400_000;
const WEEK_ORDER: WeekDay[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export function challengeImage(categoryKey: string | undefined) {
  return (categoryKey && CATEGORY_IMAGES[categoryKey]) || PLACEHOLDER_IMAGE;
}

export function personName(p: { first_name?: string | null; last_name?: string | null } | null | undefined) {
  return [p?.first_name, p?.last_name].filter(Boolean).join(' ');
}

// Challenge dates are calendar days stored at 00:00 UTC; read them back as local
// calendar days so "30 Nov" never shows as 29 Nov west of UTC.
export function dateOnly(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function today(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysBetween(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

export function durationDays(startIso: string, endIso: string) {
  return daysBetween(dateOnly(startIso), dateOnly(endIso)) + 1;
}

export function hasStarted(startIso: string) {
  return dateOnly(startIso) <= today();
}

export function hasEnded(endIso: string) {
  return dateOnly(endIso) < today();
}

export function daysLeft(endIso: string) {
  return Math.max(0, daysBetween(today(), dateOnly(endIso)) + 1);
}

// 1-based day number within the challenge, clamped to its length.
export function currentDay(startIso: string, endIso: string) {
  const day = daysBetween(dateOnly(startIso), today()) + 1;
  return Math.min(Math.max(day, 1), durationDays(startIso, endIso));
}

export function formatShortDate(iso: string, language: string) {
  return dateOnly(iso).toLocaleDateString(language, { day: 'numeric', month: 'short' });
}

export function formatLongDate(iso: string, language: string) {
  return new Date(iso).toLocaleDateString(language, { day: 'numeric', month: 'long', year: 'numeric' });
}

function weekdayName(day: WeekDay, language: string) {
  const monday = new Date(2024, 0, 8);
  monday.setDate(monday.getDate() + WEEK_ORDER.indexOf(day));
  return new Intl.DateTimeFormat(language, { weekday: 'short' }).format(monday);
}

export function scheduleText(schedule: ChallengeSchedule | undefined, t: TFunction, language: string) {
  if (!schedule || schedule.frequency === 'daily') return t('challengeCreate.scheduleDaily');
  if (schedule.frequency === 'count') return t('challengeCreate.scheduleCount', { count: schedule.target ?? 0 });
  const days = [...schedule.target_days].sort((a, b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b));
  return days.map((d) => weekdayName(d, language)).join(', ');
}
