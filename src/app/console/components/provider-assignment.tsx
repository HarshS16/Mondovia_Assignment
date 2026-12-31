"use client";

import { useState, useTransition } from "react";

import { assignRequestProvider } from "../actions";

export function ProviderAssignment({
  requestId,
  currentProviderId,
  providers,
  suggestedProviderId,
  disabled,
}: {
  requestId: string;
  currentProviderId: string | null;
  providers: { id: string; name: string }[];
  suggestedProviderId?: string | null;
  disabled: boolean;
}) {
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const providerId = String(formData.get("providerId") ?? "") || null;

    setMessage("");
    startTransition(async () => {
      const result = await assignRequestProvider(requestId, providerId);
      setMessage(
        result.status === "success" ? "Assignment updated." : result.message,
      );
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label htmlFor="providerId" className="block text-sm font-medium text-zinc-700">
          Assigned provider
        </label>
        <select
          id="providerId"
          name="providerId"
          defaultValue={currentProviderId ?? ""}
          disabled={disabled || providers.length === 0}
          className="mt-1 block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-zinc-900 shadow-sm outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 disabled:bg-zinc-100"
        >
          <option value="">Unassigned</option>
          {providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
              {provider.id === suggestedProviderId ? " (suggested)" : ""}
            </option>
          ))}
        </select>
      </div>

      {providers.length === 0 ? (
        <p className="text-sm text-zinc-500">No active providers are available.</p>
      ) : null}

      <button
        type="submit"
        disabled={disabled || providers.length === 0 || isPending}
        className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Saving..." : "Save assignment"}
      </button>

      {message ? (
        <p className="text-sm text-zinc-600" role="status">
          {message}
        </p>
      ) : null}
    </form>
  );
}
