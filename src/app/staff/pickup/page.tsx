import {
  DayToggle,
  SlotCapacityForm,
} from "@/components/staff/pickup-controls";
import { Card } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { listPickupSlotsForStaff } from "@/lib/data/staff";
import { groupSlotsByDay } from "@/lib/domain/slots";

export const metadata = { title: "Staff · Pickup times" };

/**
 * Pickup availability for the next week. Staff, the doctor and admins can
 * close a time (0 orders), allow more orders at a busy time, or close a
 * whole day. Bookings already made are never dropped.
 */
export default async function PickupTimesPage() {
  await requireRole(["staff", "doctor", "owner"], "/staff/pickup");
  const slots = await listPickupSlotsForStaff(7);
  const days = groupSlotsByDay(
    slots.map((s) => ({ ...s, remaining: s.capacity - s.booked })),
    "en",
  );

  return (
    <>
      <div>
        <h1 className="text-[2rem] font-semibold tracking-tight">
          Pickup times
        </h1>
        <p className="text-lg text-ink/80">
          Choose when customers can pick up. Set how many orders each time can
          take, use 0 to close it, or close a whole day. Orders already booked
          are always kept.
        </p>
      </div>
      {days.length === 0 && (
        <p className="text-muted">No pickup times in the next week.</p>
      )}
      {days.map((day) => {
        const open = day.slots.some((s) => s.capacity > s.booked);
        const booked = day.slots.reduce((sum, s) => sum + s.booked, 0);
        return (
          <Card key={day.key} className="flex flex-col gap-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">{day.label}</h2>
                <p className="text-sm text-muted">
                  {open ? "Open" : "Closed"} · {booked}{" "}
                  {booked === 1 ? "order" : "orders"} booked
                </p>
              </div>
              <DayToggle day={day.key} label={day.label} open={open} />
            </div>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
              {day.slots.map((slot) => (
                <li key={slot.id} className="contents">
                  <SlotCapacityForm slot={slot} />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </>
  );
}
