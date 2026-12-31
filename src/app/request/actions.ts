"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";

import { requestFormSchema } from "@/lib/requests";
import {
  generateCompletionOtp,
  generateReferenceCode,
  hashCompletionOtp,
} from "@/lib/otp";
import { createPublicSupabaseClient } from "@/lib/supabase/public";

export type SubmitRequestState =
  | { status: "idle" }
  | {
      status: "success";
      referenceCode: string | null;
      otp: string | null;
      possibleDuplicate: boolean;
      message: string;
    }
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
      referenceCode: null,
      otp: null,
      possibleDuplicate: false,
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

    const { data: duplicate } = await supabase.rpc("find_open_duplicate", {
      p_phone: data.phone,
      p_service_type: data.serviceType,
      p_within_days: 7,
    });

    const otp = generateCompletionOtp();
    let referenceCode: string | null = null;
    let inserted = false;

    for (let attempt = 0; attempt < 5 && !inserted; attempt += 1) {
      referenceCode = generateReferenceCode();
      const { error } = await supabase.from("service_requests").insert({
        id: crypto.randomUUID(),
        reference_code: referenceCode,
        otp_hash: hashCompletionOtp(otp, referenceCode),
        customer_name: data.name,
        phone: data.phone,
        service_type: data.serviceType,
        city_area: data.cityArea,
        preferred_date: data.preferredDate,
        language: data.language,
        notes: data.notes || null,
      });

      if (!error) {
        inserted = true;
      } else if (error.code !== "23505") {
        return {
          status: "error",
          message: "We could not save your request. Please try again.",
        };
      }
    }

    if (!inserted || !referenceCode) {
      return {
        status: "error",
        message: "We could not save your request. Please try again.",
      };
    }

    return {
      status: "success",
      referenceCode,
      otp,
      possibleDuplicate: duplicate === true,
      message: "Your service request was submitted successfully.",
    };
  } catch {
    return {
      status: "error",
      message: "We could not save your request. Please try again.",
    };
  }
}
