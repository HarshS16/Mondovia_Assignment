import Link from "next/link";

import { requireStaff } from "@/lib/auth";
import {
  CONSOLE_PAGE_SIZE,
  getStatusCounts,
  listServiceRequests,
  parseConsoleFilters,
  parsePage,
} from "@/lib/console";
import { REQUEST_STATUSES, SERVICE_TYPES } from "@/lib/requests";
import type { RequestStatus } from "@/lib/requests";
import { STATUS_LABELS } from "@/lib/workflow";

export const dynamic = "force-dynamic";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(
    new Date(`${value}T00:00:00`),
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusClass(status: RequestStatus): string {
  switch (status) {
    case "new":
      return "bg-blue-100 text-blue-800";
    case "contacted":
      return "bg-amber-100 text-amber-800";
    case "matched":
      return "bg-emerald-100 text-emerald-800";
    case "closed":
      return "bg-zinc-200 text-zinc-700";
  }
}

export default async function ConsolePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const params = await searchParams;
  const filters = parseConsoleFilters({
    q: firstParam(params.q),
    status: firstParam(params.status),
    service: firstParam(params.service),
    city: firstParam(params.city),
    date: firstParam(params.date),
  });
  const page = parsePage(firstParam(params.page));

  const [result, counts] = await Promise.all([
    listServiceRequests(filters, page),
    getStatusCounts(),
  ]);

  const buildQuery = (nextPage?: number) => {
    const search = new URLSearchParams();
    if (filters.q) search.set("q", filters.q);
    if (filters.status) search.set("status", filters.status);
    if (filters.service) search.set("service", filters.service);
    if (filters.city) search.set("city", filters.city);
    if (filters.date) search.set("date", filters.date);
    if (nextPage && nextPage > 1) search.set("page", String(nextPage));
    return search.toString();
  };

  const buildHref = (nextPage: number) => {
    const query = buildQuery(nextPage);
    return query ? `/console?${query}` : "/console";
  };

  const exportQuery = buildQuery();
  const exportHref = exportQuery ? `/console/export?${exportQuery}` : "/console/export";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-zinc-950">Requests</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Review incoming service requests, assign providers, and update status.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/console/calendar"
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Calendar
          </Link>
          <a
            href={exportHref}
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Export CSV
          </a>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {REQUEST_STATUSES.map((status) => (
          <Link
            key={status}
            href={buildHrefForStatus(status)}
            className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm hover:border-zinc-300"
          >
            <p className="text-sm text-zinc-500">{STATUS_LABELS[status]}</p>
            <p className="mt-2 text-3xl font-semibold text-zinc-950">
              {counts ? counts[status] : "—"}
            </p>
          </Link>
        ))}
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <form action="/console" method="get" className="grid gap-3 md:grid-cols-5">
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Search name, phone, area"
            className="rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-500 md:col-span-2"
          />
          <select
            name="status"
            defaultValue={filters.status}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
          >
            <option value="">All statuses</option>
            {REQUEST_STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
          <select
            name="service"
            defaultValue={filters.service}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500"
          >
            <option value="">All services</option>
            {SERVICE_TYPES.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="text"
              name="city"
              defaultValue={filters.city}
              placeholder="City / area"
              className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-500 focus:border-zinc-500"
            />
            <button
              type="submit"
              className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
            >
              Filter
            </button>
          </div>
        </form>
        {filters.date ? (
          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-700">
              Preferred date: {formatDate(filters.date)}
            </span>
            <Link href="/console" className="text-zinc-500 hover:text-zinc-800 hover:underline">
              Clear
            </Link>
          </div>
        ) : null}
      </section>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        {result.error ? (
          <div className="p-6 text-sm text-red-700">{result.error}</div>
        ) : result.requests.length === 0 ? (
          <div className="p-8 text-center">
            <h2 className="text-lg font-medium text-zinc-900">No requests found</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Try changing the search or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm">
              <thead className="bg-zinc-50 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Service</th>
                  <th className="px-4 py-3">City / area</th>
                  <th className="px-4 py-3">Preferred date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Provider</th>
                  <th className="px-4 py-3">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {result.requests.map((request) => (
                  <tr key={request.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">
                      <Link
                        href={`/console/requests/${request.id}`}
                        className="font-medium text-zinc-950 hover:underline"
                      >
                        {request.customer_name}
                      </Link>
                      <div className="text-xs text-zinc-500">
                        {request.reference_code} · {request.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">{request.service_type}</td>
                    <td className="px-4 py-3 text-zinc-700">{request.city_area}</td>
                    <td className="px-4 py-3 text-zinc-700">
                      {formatDate(request.preferred_date)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(request.status)}`}
                      >
                        {STATUS_LABELS[request.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">
                      {request.provider_name ?? "Unassigned"}
                    </td>
                    <td className="px-4 py-3 text-zinc-500">
                      {formatDateTime(request.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!result.error && result.total > CONSOLE_PAGE_SIZE ? (
          <div className="flex items-center justify-between border-t border-zinc-200 px-4 py-3 text-sm">
            <p className="text-zinc-500">
              Page {result.page} of {result.pageCount} · {result.total} requests
            </p>
            <div className="flex gap-2">
              {result.page > 1 ? (
                <Link
                  href={buildHref(result.page - 1)}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Previous
                </Link>
              ) : (
                <span className="rounded-md border border-zinc-200 px-3 py-1.5 text-zinc-400">
                  Previous
                </span>
              )}
              {result.page < result.pageCount ? (
                <Link
                  href={buildHref(result.page + 1)}
                  className="rounded-md border border-zinc-300 px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  Next
                </Link>
              ) : (
                <span className="rounded-md border border-zinc-200 px-3 py-1.5 text-zinc-400">
                  Next
                </span>
              )}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function buildHrefForStatus(status: RequestStatus) {
  return `/console?status=${status}`;
}
