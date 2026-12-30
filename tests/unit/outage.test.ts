import { describe, expect, it } from "vitest";
import { isOutage } from "@/lib/domain/outage";

describe("isOutage", () => {
  it.each([
    [{ message: "TypeError: fetch failed" }, 0],
    [{ message: "TimeoutError: The operation was aborted due to timeout" }, 0],
    [{ message: "project paused" }, 540],
    [{ name: "AuthRetryableFetchError", message: "{}" }, undefined],
  ])("treats %j (status %s) as an outage", (error, status) => expect(isOutage(error, status)).toBe(true));

  it.each([
    [null, 200],
    [{ message: "permission denied for table products" }, 403],
    [{ message: 'column "nmae" does not exist' }, 400],
    [{ name: "AuthApiError", message: "Invalid login credentials" }, 400],
  ])("does not hide %j (status %s)", (error, status) => expect(isOutage(error, status)).toBe(false));
});
