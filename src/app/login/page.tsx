import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getStaffSession } from "@/lib/auth";
import { LoginForm } from "./components/login-form";

export const metadata: Metadata = {
  title: "Staff sign in",
  description: "Sign in to the Mondovia operations console.",
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const staff = await getStaffSession();
  if (staff) {
    redirect("/console");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <section className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
          Mondovia operations
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-zinc-950">Staff sign in</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Use your staff account to review and manage service requests.
        </p>
        <div className="mt-6">
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
