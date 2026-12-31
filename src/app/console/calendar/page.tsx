import Link from "next/link";

import { requireStaff } from "@/lib/auth";
import { getPreferredDateCounts } from "@/lib/console";

export const dynamic = "force-dynamic";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function toISODate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseMonth(value: string | undefined): { year: number; month: number } {
  const match = value?.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (month >= 1 && month <= 12) {
      return { year, month };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireStaff();
  const params = await searchParams;
  const rawMonth = Array.isArray(params.month) ? params.month[0] : params.month;
  const { year, month } = parseMonth(rawMonth);

  const counts = await getPreferredDateCounts(year, month);

  const today = new Date();
  const todayISO = toISODate(today.getFullYear(), today.getMonth() + 1, today.getDate());

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: Array<{ day: number; iso: string; count: number } | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const iso = toISODate(year, month, day);
    cells.push({ day, iso, count: counts?.[iso] ?? 0 });
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  const monthParam = `${year}-${String(month).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/console" className="text-sm text-zinc-500 hover:text-zinc-800">
            ← Back to requests
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-zinc-950">
            {MONTH_NAMES[month - 1]} {year}
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Requests by preferred service date. Select a day to filter the list.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/console/calendar?month=${prev.year}-${String(prev.month).padStart(2, "0")}`}
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            ← Prev
          </Link>
          <Link
            href={`/console/calendar?month=${next.year}-${String(next.month).padStart(2, "0")}`}
            className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Next →
          </Link>
        </div>
      </div>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium uppercase tracking-wide text-zinc-500">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2">
              {day}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {cells.map((cell, index) =>
            cell === null ? (
              <div key={`blank-${index}`} className="min-h-20 rounded-lg" />
            ) : cell.count > 0 ? (
              <Link
                key={cell.iso}
                href={`/console?date=${cell.iso}`}
                className={`flex min-h-20 flex-col items-center justify-center rounded-lg border px-2 py-2 text-sm transition-colors ${
                  cell.iso === todayISO
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-200 bg-zinc-50 text-zinc-900 hover:border-zinc-400 hover:bg-zinc-100"
                }`}
              >
                <span className="font-medium">{cell.day}</span>
                <span
                  className={`mt-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    cell.iso === todayISO ? "bg-white/20 text-white" : "bg-zinc-900 text-white"
                  }`}
                >
                  {cell.count}
                </span>
              </Link>
            ) : (
              <div
                key={cell.iso}
                className={`flex min-h-20 flex-col items-center justify-center rounded-lg border border-zinc-100 px-2 py-2 text-sm ${
                  cell.iso === todayISO ? "border-zinc-400 text-zinc-900" : "text-zinc-400"
                }`}
              >
                <span className="font-medium">{cell.day}</span>
              </div>
            ),
          )}
        </div>
      </section>

      <p className="text-sm text-zinc-500">
        Showing {monthParam} · {Object.keys(counts ?? {}).length} days with requests
      </p>
    </div>
  );
}
