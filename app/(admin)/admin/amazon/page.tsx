import { WarningCircle } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { FeeTables, HeaderRow } from "@/components/admin/amazon/fee-tables";
import { OrbitPageHeader } from "@/components/admin/orbit-page-header";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableRow,
} from "@/components/ui/table";
import { monthLabel, rupees } from "@/lib/amazon/format";
import type { ReturnsMode, SkuReport } from "@/lib/amazon/report";
import { getAmazonMonths } from "@/lib/amazon/store";
import { requireAdmin } from "@/lib/authz";

export const metadata = { title: "Amazon Monthly Report - Zencino Admin" };
export const dynamic = "force-dynamic";

const MONTH_COLUMNS = [
  "Month",
  "Profit",
  "Orders",
  "Returns",
  "Sales with GST",
  "GST",
  "Refunds",
  "Amazon fees",
  "Shipping",
  "Ads",
  "Other Amazon",
  "Product cost",
  "Other expenses",
];
const SKU_COLUMNS = [
  "Product SKU",
  "Final profit",
  "Units",
  "Returned",
  "Sales with GST",
  "GST",
  "Refunds",
  "Total fees",
  "Product cost",
  "Profit before ads",
  "Ads",
];
const RETURN_MODES = [
  { value: "lost", label: "Cost is lost" },
  { value: "restocked", label: "Back in stock" },
] as const;

const href = (month: string, returns: ReturnsMode) =>
  `/admin/amazon?${new URLSearchParams({ month, returns })}`;

const skuValues = (
  s: Omit<SkuReport, "profitMinor" | "sku">,
  profitMinor: number | null
) => [
  profitMinor === null ? "-" : rupees(profitMinor + s.adsMinor),
  s.units,
  s.returnedUnits,
  rupees(s.salesMinor + s.taxMinor),
  rupees(-s.taxMinor),
  rupees(s.refundsMinor),
  rupees(s.feesMinor),
  s.costMinor === null ? "Missing" : rupees(-s.costMinor),
  profitMinor === null ? "-" : rupees(profitMinor),
  rupees(s.adsMinor),
];

/** Products without a purchase price count at no cost, as in the month row. */
function skuTotals(skus: SkuReport[]) {
  const sum = (pick: (s: SkuReport) => number) =>
    skus.reduce((total, s) => total + pick(s), 0);
  const total = {
    adsMinor: sum((s) => s.adsMinor),
    costMinor: sum((s) => s.costMinor ?? 0),
    feesMinor: sum((s) => s.feesMinor),
    refundsMinor: sum((s) => s.refundsMinor),
    returnedUnits: sum((s) => s.returnedUnits),
    salesMinor: sum((s) => s.salesMinor),
    taxMinor: sum((s) => s.taxMinor),
    units: sum((s) => s.units),
  };
  return skuValues(
    total,
    total.salesMinor + total.refundsMinor + total.feesMinor - total.costMinor
  );
}

function SkuCells({ values }: { values: (number | string)[] }) {
  return values.map((value, i) => (
    <TableCell
      className={`text-right tabular-nums ${i === 0 ? "font-bold" : ""} ${
        i === 0 && String(value).startsWith("-₹") ? "text-destructive" : ""
      }`}
      key={SKU_COLUMNS[i + 1]}
    >
      {value}
    </TableCell>
  ));
}

