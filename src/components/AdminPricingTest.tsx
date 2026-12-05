import type { PricingTestResponse } from "@/app/actions/admin";
import { Figures } from "@/components/admin/Figures";

function average(values: (number | null)[]): string {
  const nums = values.filter((v): v is number => v !== null);
  if (nums.length === 0) return "–";
  return `$${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2)}`;
}

function price(value: number | null): string {
  return value === null ? "–" : `$${value}`;
}

export function AdminPricingTest({ responses }: { responses: PricingTestResponse[] }) {
  return (
    <section className="pt-10">
      <h2 className="text-lg font-semibold text-ink">Cât ar plăti oamenii pentru Avansat</h2>

      {responses.length === 0 ? (
        <p className="mt-3 max-w-xl text-sm text-ink-soft">
          Încă n-a răspuns nimeni. Trimite linkul <code className="text-ink">/pret-test</code> grupului mic pe care
          vrei să-l întrebi.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink-soft">
            {responses.length === 1 ? "Un răspuns" : `${responses.length} răspunsuri`}, în medie.
          </p>
          <div className="mt-8">
            <Figures
              size="md"
              items={[
                { value: average(responses.map((r) => r.tooCheap)), label: "prea ieftin" },
                { value: average(responses.map((r) => r.bargain)), label: "afacere bună" },
                { value: average(responses.map((r) => r.expensive)), label: "începe să fie scump" },
                { value: average(responses.map((r) => r.tooExpensive)), label: "prea scump" },
              ]}
            />
          </div>
          <p className="mt-4 text-xs text-ink-soft">
            Prețul potrivit stă de obicei între „afacere bună” și „începe să fie scump”.
          </p>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-ink-soft">
                  <th className="py-2 pr-4 font-medium">Țară</th>
                  <th className="py-2 pr-4 font-medium">Prea ieftin</th>
                  <th className="py-2 pr-4 font-medium">Afacere bună</th>
                  <th className="py-2 pr-4 font-medium">Scump</th>
                  <th className="py-2 pr-4 font-medium">Prea scump</th>
                  <th className="py-2 font-medium">Ce a spus</th>
                </tr>
              </thead>
              <tbody>
                {responses.map((r, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className="py-3 pr-4 text-ink">{r.region}</td>
                    <td className="py-3 pr-4 tabular-nums text-ink">{price(r.tooCheap)}</td>
                    <td className="py-3 pr-4 tabular-nums text-ink">{price(r.bargain)}</td>
                    <td className="py-3 pr-4 tabular-nums text-ink">{price(r.expensive)}</td>
                    <td className="py-3 pr-4 tabular-nums text-ink">{price(r.tooExpensive)}</td>
                    <td className="py-3 text-ink-soft">
                      {r.feedback}
                      {r.email && <span className="block text-xs">{r.email}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
