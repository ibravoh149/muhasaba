/** The calendar day after a YYYY-MM-DD day. */
export function nextDayKey(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const d = new Date(year, month - 1, date + 1);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
}
