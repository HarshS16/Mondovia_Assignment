import type { RequestStatus } from "./requests";

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: "New",
  contacted: "Contacted",
  matched: "Matched",
  closed: "Closed",
};

const ALLOWED_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  new: ["contacted"],
  contacted: ["matched"],
  matched: ["closed"],
  closed: [],
};

export function canTransitionStatus(from: RequestStatus, to: RequestStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function nextStatus(from: RequestStatus): RequestStatus | null {
  return ALLOWED_TRANSITIONS[from][0] ?? null;
}

export function canAssignProvider(status: RequestStatus): boolean {
  return status !== "closed";
}

export function isRequestStatus(value: string): value is RequestStatus {
  return value === "new" || value === "contacted" || value === "matched" || value === "closed";
}
