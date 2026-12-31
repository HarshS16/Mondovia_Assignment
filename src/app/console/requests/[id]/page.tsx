import Link from "next/link";
import { notFound } from "next/navigation";

import { requireStaff } from "@/lib/auth";
import { getRequestDetail } from "@/lib/console";
import { rankProvidersForRequest } from "@/lib/providers";
import { STATUS_LABELS } from "@/lib/workflow";
import type { AuditEvent } from "@/lib/types";
import { ProviderAssignment } from "../../components/provider-assignment";
import { StatusActions } from "../../components/status-actions";
import { OtpVerification } from "../../components/otp-verification";

export const dynamic = "force-dynamic";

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

function statusClass(status: string): string {
  switch (status) {
    case "new":
      return "bg-blue-100 text-blue-800";
    case "contacted":
      return "bg-amber-100 text-amber-800";
    case "matched":
      return "bg-emerald-100 text-emerald-800";
    case "closed":
      return "bg-zinc-200 text-zinc-700";
    default:
      return "bg-zinc-100 text-zinc-700";
  }
}

function auditDescription(event: AuditEvent): string {
  if (event.event_type === "status_changed") {
    const from = event.from_status ? STATUS_LABELS[event.from_status] : "None";
    const to = event.to_status ? STATUS_LABELS[event.to_status] : "None";
    return `Status changed from ${from} to ${to}`;
  }
  if (event.event_type === "provider_assigned") {
    return "Provider assigned";
  }
  if (event.event_type === "provider_unassigned") {
    return "Provider unassigned";
  }
  return "Completion OTP verified";
}

export default async function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireStaff();
  const { id } = await params;
  const { request, provider, providers, auditEvents, providerNames, error } =
    await getRequestDetail(id);

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-900">
        <h1 className="text-lg font-semibold">Unable to load request</h1>
        <p className="mt-2 text-sm">{error}</p>
      </div>
    );
  }

  if (!request) {
    notFound();
  }

  const { ranked: rankedProviders, topProviderId } = rankProvidersForRequest(
    providers,
    request,
  );
  const suggestedProvider = topProviderId
    ? providers.find((provider) => provider.id === topProviderId) ?? null
    : null;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/console" className="text-sm text-zinc-500 hover:text-zinc-800">
          ← Back to requests
        </Link>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-zinc-950">
              {request.customer_name}
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Request ID:{" "}
              <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono font-semibold text-zinc-900">
                {request.reference_code}
              </code>
            </p>
          </div>
          <span
            className={`inline-flex w-fit rounded-full px-3 py-1 text-sm font-medium ${statusClass(request.status)}`}
          >
            {STATUS_LABELS[request.status]}
          </span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-zinc-950">Request details</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Phone</dt>
              <dd className="mt-1 text-sm text-zinc-900">{request.phone}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Service</dt>
              <dd className="mt-1 text-sm text-zinc-900">{request.service_type}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">City / area</dt>
              <dd className="mt-1 text-sm text-zinc-900">{request.city_area}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Preferred date</dt>
              <dd className="mt-1 text-sm text-zinc-900">{formatDate(request.preferred_date)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Language</dt>
              <dd className="mt-1 text-sm text-zinc-900">{request.language}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Created</dt>
              <dd className="mt-1 text-sm text-zinc-900">{formatDateTime(request.created_at)}</dd>
            </div>
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Notes</dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm text-zinc-900">
                {request.notes || "No notes provided."}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-zinc-950">Audit timeline</h2>
          {auditEvents.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">No audit events yet.</p>
          ) : (
            <ol className="mt-4 space-y-4">
              {auditEvents.map((event) => (
                <li key={event.id} className="border-l-2 border-zinc-200 pl-4">
                  <p className="text-sm font-medium text-zinc-900">{auditDescription(event)}</p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {formatDateTime(event.created_at)}
                    {event.actor_id ? ` · Staff ${event.actor_id.slice(0, 8)}` : " · System"}
                  </p>
                  {(event.from_provider_id || event.to_provider_id) && event.event_type !== "status_changed" ? (
                    <p className="mt-1 text-xs text-zinc-500">
                      {event.from_provider_id
                        ? providerNames[event.from_provider_id] ?? "Previous provider"
                        : "Unassigned"}
                      {" → "}
                      {event.to_provider_id
                        ? providerNames[event.to_provider_id] ?? "Provider"
                        : "Unassigned"}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-zinc-950">Provider</h2>
            <p className="mt-1 text-sm text-zinc-500">
              {provider ? provider.name : "No provider assigned."}
            </p>
            {suggestedProvider ? (
              <p className="mt-2 rounded-md bg-zinc-100 px-3 py-2 text-xs text-zinc-700">
                Suggested: {suggestedProvider.name} — best match for this
                request&apos;s area and language.
              </p>
            ) : null}
            <div className="mt-4">
              <ProviderAssignment
                key={request.assigned_provider_id ?? "unassigned"}
                requestId={request.id}
                currentProviderId={request.assigned_provider_id}
                providers={rankedProviders.map((item) => ({ id: item.id, name: item.name }))}
                suggestedProviderId={topProviderId}
                disabled={request.status === "closed"}
              />
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-zinc-950">Status</h2>
            <p className="mt-1 text-sm text-zinc-500">
              Allowed flow: New → Contacted → Matched → Closed.
            </p>
            <div className="mt-4">
              <StatusActions requestId={request.id} currentStatus={request.status} />
            </div>
          </section>

          <section className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-zinc-950">Completion OTP</h2>
            <div className="mt-4">
              <OtpVerification
                key={request.id}
                requestId={request.id}
                verified={Boolean(request.otp_verified_at)}
                verifiedAt={request.otp_verified_at}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
