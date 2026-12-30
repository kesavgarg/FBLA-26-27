/**
 * Tell "the database can't be reached" apart from every other problem.
 * PURE function. It matters because we only show the saved backup catalog
 * for a real outage; a bug or a permission error must stay visible.
 */
export type ServiceError = { message?: string; name?: string; status?: number } | null | undefined;

export function isOutage(error: ServiceError, status: number | undefined = error?.status): boolean {
  if (!error) return false;
  // No HTTP status means no answer came back at all; 5xx means the service failed.
  if (status !== undefined && status >= 500) return true;
  const text = `${error.name ?? ""} ${error.message ?? ""}`.toLowerCase();
  return /fetch failed|failed to fetch|load failed|networkerror|timeout|timed out|aborted|enotfound|econnrefused|retryablefetch/.test(text);
}
