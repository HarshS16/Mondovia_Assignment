import { describe, expect, it } from "vitest";

import { requestFormSchema } from "./requests";
import {
  canAssignProvider,
  canTransitionStatus,
  isRequestStatus,
  nextStatus,
} from "./workflow";

const validRequest = {
  name: "Test User",
  phone: "+91 98765 43210",
  serviceType: "Plumbing",
  cityArea: "Andheri",
  preferredDate: "2999-01-01",
  language: "English",
  notes: "",
};

describe("request status workflow", () => {
  it("allows only the defined forward transitions", () => {
    expect(canTransitionStatus("new", "contacted")).toBe(true);
    expect(canTransitionStatus("contacted", "matched")).toBe(true);
    expect(canTransitionStatus("matched", "closed")).toBe(true);

    expect(canTransitionStatus("new", "matched")).toBe(false);
    expect(canTransitionStatus("new", "closed")).toBe(false);
    expect(canTransitionStatus("contacted", "new")).toBe(false);
    expect(canTransitionStatus("matched", "contacted")).toBe(false);
    expect(canTransitionStatus("closed", "new")).toBe(false);
    expect(canTransitionStatus("closed", "closed")).toBe(false);
  });

  it("returns the next allowed status", () => {
    expect(nextStatus("new")).toBe("contacted");
    expect(nextStatus("contacted")).toBe("matched");
    expect(nextStatus("matched")).toBe("closed");
    expect(nextStatus("closed")).toBeNull();
  });

  it("prevents assignment only after a request is closed", () => {
    expect(canAssignProvider("new")).toBe(true);
    expect(canAssignProvider("contacted")).toBe(true);
    expect(canAssignProvider("matched")).toBe(true);
    expect(canAssignProvider("closed")).toBe(false);
  });

  it("recognizes valid status values", () => {
    expect(isRequestStatus("new")).toBe(true);
    expect(isRequestStatus("closed")).toBe(true);
    expect(isRequestStatus("archived")).toBe(false);
  });
});

describe("request form schema", () => {
  it("accepts a valid request", () => {
    expect(requestFormSchema.safeParse(validRequest).success).toBe(true);
  });

  it("rejects invalid service type and past preferred date", () => {
    const invalidService = requestFormSchema.safeParse({
      ...validRequest,
      serviceType: "Unknown",
    });
    expect(invalidService.success).toBe(false);

    const pastDate = requestFormSchema.safeParse({
      ...validRequest,
      preferredDate: "2000-01-01",
    });
    expect(pastDate.success).toBe(false);
  });
});
