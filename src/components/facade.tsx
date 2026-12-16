const LIT = new Set([1, 3, 4, 6, 9, 10, 12, 15, 16, 17, 20, 23]);

/** Decorative building illustration. */
export function Facade() {
  return (
    <div aria-hidden className="mx-auto grid w-72 grid-cols-3 gap-x-6 gap-y-4 rounded-t-lg bg-brand-800 p-7">
      {Array.from({ length: 24 }, (_, i) => (
        <span key={i} className={`h-7 rounded-sm ${LIT.has(i) ? "bg-[#f6cf7d]" : "bg-brand-950/60"}`} />
      ))}
    </div>
  );
}
