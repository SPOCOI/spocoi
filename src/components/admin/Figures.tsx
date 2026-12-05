// Numbers set large and light on the page itself, the way the people
// section sets them: no card around each one.

export function Figures({
  items,
  size = "lg",
}: {
  items: { value: string | number; label: string; note?: string }[];
  size?: "lg" | "md";
}) {
  return (
    <dl
      className={`grid grid-cols-2 gap-x-6 gap-y-8 ${
        items.length > 4 ? "sm:grid-cols-3 lg:grid-cols-6" : "md:grid-cols-4"
      }`}
    >
      {items.map((item) => (
        <div key={item.label} className="flex flex-col-reverse">
          <dt>
            <span className="block text-sm font-medium text-ink">{item.label}</span>
            {item.note && <span className="block text-xs text-ink-soft">{item.note}</span>}
          </dt>
          <dd
            className={`font-light tabular-nums tracking-tight text-ink ${size === "lg" ? "text-5xl" : "text-3xl"}`}
          >
            {typeof item.value === "number" ? item.value.toLocaleString("ro-RO") : item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A plain list of name and count, with a bar showing each row's share. */
export function Tally({ title, rows }: { title: string; rows: { name: string; count: number }[] }) {
  const most = Math.max(1, ...rows.map((row) => row.count));
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">Încă nu sunt date.</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {rows.map((row) => (
            <li key={row.name} className="text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="truncate text-ink-soft">{row.name}</span>
                <span className="font-medium tabular-nums text-ink">{row.count.toLocaleString("ro-RO")}</span>
              </div>
              <div className="mt-1 h-1 rounded-full" style={{ background: "var(--color-line)" }}>
                <div
                  className="h-1 rounded-full"
                  style={{ width: `${(100 * row.count) / most}%`, background: "var(--color-hill-near)" }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
