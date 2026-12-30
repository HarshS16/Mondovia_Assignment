import type { Metadata } from "next";

import { RequestForm } from "./components/request-form";

export const metadata: Metadata = {
  title: "Submit a service request",
  description: "Tell us what service you need and our operations team will follow up.",
};

export default function RequestPage() {
  return (
    <main className="min-h-screen bg-zinc-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
            Mondovia services
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-950">
            Submit a service request
          </h1>
          <p className="mt-3 text-zinc-600">
            Fill out the form below and our operations team will contact you to match
            your request with the right provider.
          </p>
        </div>

        <section className="rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <RequestForm />
        </section>
      </div>
    </main>
  );
}
