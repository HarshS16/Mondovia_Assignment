"use client";

import { useState, useTransition } from "react";

import type { RequestStatus } from "@/lib/requests";
import { STATUS_LABELS, nextStatus } from "@/lib/workflow";
import { updateRequestStatus } from "../actions";

export function StatusActions({
  requestId,
  currentStatus,
}: {
  requestId: string;
  currentStatus: RequestStatus;
}) {
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const targetStatus = nextStatus(currentStatus);

  if (!targetStatus) {
    return (
      <p className="text-sm text-zinc-500">
        This request is closed and cannot be changed.
      </p>
    );
  }

  const updateStatus = () => {
    setMessage("");
    startTransition(async () => {
      const result = await updateRequestStatus(requestId, targetStatus);
      setMessage(
        result.status === "success"
          ? "Status updated."
          : result.message,
      );
    });
  };

  return (
    <div>
      <button
        type="button"
        onClick={updateStatus}
        disabled={isPending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Updating..." : `Mark as ${STATUS_LABELS[targetStatus]}`}
      </button>
      {message ? (
        <p className="mt-2 text-sm text-zinc-600" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
