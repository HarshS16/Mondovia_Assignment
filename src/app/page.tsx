import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-zinc-50">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-16">
        <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
          Mondovia services
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl">
          Request home services. Track every step.
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-zinc-600">
          Customers can submit a service request in minutes, and the operations team
          can review, assign providers, and move each request through a clear status
          flow.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href="/request"
            className="inline-flex items-center justify-center rounded-md bg-zinc-900 px-5 py-3 text-sm font-medium text-white hover:bg-zinc-700"
          >
            Submit a request
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-md border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            Staff sign in
          </Link>
        </div>

        <section className="mt-14 grid gap-4 sm:grid-cols-3">
          {[
            ["Public intake", "A validated form captures customer details and preferred service timing."],
            ["Ops console", "Search, filter, assign providers, and update request status."],
            ["Audit trail", "Status changes and assignments are recorded for every request."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold text-zinc-950">{title}</h2>
              <p className="mt-2 text-sm text-zinc-600">{body}</p>
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}
