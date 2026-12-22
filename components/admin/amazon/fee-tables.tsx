import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { FeeReport, SkuFees } from "@/lib/amazon/fees";
import { rupees } from "@/lib/amazon/format";

const FEE_COLUMNS = [
  "Product",
  "Units",
  "Sales before GST",
  "Total fees",
  "% of sales",
  "Referral",
  "Closing",
  "Shipping",
  "Return fee",
];
const USUAL_COLUMNS = [
  "Product",
  "Price",
  "Referral",
  "Closing",
  "Shipping",
  "Total fees",
  "Orders like this",
];

export function HeaderRow({ columns }: { columns: string[] }) {
  return (
    <TableHeader>
      <TableRow>
        {columns.map((column, i) => (
          <TableHead className={i === 0 ? "" : "text-right"} key={column}>
            {column}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
  );
}

function ProductCell({ sku, title }: { sku: string; title: string }) {
  return (
    <TableCell>
      <span className="block max-w-64 truncate font-semibold" title={title}>
        {title || "(no name)"}
      </span>
      <span className="font-mono text-muted-foreground text-xs">
        {sku || "(no SKU)"}
      </span>
    </TableCell>
  );
}

function ValueCells({
  columns,
  values,
}: {
  columns: string[];
  values: (number | string)[];
}) {
  return values.map((value, i) => (
    <TableCell
      className={`text-right tabular-nums ${
        columns[i + 1] === "Total fees" ? "font-bold" : ""
      }`}
      key={columns[i + 1]}
    >
      {value}
    </TableCell>
  ));
}

const feeValues = (row: Omit<SkuFees, "sku" | "title">) => [
  row.units,
  rupees(row.salesMinor),
  rupees(row.totalMinor),
  row.salesMinor > 0
    ? `${((row.totalMinor / row.salesMinor) * 100).toFixed(1)}%`
    : "-",
  rupees(row.referralMinor),
  rupees(row.closingMinor),
  rupees(row.shippingMinor),
  rupees(row.returnFeeMinor),
];

export function FeeTables({ fees, month }: { fees: FeeReport; month: string }) {
  return (
    <>
      <section className="space-y-3">
        <div>
          <h2 className="font-bold text-lg">Amazon fees in {month}</h2>
          <p className="mt-1 text-muted-foreground text-xs">
            Includes GST on fees, after reversals. Ads, reimbursements and
            adjustments are not included. Shipping on an order with several
            products is split equally. Sales are before returns. Orders waiting
            for Amazon&apos;s payment are not included.
          </p>
        </div>
        <Card className="p-0">
          <Table>
            <HeaderRow columns={FEE_COLUMNS} />
            <TableBody>
              {fees.skus.map((row) => (
                <TableRow key={row.sku}>
                  <ProductCell sku={row.sku} title={row.title} />
                  <ValueCells columns={FEE_COLUMNS} values={feeValues(row)} />
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                <ValueCells
                  columns={FEE_COLUMNS}
                  values={feeValues(fees.total)}
                />
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      </section>

      {fees.usual.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="font-bold text-lg">Usual fees on one unit</h2>
            <p className="mt-1 text-muted-foreground text-xs">
              The most common price and fees among orders for a single unit in{" "}
              {month}. Price includes GST.
            </p>
          </div>
          <Card className="p-0">
            <Table>
              <HeaderRow columns={USUAL_COLUMNS} />
              <TableBody>
                {fees.usual.map((row) => (
                  <TableRow key={row.sku}>
                    <ProductCell sku={row.sku} title={row.title} />
                    <ValueCells
                      columns={USUAL_COLUMNS}
                      values={[
                        rupees(row.priceMinor),
                        rupees(row.referralMinor),
                        rupees(row.closingMinor),
                        rupees(row.shippingMinor),
                        rupees(row.totalMinor),
                        row.orders,
                      ]}
                    />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}
    </>
  );
}
