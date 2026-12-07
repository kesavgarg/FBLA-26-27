import { Badge } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/session";
import { listAllPrescriptions } from "@/lib/data/staff";
import { storeToday } from "@/lib/domain/refills";

export const metadata = { title: "Back office · Prescriptions" };

/**
 * Every prescription on file, for the pharmacist, doctor and admins:
 * who it's for, the directions, refills left and whether it's still valid.
 */
export default async function PrescriptionsPage() {
  await requireRole(["staff", "doctor", "owner"], "/staff/prescriptions");
  const rows = await listAllPrescriptions();
  const today = storeToday();

  return (
    <>
      <div>
        <h1 className="text-[2rem] font-semibold tracking-tight">
          Prescriptions
        </h1>
        <p className="text-lg text-ink/80">
          Every prescription on file. Doctors add new ones by approving a
          patient’s request. All records are fictional.
        </p>
      </div>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-canvas">
        <table className="w-full min-w-[56rem] text-left">
          <caption className="sr-only">All prescriptions</caption>
          <thead className="bg-sky-50 text-sm text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Rx number
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Patient
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Medicine
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Directions
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Refills left
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((rx) => {
              const expired = rx.expiresOn < today;
              return (
                <tr key={rx.id}>
                  <td className="tabular px-4 py-3 font-semibold">
                    {rx.rxNumber}
                  </td>
                  <td className="px-4 py-3">{rx.patientName}</td>
                  <td className="px-4 py-3">
                    {rx.productName}
                    {rx.prescriberName && (
                      <span className="block text-sm text-muted">
                        by {rx.prescriberName}
                      </span>
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-sm text-ink/85">
                    {rx.directions}
                  </td>
                  <td className="tabular px-4 py-3">{rx.refillsRemaining}</td>
                  <td className="px-4 py-3">
                    {expired ? (
                      <Badge tone="danger">Expired {rx.expiresOn}</Badge>
                    ) : rx.status === "active" ? (
                      <Badge tone="success">Active</Badge>
                    ) : rx.status === "pending_approval" ? (
                      <Badge tone="warning">Pending</Badge>
                    ) : (
                      <Badge>
                        {rx.status === "denied" ? "Denied" : "Inactive"}
                      </Badge>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
