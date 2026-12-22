import type { OpeningHours } from '../core/gym';

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK = 7 * 1440;

/** "Monday to Saturday", "Sat and Sun" or "Every day" as day numbers (Sunday is 0). Null when it cannot be read. */
function readDays(text: string): number[] | null {
  const t = text.toLowerCase();
  if (/every ?day|daily|all week/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
  if (/weekdays/.test(t)) return [1, 2, 3, 4, 5];
  if (/weekends?/.test(t)) return [0, 6];
  const out = new Set<number>();
  for (const part of t.split(/,|&|\band\b/)) {
    const found = [...part.matchAll(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*/g)].map((m) => DAYS.indexOf(m[1]));
    if (!found.length || found.length > 2) return null;
    if (found.length === 1) out.add(found[0]);
    else for (let d = found[0]; ; d = (d + 1) % 7) {
      out.add(d);
      if (d === found[1]) break;
    }
  }
  return [...out];
}

/** "6:00 am to 11:00 pm" as minutes after midnight; "Closed" as an empty list. Null when it cannot be read. */
function readTimes(text: string): [number, number][] | null {
  if (/closed/i.test(text)) return [];
  if (/24 ?h|all day/i.test(text)) return [[0, 1440]];
  const times = [...text.matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/gi)].map((m) => {
    const h = Number(m[1]);
    const half = m[3]?.toLowerCase();
    return (half ? (h % 12) + (half === 'pm' ? 12 : 0) : h) * 60 + Number(m[2] ?? 0);
  });
  if (!times.length || times.length % 2 || times.some((t) => t > 1440)) return null;
  const spans: [number, number][] = [];
  for (let i = 0; i < times.length; i += 2) spans.push([times[i], times[i + 1] <= times[i] ? times[i + 1] + 1440 : times[i + 1]]);
  return spans;
}

const clock = (m: number) => `${Math.floor((m % 1440) / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m % 1440 < 720 ? 'am' : 'pm'}`;

/** Whether the gym is open at a moment, in the gym's own time zone. Null when the hours are written in words we cannot read. */
export function openState(hours: OpeningHours[], timezone: string, now: Date): { open: boolean; text: string } | null {
  const spans: [number, number][] = [];
  for (const h of hours) {
    const days = readDays(h.days);
    const times = readTimes(h.time);
    if (!days || !times) return null;
    for (const d of days) for (const [a, b] of times) spans.push([d * 1440 + a, d * 1440 + b]);
  }
  if (!spans.length) return null;
  let at: number;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    at = DAYS.indexOf(get('weekday').toLowerCase()) * 1440 + Number(get('hour')) * 60 + Number(get('minute'));
  } catch {
    return null;
  }
  const current = spans.find(([a, b]) => (at >= a && at < b) || (at + WEEK >= a && at + WEEK < b));
  if (current) return { open: true, text: current[1] - current[0] >= 1440 ? 'Open now' : `Open now, until ${clock(current[1])}` };
  const next = spans.map(([a]) => ((a - at + WEEK) % WEEK)).sort((a, b) => a - b)[0];
  const day = Math.floor(((at + next) % WEEK) / 1440);
  const today = Math.floor(at / 1440);
  const when = day === today && next < 1440 ? '' : day === (today + 1) % 7 ? ' tomorrow' : ` on ${LONG[day]}`;
  return { open: false, text: `Closed now, opens${when} at ${clock(at + next)}` };
}
