import type { AdSpend } from "@/lib/amazon/ads";
import { isShippingRow, productsByOrder, shareBySku } from "@/lib/amazon/fees";
import type { AmazonTransactionRow } from "@/lib/amazon/parse";

export type ReportTransaction = Pick<
  AmazonTransactionRow,
  | "description"
  | "feesMinor"
  | "orderId"
  | "otherMinor"
  | "postedOn"
  | "quantity"
  | "salesMinor"
  | "sku"
  | "taxMinor"
  | "type"
>;

export interface UnitCost {
  effectiveFrom: string;
  packagingMinor: number;
  purchaseMinor: number;
}

/** Whether returned items can be sold again or their cost is lost. */
export type ReturnsMode = "lost" | "restocked";

export interface SkuReport {
  /** The month's billed ads, shared by real ad spend or else by sales. */
  adsMinor: number;
  costMinor: number | null;
  feesMinor: number;
  /** Profit before ads. */
  profitMinor: number | null;
  refundsMinor: number;
  returnedUnits: number;
  salesMinor: number;
  sku: string;
  /** GST buyers paid on these sales. */
  taxMinor: number;
  units: number;
}

export interface MonthReport {
  adsMinor: number;
  amazonFeesMinor: number;
  costMinor: number;
  expensesMinor: number;
  missingCostSkus: string[];
  orders: number;
  otherAmazonMinor: number;
  profitMinor: number;
  refundsMinor: number;
  returns: number;
  salesMinor: number;
  shippingMinor: number;
  skus: SkuReport[];
  taxMinor: number;
  units: number;
}

/** The cost in force on a day. Days before the first entry use that entry. */
export function costOn(costs: UnitCost[], day: string): UnitCost | null {
  const sorted = [...costs].sort((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom)
  );
  return (
    sorted.filter((cost) => cost.effectiveFrom <= day).at(-1) ??
    sorted[0] ??
    null
  );
}

/**
 * Profit leaves out GST collected from buyers and TCS/TDS: neither is income
 * or a cost, they are settled through tax returns. Bank transfers are skipped.
 * Fees stay as Amazon charges them, including GST on fees.
 */
export function buildMonthReport(
  transactions: ReportTransaction[],
  costsBySku: Map<string, UnitCost[]>,
  expensesMinor: number,
  returnsMode: ReturnsMode,
  adSpend: AdSpend[] = []
): MonthReport {
  const orderIds = new Set<string>();
  const returnIds = new Set<string>();
  const missing = new Set<string>();
  const skus = new Map<string, SkuReport>();
  const orderSkus = productsByOrder(transactions);
  const totals = {
    adsMinor: 0,
    amazonFeesMinor: 0,
    costMinor: 0,
    otherAmazonMinor: 0,
    refundsMinor: 0,
    salesMinor: 0,
    shippingMinor: 0,
    taxMinor: 0,
    units: 0,
  };

  const skuRow = (sku: string) => {
    let row = skus.get(sku);
    if (!row) {
      row = {
        sku,
        units: 0,
        returnedUnits: 0,
        salesMinor: 0,
        taxMinor: 0,
        refundsMinor: 0,
        feesMinor: 0,
        costMinor: 0,
        profitMinor: 0,
        adsMinor: 0,
      };
      skus.set(sku, row);
    }
    return row;
  };

  for (const tx of transactions) {
    const type = tx.type.toLowerCase();
    if (type === "transfer") {
      continue;
    }
    const charges = tx.feesMinor + tx.otherMinor;

    if (type === "order" || type === "refund") {
      const isOrder = type === "order";
      const row = skuRow(tx.sku);
      const cost = costOn(costsBySku.get(tx.sku) ?? [], tx.postedOn);
      if (!cost) {
        missing.add(tx.sku);
      }
      totals.amazonFeesMinor += charges;
      row.feesMinor += charges;
      let costMinor = 0;
      if (isOrder) {
        orderIds.add(tx.orderId);
        totals.units += tx.quantity;
        totals.salesMinor += tx.salesMinor;
        totals.taxMinor += tx.taxMinor;
        row.units += tx.quantity;
        row.salesMinor += tx.salesMinor;
        row.taxMinor += tx.taxMinor;
        costMinor = cost
          ? tx.quantity * (cost.purchaseMinor + cost.packagingMinor)
          : 0;
      } else {
        returnIds.add(tx.orderId);
        totals.refundsMinor += tx.salesMinor;
        row.returnedUnits += tx.quantity;
        row.refundsMinor += tx.salesMinor;
        // Packaging is used up either way.
        costMinor =
          cost && returnsMode === "restocked"
            ? -tx.quantity * cost.purchaseMinor
            : 0;
      }
      totals.costMinor += costMinor;
      row.costMinor = (row.costMinor ?? 0) + costMinor;
      continue;
    }

    const net = tx.salesMinor + charges;
    if (/advertising/i.test(tx.description)) {
      totals.adsMinor += net;
      continue;
    }
    if (isShippingRow(tx)) {
      totals.shippingMinor += net;
    } else if (type === "amazon fees" || type === "service fee") {
      totals.amazonFeesMinor += net;
    } else {
      totals.otherAmazonMinor += net;
    }
    for (const [sku, share] of shareBySku(tx, orderSkus, net)) {
      skuRow(sku).feesMinor += share;
    }
  }

  if (totals.adsMinor !== 0) {
    for (const { sku } of adSpend) {
      skuRow(sku); // advertised products can have no sales
    }
  }

  const skuReports = [...skus.values()]
    .map((row) => {
      const known = !missing.has(row.sku);
      return {
        ...row,
        costMinor: known ? row.costMinor : null,
        profitMinor: known
          ? row.salesMinor +
            row.refundsMinor +
            row.feesMinor -
            (row.costMinor ?? 0)
          : null,
      };
    })
    .sort((a, b) => b.salesMinor - a.salesMinor);

  // Amazon bills ads as one sum. Sharing that sum, rather than using the spend
  // itself, keeps the products in step with the month's profit.
  const spendBySku = new Map(adSpend.map((s) => [s.sku, s.spendMinor]));
  const totalSpend = adSpend.reduce((sum, s) => sum + s.spendMinor, 0);
  const weight = (row: SkuReport) =>
    totalSpend > 0 ? (spendBySku.get(row.sku) ?? 0) : row.salesMinor;
  const totalWeight = totalSpend > 0 ? totalSpend : totals.salesMinor;
  if (totalWeight > 0 && skuReports.length > 0) {
    let left = totals.adsMinor;
    let largest = skuReports[0];
    for (const row of skuReports) {
      row.adsMinor = Math.round((totals.adsMinor * weight(row)) / totalWeight);
      left -= row.adsMinor;
      if (weight(row) > weight(largest)) {
        largest = row;
      }
    }
    largest.adsMinor += left; // rounding
  }

  return {
    ...totals,
    expensesMinor,
    orders: orderIds.size,
    returns: returnIds.size,
    missingCostSkus: [...missing].sort(),
    skus: skuReports,
    profitMinor:
      totals.salesMinor +
      totals.refundsMinor +
      totals.amazonFeesMinor +
      totals.shippingMinor +
      totals.adsMinor +
      totals.otherAmazonMinor -
      totals.costMinor -
      expensesMinor,
  };
}
