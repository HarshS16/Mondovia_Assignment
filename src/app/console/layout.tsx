import type { ReactNode } from "react";
import Link from "next/link";

import { requireStaff } from "@/lib/auth";
import { LogoutButton } from "./components/logout-button";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const staff = await requireStaff();

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link href="/console" className="text-lg font-semibold text-zinc-950">
              Mondovia Ops Console
            </Link>
            <p className="text-sm text-zinc-500">Signed in as {staff.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/request"
              className="rounded-md border border-zinc-300 px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Public form
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
