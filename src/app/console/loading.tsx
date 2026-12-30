export default function ConsoleLoading() {
  return (
    <div className="space-y-4" aria-live="polite">
      <div className="h-8 w-56 animate-pulse rounded-md bg-zinc-200" />
      <div className="grid gap-4 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl bg-zinc-200" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-xl bg-zinc-200" />
    </div>
  );
}
