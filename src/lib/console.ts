import "server-only";

import type { ServiceRequest, Provider, AuditEvent } from "@/lib/types";
import type { RequestStatus, ServiceType } from "@/lib/requests";
import { REQUEST_STATUSES, SERVICE_TYPES } from "@/lib/requests";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const CONSOLE_PAGE_SIZE = 10;

export type OtpFilter = "" | "verified" | "unverified";

export type ConsoleFilters = {
  q: string;
  status: RequestStatus | "";
  service: ServiceType | "";
  city: string;
  date: string;
  provider: string;
  otp: OtpFilter;
};

export type ConsoleRequestItem = ServiceRequest & {
  provider_name: string | null;
};

export type ConsoleListResult = {
  requests: ConsoleRequestItem[];
  total: number;
  page: number;
  pageCount: number;
  error?: string;
};

export type RequestDetailResult = {
  request: ServiceRequest | null;
  provider: Provider | null;
  providers: Provider[];
  auditEvents: AuditEvent[];
  providerNames: Record<string, string>;
  error?: string;
};

function isRequestStatus(value: string): value is RequestStatus {
  return REQUEST_STATUSES.includes(value as RequestStatus);
}

function isServiceType(value: string): value is ServiceType {
  return SERVICE_TYPES.includes(value as ServiceType);
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID_LIKE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseConsoleFilters(input: {
  q?: string;
  status?: string;
  service?: string;
  city?: string;
  date?: string;
  provider?: string;
  otp?: string;
}): ConsoleFilters {
  return {
    q: sanitizeSearch(input.q ?? ""),
    status: input.status && isRequestStatus(input.status) ? input.status : "",
    service: input.service && isServiceType(input.service) ? input.service : "",
    city: sanitizeSearch(input.city ?? ""),
    date: input.date && DATE_PATTERN.test(input.date) ? input.date : "",
    provider:
      input.provider && UUID_LIKE_PATTERN.test(input.provider) ? input.provider : "",
    otp: input.otp === "verified" || input.otp === "unverified" ? input.otp : "",
  };
}

export function parsePage(value: string | undefined): number {
  const page = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function sanitizeSearch(value: string): string {
  return value
    .replace(/[(),"'%_]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

export async function listServiceRequests(
  filters: ConsoleFilters,
  page: number,
): Promise<ConsoleListResult> {
  const supabase = await createSupabaseServerClient();
  const from = (page - 1) * CONSOLE_PAGE_SIZE;
  const to = from + CONSOLE_PAGE_SIZE - 1;

  let query = supabase
    .from("service_requests")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.service) {
    query = query.eq("service_type", filters.service);
  }
  if (filters.city) {
    query = query.ilike("city_area", `%${filters.city}%`);
  }
  if (filters.date) {
    query = query.eq("preferred_date", filters.date);
  }
  if (filters.provider) {
    query = query.eq("assigned_provider_id", filters.provider);
  }
  if (filters.otp === "verified") {
    query = query.not("otp_verified_at", "is", null);
  } else if (filters.otp === "unverified") {
    query = query.is("otp_verified_at", null);
  }
  if (filters.q) {
    query = query.or(
      `customer_name.ilike.%${filters.q}%,phone.ilike.%${filters.q}%,city_area.ilike.%${filters.q}%,reference_code.ilike.%${filters.q}%`,
    );
  }

  const { data, error, count } = await query;

  if (error) {
    return {
      requests: [],
      total: 0,
      page,
      pageCount: 0,
      error: "Unable to load requests. Please try again.",
    };
  }

  const requests = (data ?? []) as unknown as ServiceRequest[];
  const providerIds = Array.from(
    new Set(
      requests
        .map((request) => request.assigned_provider_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const providerNames = new Map<string, string>();
  if (providerIds.length > 0) {
    const { data: providers } = await supabase
      .from("providers")
      .select("id, name")
      .in("id", providerIds);

    (providers ?? []).forEach((provider: { id: string; name: string }) => {
      providerNames.set(provider.id, provider.name);
    });
  }

  const total = count ?? requests.length;
  const pageCount = Math.max(1, Math.ceil(total / CONSOLE_PAGE_SIZE));

  return {
    requests: requests.map((request) => ({
      ...request,
      provider_name: request.assigned_provider_id
        ? providerNames.get(request.assigned_provider_id) ?? null
        : null,
    })),
    total,
    page,
    pageCount,
    error: page > pageCount && total > 0 ? "That page is out of range." : undefined,
  };
}

export async function getStatusCounts(): Promise<Record<RequestStatus, number> | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from("service_requests").select("status");

  if (error) {
    return null;
  }

  const counts: Record<RequestStatus, number> = {
    new: 0,
    contacted: 0,
    matched: 0,
    closed: 0,
  };

  (data ?? []).forEach((row: { status: RequestStatus }) => {
    if (row.status in counts) {
      counts[row.status] += 1;
    }
  });

  return counts;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function getRequestDetail(id: string): Promise<RequestDetailResult> {
  if (!UUID_PATTERN.test(id)) {
    return {
      request: null,
      provider: null,
      providers: [],
      auditEvents: [],
      providerNames: {},
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: requestData, error: requestError } = await supabase
    .from("service_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (requestError) {
    return {
      request: null,
      provider: null,
      providers: [],
      auditEvents: [],
      providerNames: {},
      error: "Unable to load this request.",
    };
  }

  const request = requestData as unknown as ServiceRequest | null;
  if (!request) {
    return {
      request: null,
      provider: null,
      providers: [],
      auditEvents: [],
      providerNames: {},
    };
  }

  const [providerResult, providersResult, auditResult] = await Promise.all([
    request.assigned_provider_id
      ? supabase.from("providers").select("*").eq("id", request.assigned_provider_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    supabase.from("providers").select("*").eq("is_active", true).order("name"),
    supabase
      .from("audit_events")
      .select("*")
      .eq("request_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const auditEvents = (auditResult.data ?? []) as unknown as AuditEvent[];
  const referencedProviderIds = new Set<string>();
  if (request.assigned_provider_id) {
    referencedProviderIds.add(request.assigned_provider_id);
  }
  auditEvents.forEach((event) => {
    if (event.from_provider_id) referencedProviderIds.add(event.from_provider_id);
    if (event.to_provider_id) referencedProviderIds.add(event.to_provider_id);
  });

  const providerNames: Record<string, string> = {};
  if (referencedProviderIds.size > 0) {
    const { data: providerNameRows } = await supabase
      .from("providers")
      .select("id, name")
      .in("id", Array.from(referencedProviderIds));

    (providerNameRows ?? []).forEach((row: { id: string; name: string }) => {
      providerNames[row.id] = row.name;
    });
  }

  return {
    request,
    provider: (providerResult.data as unknown as Provider | null) ?? null,
    providers: (providersResult.data ?? []) as unknown as Provider[],
    auditEvents,
    providerNames,
    error: providersResult.error || auditResult.error
      ? "Some request details could not be loaded."
      : undefined,
  };
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function exportServiceRequestsCsv(
  filters: ConsoleFilters,
): Promise<string | null> {
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("service_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.service) {
    query = query.eq("service_type", filters.service);
  }
  if (filters.city) {
    query = query.ilike("city_area", `%${filters.city}%`);
  }
  if (filters.date) {
    query = query.eq("preferred_date", filters.date);
  }
  if (filters.provider) {
    query = query.eq("assigned_provider_id", filters.provider);
  }
  if (filters.otp === "verified") {
    query = query.not("otp_verified_at", "is", null);
  } else if (filters.otp === "unverified") {
    query = query.is("otp_verified_at", null);
  }
  if (filters.q) {
    query = query.or(
      `customer_name.ilike.%${filters.q}%,phone.ilike.%${filters.q}%,city_area.ilike.%${filters.q}%,reference_code.ilike.%${filters.q}%`,
    );
  }

  const { data, error } = await query;
  if (error) {
    return null;
  }

  const requests = (data ?? []) as unknown as ServiceRequest[];
  const providerIds = Array.from(
    new Set(
      requests
        .map((request) => request.assigned_provider_id)
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const providerNames = new Map<string, string>();
  if (providerIds.length > 0) {
    const { data: providers } = await supabase
      .from("providers")
      .select("id, name")
      .in("id", providerIds);
    (providers ?? []).forEach((provider: { id: string; name: string }) => {
      providerNames.set(provider.id, provider.name);
    });
  }

  const header = [
    "reference_code",
    "customer_name",
    "phone",
    "service_type",
    "city_area",
    "preferred_date",
    "language",
    "status",
    "provider",
    "otp_verified",
    "created_at",
  ];

  const lines = [header.join(",")];
  for (const request of requests) {
    lines.push(
      [
        request.reference_code,
        request.customer_name,
        request.phone,
        request.service_type,
        request.city_area,
        request.preferred_date,
        request.language,
        request.status,
        request.assigned_provider_id
          ? providerNames.get(request.assigned_provider_id) ?? ""
          : "",
        request.otp_verified_at ? "yes" : "no",
        request.created_at,
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return lines.join("\r\n");
}

export async function listProviderOptions(): Promise<{ id: string; name: string }[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("providers")
    .select("id, name")
    .eq("is_active", true)
    .order("name");
  return (data ?? []) as { id: string; name: string }[];
}

export async function getPreferredDateCounts(
  year: number,
  month: number,
): Promise<Record<string, number> | null> {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase
    .from("service_requests")
    .select("preferred_date")
    .gte("preferred_date", start.toISOString().slice(0, 10))
    .lt("preferred_date", end.toISOString().slice(0, 10));

  if (error) {
    return null;
  }

  const counts: Record<string, number> = {};
  (data ?? []).forEach((row: { preferred_date: string }) => {
    counts[row.preferred_date] = (counts[row.preferred_date] ?? 0) + 1;
  });
  return counts;
}
