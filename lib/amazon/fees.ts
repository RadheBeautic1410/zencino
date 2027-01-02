import type { AmazonTransactionRow } from "@/lib/amazon/parse";

type OrderRow = Pick<AmazonTransactionRow, "orderId" | "sku">;

export type FeeTransaction = Pick<
  AmazonTransactionRow,
  | "description"
  | "feesMinor"
  | "orderId"
  | "otherMinor"
  | "quantity"
  | "salesMinor"
  | "sku"
  | "taxMinor"
  | "type"
> & {
  /** Null on rows imported before the fee split was stored. */
  sellingFeesMinor: number | null;
};

/** Charges are positive, so a reversal lowers them. GST on fees is included. */
export interface FeeSplit {
  closingMinor: number;
  referralMinor: number;
  returnFeeMinor: number;
  shippingMinor: number;
  totalMinor: number;
}

export interface SkuFees extends FeeSplit {
  salesMinor: number;
  sku: string;
  title: string;
  units: number;
}

export interface UsualOrderFees extends Omit<FeeSplit, "returnFeeMinor"> {
  orders: number;
  /** What the buyer paid, including GST. */
  priceMinor: number;
  sku: string;
  title: string;
}

export interface FeeReport {
  skus: SkuFees[];
  total: Omit<SkuFees, "sku" | "title">;
  usual: UsualOrderFees[];
}

/** Amazon posts delivery under two row types. */
export function isShippingRow(
  tx: Pick<AmazonTransactionRow, "description" | "type">
): boolean {
  return (
    tx.type.toLowerCase() === "shipping services" ||
    /easy ship/i.test(tx.description)
  );
}

/** Products in each order. Shipping rows name only the order. */
export function productsByOrder(rows: OrderRow[]): Map<string, string[]> {
  const orders = new Map<string, string[]>();
  for (const { orderId, sku } of rows) {
    const known = orders.get(orderId) ?? [];
    if (orderId && sku && !known.includes(sku)) {
      orders.set(orderId, [...known, sku]);
    }
  }
  return orders;
}

/** Shares an amount equally over an order's products, to the exact paisa. */
export function shareBySku(
  tx: OrderRow,
  orders: Map<string, string[]>,
  amountMinor: number
): [sku: string, amountMinor: number][] {
  const skus = tx.sku ? [tx.sku] : (orders.get(tx.orderId) ?? []);
  const share = Math.trunc(amountMinor / skus.length);
  return skus.map((sku, i) => [
    sku,
    i === 0 ? amountMinor - share * (skus.length - 1) : share,
  ]);
}

const emptySplit = (): FeeSplit => ({
  closingMinor: 0,
  referralMinor: 0,
  returnFeeMinor: 0,
  shippingMinor: 0,
  totalMinor: 0,
});

/** The commonest price and fees among orders for a single unit. */
function usualOrders(
  transactions: FeeTransaction[],
  orders: Map<string, string[]>
): UsualOrderFees[] {
  const shipping = new Map<string, number>();
  const orderRows = new Map<string, number>();
  for (const tx of transactions) {
    // Reversals belong to failed deliveries, not to a usual order.
    const charge = -(tx.feesMinor + tx.otherMinor);
    if (isShippingRow(tx) && charge > 0) {
      shipping.set(tx.orderId, (shipping.get(tx.orderId) ?? 0) + charge);
    }
    if (tx.type.toLowerCase() === "order") {
      orderRows.set(tx.orderId, (orderRows.get(tx.orderId) ?? 0) + 1);
    }
  }

  const bySku = new Map<string, Map<string, UsualOrderFees>>();
  for (const tx of transactions) {
    const shippingMinor = shipping.get(tx.orderId);
    if (
      tx.type.toLowerCase() !== "order" ||
      tx.quantity !== 1 ||
      tx.salesMinor <= 0 || // free replacement
      shippingMinor === undefined ||
      orderRows.get(tx.orderId) !== 1 ||
      orders.get(tx.orderId)?.length !== 1
    ) {
      continue;
    }
    const referralMinor = -(tx.sellingFeesMinor ?? 0);
    const closingMinor = -(tx.feesMinor + tx.otherMinor) - referralMinor;
    const priceMinor = tx.salesMinor + tx.taxMinor;
    const key = [priceMinor, referralMinor, closingMinor, shippingMinor].join();
    const groups = bySku.get(tx.sku) ?? new Map<string, UsualOrderFees>();
    bySku.set(tx.sku, groups);
    const group = groups.get(key);
    if (group) {
      group.orders += 1;
    } else {
      groups.set(key, {
        closingMinor,
        orders: 1,
        priceMinor,
        referralMinor,
        shippingMinor,
        sku: tx.sku,
        title: tx.description,
        totalMinor: referralMinor + closingMinor + shippingMinor,
      });
    }
  }
  return [...bySku.values()]
    .map((groups) =>
      [...groups.values()].reduce((a, b) => (b.orders > a.orders ? b : a))
    )
    .sort((a, b) => b.totalMinor - a.totalMinor);
}

/**
 * Amazon's fees by product. Ads, subscriptions, reimbursements and adjustments
 * are left out. Returns null when the month was imported without the split.
 */
export function buildFeeReport(
  transactions: FeeTransaction[]
): FeeReport | null {
  const orders = productsByOrder(transactions);
  const bySku = new Map<string, SkuFees>();
  const skuRow = (sku: string) => {
    let row = bySku.get(sku);
    if (!row) {
      row = { ...emptySplit(), salesMinor: 0, sku, title: "", units: 0 };
      bySku.set(sku, row);
    }
    return row;
  };

  for (const tx of transactions) {
    const type = tx.type.toLowerCase();
    const charge = -(tx.feesMinor + tx.otherMinor);
    if (type === "order" || type === "refund") {
      if (tx.sellingFeesMinor === null) {
        return null;
      }
      const row = skuRow(tx.sku);
      const selling = -tx.sellingFeesMinor;
      row.title ||= tx.description;
      row.closingMinor += charge - selling;
      row.totalMinor += charge;
      if (type === "order") {
        row.units += tx.quantity;
        row.salesMinor += tx.salesMinor;
        row.referralMinor += selling;
      } else if (selling > 0) {
        row.returnFeeMinor += selling;
      } else {
        // Money back on a return is the referral fee, net of any return fee.
        row.referralMinor += selling;
      }
    } else if (isShippingRow(tx)) {
      for (const [sku, share] of shareBySku(tx, orders, charge)) {
        const row = skuRow(sku);
        row.shippingMinor += share;
        row.totalMinor += share;
      }
    }
  }

  const skus = [...bySku.values()].sort((a, b) => b.totalMinor - a.totalMinor);
  const total = { ...emptySplit(), salesMinor: 0, units: 0 };
  for (const row of skus) {
    for (const key of Object.keys(total) as (keyof typeof total)[]) {
      total[key] += row[key];
    }
  }
  return { skus, total, usual: usualOrders(transactions, orders) };
}
