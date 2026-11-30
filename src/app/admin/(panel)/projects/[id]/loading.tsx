export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-gunmetal/15 border-t-gunmetal" />
      <p className="text-sm text-gunmetal/50">Loading proposal…</p>
    </div>
  );
}
