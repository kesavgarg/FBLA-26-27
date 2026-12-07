import { describe, expect, it } from "vitest";
import { adherenceByDay, buildTodaySchedule, doseTimesFor, nextDose, shiftDate } from "@/lib/domain/doses";

describe("doseTimesFor", () => {
  it("reads the common patterns", () => {
    expect(doseTimesFor("Take 1 tablet by mouth once daily.")).toEqual(["09:00"]);
    expect(doseTimesFor("Take 1 tablet at bedtime.")).toEqual(["21:30"]);
    expect(doseTimesFor("Take 1 tablet every morning.")).toEqual(["08:00"]);
    expect(doseTimesFor("Take 1 capsule every 8 hours until finished.")).toEqual(["07:00", "15:00", "23:00"]);
    expect(doseTimesFor("Take 2 capsules twice a day")).toEqual(["09:00", "21:00"]);
    expect(doseTimesFor("1 capsule three times daily as needed for cough")).toEqual(["08:00", "14:00", "20:00"]);
  });

  it("returns nothing it can't read, instead of guessing", () => {
    expect(doseTimesFor("Use as directed by your doctor.")).toEqual([]);
    expect(doseTimesFor("Take every 7 hours")).toEqual([]);
  });
});

describe("buildTodaySchedule", () => {
  const rx = [
    { id: "a", name: "Lisinopril", directions: "once daily", status: "active", expiresOn: "2027-06-01" },
    { id: "b", name: "Levothyroxine", directions: "every morning", status: "active", expiresOn: "2027-06-01" },
    { id: "c", name: "Atorvastatin", directions: "at bedtime", status: "active", expiresOn: "2026-11-01" },
  ];

  it("labels doses taken, missed, due and upcoming, and skips expired prescriptions", () => {
    const at1030 = 10 * 60 + 30;
    const schedule = buildTodaySchedule(rx, "2026-12-06", at1030, new Set(["b@08:00"]));
    expect(schedule.map((d) => `${d.name} ${d.time} ${d.state}`)).toEqual([
      "Levothyroxine 08:00 taken",
      "Lisinopril 09:00 missed",
    ]);
    const at0830 = 8 * 60 + 30;
    expect(nextDose(buildTodaySchedule(rx, "2026-12-06", at0830, new Set()))?.name).toBe("Levothyroxine");
  });
});

describe("adherenceByDay", () => {
  it("counts taken doses against planned ones", () => {
    const rx = [{ id: "a", name: "A", directions: "twice a day", status: "active", expiresOn: "2027-01-01" }];
    const result = adherenceByDay(rx, [{ rxId: "a", date: "2026-12-05" }], ["2026-12-04", "2026-12-05"]);
    expect(result.map((r) => r.percent)).toEqual([0, 50]);
  });

  it("does date math without time-zone drift", () => {
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
  });
});
