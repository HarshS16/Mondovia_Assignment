"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

import { requestFormSchema } from "@/lib/requests";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export type SubmitRequestState =
  | { status: "idle" }
  | { status: "success"; requestId: string | null; message: string }
  | { status: "error"; message: string };

export async function submitServiceRequest(input: unknown): Promise<SubmitRequestState> {
  const parsed = requestFormSchema.safeParse(input);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Please check the form and try again.",
    };
  }

  const data = parsed.data;

  if (data.website) {
    return {
      status: "success",
      requestId: null,
      message: "Your request has been received.",
    };
  }

  try {
    const supabase = createPublicSupabaseClient();
    const headerStore = await headers();
    const forwardedFor = headerStore.get("x-forwarded-for")?.split(",")[0]?.trim();
    const ip = forwardedFor || headerStore.get("x-real-ip") || "unknown";
    const rateKey = createHash("sha256")
      .update(`${ip}:${data.phone}`)
      .digest("hex");

    const { data: allowed, error: rateLimitError } = await supabase.rpc(
      "consume_request_rate_limit",
      {
        p_key: rateKey,
        p_limit: 5,
        p_window_seconds: 60 * 60,
      },
    );

    if (rateLimitError) {
      return {
        status: "error",
        message: "We could not submit your request right now. Please try again.",
      };
    }

    if (allowed !== true) {
      return {
        status: "error",
        message: "Too many requests were submitted recently. Please try again later.",
      };
    }

    const requestId = crypto.randomUUID();

    const { error } = await supabase.from("service_requests").insert({
      id: requestId,
      customer_name: data.name,
      phone: data.phone,
      service_type: data.serviceType,
      city_area: data.cityArea,
      preferred_date: data.preferredDate,
      language: data.language,
      notes: data.notes || null,
    });

    if (error) {
      return {
        status: "error",
        message: "We could not save your request. Please try again.",
      };
    }

    return {
      status: "success",
      requestId,
      message: "Your service request was submitted successfully.",
    };
  } catch {
    return {
      status: "error",
      message: "We could not save your request. Please try again.",
    };
  }
}
