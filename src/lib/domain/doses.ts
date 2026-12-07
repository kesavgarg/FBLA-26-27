/**
 * Medicine schedule for the dashboard. PURE functions: no database, no clock
 * (the caller passes "now"), so each rule can be unit-tested.
 *
 * A prescription's directions are written in plain words ("Take 1 tablet by
 * mouth once daily"). We read the common patterns and turn them into clock
 * times in the store's time zone. Anything we can't read is shown as
 * "follow the label" instead of guessing.
 */

/** "HH:MM" times of day (24-hour clock). */
export type DoseTime = string;

/** Turn written directions into the times of day to take each dose. */
export function doseTimesFor(directions: string): DoseTime[] {
  const text = directions.toLowerCase();
  const every = text.match(/every\s+(\d{1,2})\s+hours?/);
  if (every) {
    const gap = Number(every[1]);
    if (gap >= 4 && gap <= 24 && 24 % gap === 0) {
      // Start at 7 AM and space the doses evenly through the day.
      return Array.from({ length: 24 / gap }, (_, i) => toClock(7 * 60 + i * gap * 60));
    }
  }
  const times = (n: string) => new RegExp(`(${n}) times (a |per )?day|(${n}) times daily`);
  if (times("four|4").test(text) || /\bqid\b/.test(text)) return ["08:00", "12:00", "16:00", "20:00"];
  if (times("three|3").test(text) || /\btid\b/.test(text)) return ["08:00", "14:00", "20:00"];
  if (times("two|2").test(text) || /twice (a |per )?day|twice daily|\bbid\b/.test(text)) return ["09:00", "21:00"];
  if (/bedtime|at night|every night|nightly/.test(text)) return ["21:30"];
  if (/every morning|in the morning|each morning/.test(text)) return ["08:00"];
  if (/once (a |per )?day|once daily|every day|daily/.test(text)) return ["09:00"];
  return [];
}

/** Minutes after midnight → "HH:MM" (wraps past midnight). */
export function toClock(minutes: number): DoseTime {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "HH:MM" → minutes after midnight. */
export function toMinutes(time: DoseTime): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export type ScheduleRx = {
  id: string;
  name: string;
  directions: string;
  status: string;
  expiresOn: string;
};

export type Dose = {
  rxId: string;
  name: string;
  time: DoseTime;
  /** taken | due (within the hour around now) | missed (over an hour late) | upcoming */
  state: "taken" | "due" | "missed" | "upcoming";
};

/**
 * Today's doses, in time order.
 * @param today   store date "YYYY-MM-DD"
 * @param nowMin  minutes after midnight, store time
 * @param taken   set of "rxId@HH:MM" already marked taken today
 */
export function buildTodaySchedule(prescriptions: ScheduleRx[], today: string, nowMin: number, taken: Set<string>): Dose[] {
  const doses: Dose[] = [];
  for (const rx of prescriptions) {
    if (rx.status !== "active" || rx.expiresOn < today) continue;
    for (const time of doseTimesFor(rx.directions)) {
      const at = toMinutes(time);
      const state = taken.has(`${rx.id}@${time}`)
        ? "taken"
        : nowMin - at > 60
          ? "missed"
          : at - nowMin <= 60
            ? "due"
            : "upcoming";
      doses.push({ rxId: rx.id, name: rx.name, time, state });
    }
  }
  return doses.sort((a, b) => toMinutes(a.time) - toMinutes(b.time) || a.name.localeCompare(b.name));
}

/** The next dose still to take today (due first, then upcoming), or null. */
export function nextDose(schedule: Dose[]): Dose | null {
  return schedule.find((d) => d.state === "due") ?? schedule.find((d) => d.state === "upcoming") ?? null;
}

/**
 * Share of planned doses that were taken on each of the last `days` days
 * (oldest first). Days with nothing planned score null.
 */
export function adherenceByDay(
  prescriptions: ScheduleRx[],
  checkins: { rxId: string; date: string }[],
  dates: string[],
): { date: string; planned: number; taken: number; percent: number | null }[] {
  return dates.map((date) => {
    let planned = 0;
    for (const rx of prescriptions) {
      if (rx.status !== "active" || rx.expiresOn < date) continue;
      planned += doseTimesFor(rx.directions).length;
    }
    const taken = checkins.filter((c) => c.date === date).length;
    return { date, planned, taken: Math.min(taken, planned), percent: planned ? Math.round((Math.min(taken, planned) / planned) * 100) : null };
  });
}

/** "2026-12-06" minus n days, as "YYYY-MM-DD" (calendar math in UTC, no time zone drift). */
export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