export default async function AmazonReportPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; returns?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const mode: ReturnsMode =
    params.returns === "restocked" ? "restocked" : "lost";
  const months = await getAmazonMonths(mode);
  const selected = months.find((m) => m.month === params.month) ?? months[0];

  return (
    <div className="space-y-8">
      <OrbitPageHeader
        description="Orders, returns, costs and profit by month. GST is taken off sales and TCS/TDS is left out, because they are settled in your tax returns."
        eyebrow="Amazon"
        title="Monthly Report"
      />

      {selected ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Returned items:</span>
            {RETURN_MODES.map(({ value, label }) => (
              <Link
                aria-current={mode === value ? "true" : undefined}
                className={`rounded-lg border px-3 py-1.5 font-semibold ${
                  mode === value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:bg-muted"
                }`}
                href={href(selected.month, value)}
                key={value}
              >
                {label}
              </Link>
            ))}
          </div>

          <Card className="p-0">
            <Table>
              <HeaderRow columns={MONTH_COLUMNS} />
              <TableBody>
                {months.map(({ month, report: r }) => (
                  <TableRow
                    className={month === selected.month ? "bg-muted/40" : ""}
                    key={month}
                  >
                    <TableCell>
                      <Link
                        className="font-bold underline-offset-4 hover:underline"
                        href={href(month, mode)}
                      >
                        {monthLabel(month)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-right font-bold tabular-nums">
                      {rupees(r.profitMinor)}
                      {r.missingCostSkus.length > 0 && (
                        <span className="block font-semibold text-2xs text-destructive">
                          Too high: costs missing
                        </span>
                      )}
                    </TableCell>
                    {[
                      r.orders,
                      r.returns,
                      rupees(r.salesMinor + r.taxMinor),
                      rupees(-r.taxMinor),
                      rupees(r.refundsMinor),
                      rupees(r.amazonFeesMinor),
                      rupees(r.shippingMinor),
                      rupees(r.adsMinor),
                      rupees(r.otherAmazonMinor),
                      rupees(-r.costMinor),
                      rupees(-r.expensesMinor),
                    ].map((value, i) => (
                      <TableCell
                        className="text-right tabular-nums"
                        key={MONTH_COLUMNS[i + 2]}
                      >
                        {value}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {selected.report.missingCostSkus.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive text-sm">
              <WarningCircle className="mt-0.5 shrink-0" size={18} />
              <p>
                Profit for {monthLabel(selected.month)} is too high: products
                without a purchase price:{" "}
                {selected.report.missingCostSkus.length}.{" "}
                <Link
                  className="font-semibold underline"
                  href="/admin/amazon/products"
                >
                  Add purchase prices
                </Link>
              </p>
            </div>
          )}

          <div className="space-y-1 rounded-xl border border-border p-4 text-sm">
            {selected.hasOrders ? (
              <p>
                Sales count orders by the day they were placed, like the Amazon
                Seller app.
              </p>
            ) : (
              <p>
                Sales count orders by the day Amazon posted the payment, so they
                differ from the Amazon Seller app.{" "}
                <Link
                  className="font-semibold underline"
                  href="/admin/amazon/import"
                >
                  Upload the orders report
                </Link>{" "}
                to match it.
              </p>
            )}
            {selected.waiting.orders > 0 && (
              <p>
                Profit is not final: {selected.waiting.orders} orders (
                {rupees(selected.waiting.priceMinor)}) are waiting for their
                Amazon fees, which come with the next monthly report.
              </p>
            )}
            {selected.elsewhere.orders > 0 && (
              <p className="text-muted-foreground">
                Not counted here: {selected.elsewhere.orders} orders (
                {rupees(selected.elsewhere.priceMinor)}) placed in another month
                but paid in {monthLabel(selected.month)}.
              </p>
            )}
          </div>

          <section className="space-y-3">
            <h2 className="font-bold text-lg">
              Products in {monthLabel(selected.month)}
            </h2>
            <p className="text-muted-foreground text-xs">
              Final profit = sales with GST, less GST, refunds (before GST),
              total fees, product cost and ads.{" "}
              {selected.ads ? (
                <>
                  The ads Amazon billed are shared by each product&apos;s real
                  ad spend from {selected.ads.firstDay} to{" "}
                  {selected.ads.lastDay}.
                </>
              ) : (
                <>
                  Ads are estimated from each product&apos;s share of sales.{" "}
                  <Link className="underline" href="/admin/amazon/import">
                    Upload the ads report
                  </Link>{" "}
                  to use real ad spend.
                </>
              )}{" "}
              Total fees are after reimbursements. Other expenses and
              adjustments without a product are only in the month table.
            </p>
            <Card className="p-0">
              <Table>
                <HeaderRow columns={SKU_COLUMNS} />
                <TableBody>
                  {selected.report.skus.map((s) => (
                    <TableRow key={s.sku}>
                      <TableCell className="font-mono text-xs">
                        {s.sku || "(no SKU)"}
                      </TableCell>
                      <SkuCells values={skuValues(s, s.profitMinor)} />
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell>Total</TableCell>
                    <SkuCells values={skuTotals(selected.report.skus)} />
                  </TableRow>
                </TableFooter>
              </Table>
            </Card>
          </section>

          {selected.fees ? (
            <FeeTables
              fees={selected.fees}
              month={monthLabel(selected.month)}
            />
          ) : (
            <p className="rounded-xl border border-border p-4 text-sm">
              To see fees by type,{" "}
              <Link
                className="font-semibold underline"
                href="/admin/amazon/import"
              >
                upload the {monthLabel(selected.month)} report again
              </Link>
              . It replaces the earlier upload.
            </p>
          )}
        </>
      ) : (
        <Card className="space-y-2 p-12 text-center">
          <h2 className="font-bold">No Amazon reports yet</h2>
          <p className="text-muted-foreground text-sm">
            <Link className="underline" href="/admin/amazon/import">
              Upload a monthly transaction report
            </Link>{" "}
            to see orders, returns and profit.
          </p>
        </Card>
      )}
    </div>
  );
}
