"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { SERVICE_TYPES, REQUEST_STATUSES, type RequestStatus, type ServiceType } from "@/lib/requests";
import { STATUS_LABELS } from "@/lib/workflow";
import type { ConsoleFilters } from "@/lib/console";

const DEBOUNCE_MS = 400;

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-500";

const EMPTY_FILTERS: ConsoleFilters = {
  q: "",
  status: "",
  service: "",
  city: "",
  date: "",
  provider: "",
  otp: "",
};

function buildQuery(filters: ConsoleFilters): string {
  const search = new URLSearchParams();
  if (filters.q) search.set("q", filters.q);
  if (filters.status) search.set("status", filters.status);
  if (filters.service) search.set("service", filters.service);
  if (filters.city) search.set("city", filters.city);
  if (filters.date) search.set("date", filters.date);
  if (filters.provider) search.set("provider", filters.provider);
  if (filters.otp) search.set("otp", filters.otp);
  return search.toString();
}

export function FilterBar({
  filters,
  providers,
}: {
  filters: ConsoleFilters;
  providers: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [values, setValues] = useState<ConsoleFilters>(filters);

  // Keep local state in sync when the URL changes (back/forward, calendar link)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing inputs with URL-driven props
    setValues(filters);
  }, [filters]);

  // Debounced auto-apply: any filter change updates the URL after a pause
  useEffect(() => {
    const timeout = setTimeout(() => {
      const query = buildQuery(values);
      const target = query ? `/console?${query}` : "/console";
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== target) {
        router.replace(target);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(timeout);
  }, [values, router]);

  const update = <K extends keyof ConsoleFilters>(key: K, value: ConsoleFilters[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const reset = () => {
    setValues(EMPTY_FILTERS);
  };

  const hasActiveFilters = Object.values(values).some((value) => value !== "");

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <input
          type="search"
          value={values.q}
          onChange={(event) => update("q", event.target.value)}
          placeholder="Search name, phone, area"
          aria-label="Search requests"
          className={inputClass}
        />
        <select
          value={values.status}
          onChange={(event) => update("status", event.target.value as RequestStatus | "")}
          aria-label="Filter by status"
          className={inputClass}
        >
          <option value="">All statuses</option>
          {REQUEST_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <select
          value={values.service}
          onChange={(event) => update("service", event.target.value as ServiceType | "")}
          aria-label="Filter by service type"
          className={inputClass}
        >
          <option value="">All services</option>
          {SERVICE_TYPES.map((service) => (
            <option key={service} value={service}>
              {service}
            </option>
          ))}
        </select>
        <select
          value={values.provider}
          onChange={(event) => update("provider", event.target.value)}
          aria-label="Filter by provider"
          className={inputClass}
        >
          <option value="">All providers</option>
          {providers.map((provider) => (
            <option key={provider.id} value={provider.id}>
              {provider.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-3">
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={reset}
            className="text-sm font-medium text-zinc-600 hover:text-red-700"
          >
            Reset filters
          </button>
        ) : null}
        <span className="ml-auto text-xs text-zinc-400">Filters apply automatically</span>
      </div>
    </div>
  );
}
