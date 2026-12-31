import { requireStaff } from "@/lib/auth";
import { exportServiceRequestsCsv, parseConsoleFilters } from "@/lib/console";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await requireStaff();

  const { searchParams } = new URL(request.url);
  const filters = parseConsoleFilters({
    q: searchParams.get("q") ?? undefined,
    status: searchParams.get("status") ?? undefined,
    service: searchParams.get("service") ?? undefined,
    city: searchParams.get("city") ?? undefined,
    date: searchParams.get("date") ?? undefined,
    provider: searchParams.get("provider") ?? undefined,
    otp: searchParams.get("otp") ?? undefined,
  });

  const csv = await exportServiceRequestsCsv(filters);
  if (csv === null) {
    return new Response("Unable to export requests.", { status: 500 });
  }

  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="mondovia-requests-${stamp}.csv"`,
    },
  });
}
