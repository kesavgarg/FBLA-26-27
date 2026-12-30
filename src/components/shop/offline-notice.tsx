import { Alert } from "@/components/ui/alert";
import type { Dictionary } from "@/lib/i18n";

/** Shown wherever the saved catalog is used because the database can't be reached. */
export function OfflineNotice({ t }: { t: Dictionary }) {
  return (
    <Alert tone="warning" title={t.shop.offlineTitle}>
      {t.shop.offlineBody}
    </Alert>
  );
}
