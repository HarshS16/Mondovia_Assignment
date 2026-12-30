import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div className="text-center">
        <h1 className="text-2xl font-semibold text-zinc-950">Page not found</h1>
        <p className="mt-2 text-zinc-600">The page or request you are looking for does not exist.</p>
        <Link
          href="/"
          className="mt-5 inline-block rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
        >
          Go home
        </Link>
      </div>
    </main>
  );
}
