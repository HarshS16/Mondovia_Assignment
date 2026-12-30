"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { getStaffSession } from "@/lib/auth";
import { canAssignProvider, canTransitionStatus, isRequestStatus } from "@/lib/workflow";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type ConsoleActionState =
  | { status: "success"; message?: string }
  | { status: "error"; message: string };

const requestIdSchema = z.string().uuid();
const providerIdSchema = z.string().uuid().nullable();
const otpSchema = z.string().regex(/^\d{4}$/, "Enter the 4-digit OTP.");

export async function updateRequestStatus(
  requestId: string,
  status: string,
): Promise<ConsoleActionState> {
  const staff = await getStaffSession();
  if (!staff) {
    return { status: "error", message: "Your session has expired. Please sign in again." };
  }

  if (!requestIdSchema.safeParse(requestId).success || !isRequestStatus(status)) {
    return { status: "error", message: "Invalid status update request." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: current, error: fetchError } = await supabase
    .from("service_requests")
    .select("status, otp_verified_at")
    .eq("id", requestId)
    .maybeSingle();

  if (fetchError || !current) {
    return { status: "error", message: "Request not found." };
  }

  if (status === "closed" && !current.otp_verified_at) {
    return {
      status: "error",
      message: "Verify the customer's completion OTP before closing this request.",
    };
  }

  const currentStatus = current.status as Parameters<typeof canTransitionStatus>[0];
  if (!canTransitionStatus(currentStatus, status)) {
    return {
      status: "error",
      message: `Cannot move a request from ${currentStatus} to ${status}.`,
    };
  }

  const { error } = await supabase
    .from("service_requests")
    .update({ status })
    .eq("id", requestId);

  if (error) {
    return { status: "error", message: "Unable to update the request status." };
  }

  refresh();
  return { status: "success" };
}

export async function assignRequestProvider(
  requestId: string,
  providerId: string | null,
): Promise<ConsoleActionState> {
  const staff = await getStaffSession();
  if (!staff) {
    return { status: "error", message: "Your session has expired. Please sign in again." };
  }

  if (
    !requestIdSchema.safeParse(requestId).success ||
    !providerIdSchema.safeParse(providerId).success
  ) {
    return { status: "error", message: "Invalid assignment request." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: current, error: fetchError } = await supabase
    .from("service_requests")
    .select("status, assigned_provider_id")
    .eq("id", requestId)
    .maybeSingle();

  if (fetchError || !current) {
    return { status: "error", message: "Request not found." };
  }

  const currentStatus = current.status as Parameters<typeof canAssignProvider>[0];
  const currentProviderId = current.assigned_provider_id as string | null;

  if (!canAssignProvider(currentStatus) && providerId !== currentProviderId) {
    return { status: "error", message: "Closed requests cannot be assigned." };
  }

  if (providerId === currentProviderId) {
    return { status: "success" };
  }

  if (providerId) {
    const { data: provider, error: providerError } = await supabase
      .from("providers")
      .select("id")
      .eq("id", providerId)
      .eq("is_active", true)
      .maybeSingle();

    if (providerError || !provider) {
      return { status: "error", message: "Provider not found or inactive." };
    }
  }

  const { error } = await supabase
    .from("service_requests")
    .update({ assigned_provider_id: providerId })
    .eq("id", requestId);

  if (error) {
    return { status: "error", message: "Unable to update the provider assignment." };
  }

  refresh();
  return { status: "success" };
}

export async function verifyRequestOtp(
  requestId: string,
  otp: string,
): Promise<ConsoleActionState> {
  const staff = await getStaffSession();
  if (!staff) {
    return { status: "error", message: "Your session has expired. Please sign in again." };
  }

  if (!requestIdSchema.safeParse(requestId).success || !otpSchema.safeParse(otp).success) {
    return { status: "error", message: "Enter the 4-digit OTP shown by the customer." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("verify_request_otp", {
    p_request_id: requestId,
    p_otp: otp,
  });

  if (error || data !== true) {
    return { status: "error", message: "That OTP is incorrect. Ask the customer to confirm it." };
  }

  refresh();
  return { status: "success", message: "OTP verified." };
}

export async function signOut(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
