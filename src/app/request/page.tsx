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
        <RequestForm />
      </div>
    </main>
  );
}
