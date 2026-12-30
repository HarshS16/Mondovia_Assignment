import "server-only";

import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StaffSession = {
  userId: string;
  email: string;
  role: "staff" | "admin";
};

export async function getStaffSession(): Promise<StaffSession | null> {
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  try {
    supabase = await createSupabaseServerClient();
  } catch (error) {
    console.error("Supabase is not configured or unreachable.", error);
    return null;
  }
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("staff_profiles")
    .select("role, is_active")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profileError || !profile?.is_active) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? "",
    role: profile.role,
  };
}

export async function requireStaff(): Promise<StaffSession> {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/login");
  }
  return staff;
}
