"use server";

import { z } from "zod";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string };

const credentialsSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export async function loginWithPassword(input: unknown): Promise<LoginState> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Enter a valid email and password.",
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });

    if (error || !data.user) {
      return {
        status: "error",
        message: "Invalid email or password.",
      };
    }

    const { data: profile, error: profileError } = await supabase
      .from("staff_profiles")
      .select("is_active")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (profileError || !profile?.is_active) {
      await supabase.auth.signOut();
      return {
        status: "error",
        message: "This account is not authorized for the staff console.",
      };
    }

    return { status: "success" };
  } catch {
    return {
      status: "error",
      message: "We could not sign you in. Please try again.",
    };
  }
}
