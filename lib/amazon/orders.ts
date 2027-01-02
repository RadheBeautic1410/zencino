import { isShippingRow } from "@/lib/amazon/fees";
import {
  type AmazonTransactionRow,
  indiaDate,
  toMinor,
} from "@/lib/amazon/parse";

// Amazon's "All Orders" report lists orders by the day they were placed, as the
// Seller app and Business Reports do. Payment reports list them by the day
// Amazon posted the payment.

export interface OrderLine {
  orderId: string;
  placedOn: string;
  quantity: number;
  /** Before GST, after promotions. */
  salesMinor: number;
  sku: string;
  taxMinor: number;
  title: string;
}

export interface ParsedOrdersReport {
  firstDay: string;
  lastDay: string;
  lines: OrderLine[];
  month: string;
}

const PRICES = ["item-price", "shipping-price", "gift-wrap-price"];
const DISCOUNTS = ["item-promotion-discount", "ship-promotion-discount"];
const TAXES = ["item-tax", "shipping-tax", "gift-wrap-tax"];
const REQUIRED = [
  "amazon-order-id",
  "order-item-id",
  "purchase-date",
  "product-name",
  "sku",
  "quantity",
  "currency",
  ...PRICES,
  ...DISCOUNTS,
  ...TAXES,
];

/**
 * Reads one month from one or more files, because Amazon allows 30 days per
 * file. Items in two files count once. Cancelled items have no quantity and are
 * skipped. Buyer locations are dropped.
 */
export function parseOrdersReport(files: string[]): ParsedOrdersReport {
  const items = new Map<string, OrderLine>();
  for (const file of files) {
    const [header, ...rows] = file
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .map((line) => line.split("\t"));
    const columns = new Map(header.map((name, i) => [name.trim(), i]));
    if (REQUIRED.some((name) => !columns.has(name))) {
      throw new Error(
        "This is not the All Orders report. Download it from Orders > Order reports > All orders."
      );
    }
    for (const [i, cells] of rows.entries()) {
      const get = (name: string) =>
        (cells[columns.get(name) as number] ?? "").trim();
      const sum = (names: string[]) =>
        names.reduce((total, name) => total + toMinor(get(name)), 0);
      const quantity = Number(get("quantity") || 0);
      if (quantity === 0) {
        continue;
      }
      try {
        const placedAt = new Date(get("purchase-date"));
        if (Number.isNaN(placedAt.getTime())) {
          throw new Error("the purchase date is unreadable");
        }
        if (!(Number.isInteger(quantity) && quantity > 0)) {
          throw new Error("the quantity is unreadable");
        }
        if (get("currency") && get("currency") !== "INR") {
          throw new Error("the currency is not INR");
        }
        const taxMinor = sum(TAXES); // included in the prices
        items.set(get("order-item-id"), {
          orderId: get("amazon-order-id"),
          placedOn: indiaDate(placedAt),
          quantity,
          salesMinor: sum(PRICES) - sum(DISCOUNTS) - taxMinor,
          sku: get("sku"),
          taxMinor,
          title: get("product-name").slice(0, 500),
        });
      } catch (error) {
        const reason = error instanceof Error ? error.message : "unreadable";
        throw new Error(`Line ${i + 2}: ${reason}`);
      }
    }
  }
  const lines = [...items.values()];
  if (lines.length === 0) {
    throw new Error("The orders report has no orders.");
  }
  const days = lines.map((line) => line.placedOn).sort();
  const firstDay = days[0];
  const lastDay = days.at(-1) as string;
  const month = firstDay.slice(0, 7);
  if (lastDay.slice(0, 7) !== month) {
    throw new Error(
      `The orders report covers ${firstDay} to ${lastDay}. Choose one calendar month.`
    );
  }
  return { firstDay, lastDay, lines, month };
}

type PostedTransaction = Omit<
  AmazonTransactionRow,
  "postedAt" | "sellingFeesMinor" | "totalMinor" | "withheldMinor"
> & { month: string; sellingFeesMinor: number | null };

export interface MonthTransactions {
  /** Orders posted this month that were placed in another month. */
  elsewhere: { orders: number; priceMinor: number };
  rows: PostedTransaction[];
  /** Orders placed this month that no uploaded payment report has yet. */
  waiting: { orders: number; priceMinor: number; rows: PostedTransaction[] };
}

const lineKey = (line: { orderId: string; sku: string }) =>
  `${line.orderId}|${line.sku}`;

function countOrders(
  lines: Pick<OrderLine, "orderId" | "salesMinor" | "taxMinor">[]
) {
  return {
    orders: new Set(lines.map((line) => line.orderId)).size,
    priceMinor: lines.reduce((sum, l) => sum + l.salesMinor + l.taxMinor, 0),
  };
}

/**
 * Moves orders and their delivery charges to the month the order was placed.
 * Refunds, ads and everything else stay in the month Amazon posted them, and so
 * do orders of months without an orders report.
 */
export function groupByOrderMonth(
  transactions: PostedTransaction[],
  ordersByMonth: Map<string, OrderLine[]>
): Map<string, MonthTransactions> {
  const isOrder = (tx: PostedTransaction) => tx.type.toLowerCase() === "order";
  const orders = transactions.filter(isOrder);

  // The month each order counts in; null when its own month is not uploaded.
  const home = new Map<string, string | null>();
  for (const tx of orders) {
    home.set(tx.orderId, ordersByMonth.has(tx.month) ? null : tx.month);
  }
  for (const [month, lines] of ordersByMonth) {
    for (const line of lines) {
      home.set(line.orderId, month);
    }
  }

  const months = new Map<string, MonthTransactions>();
  for (const { month } of transactions) {
    if (!months.has(month)) {
      const lines = orders.filter(
        (tx) => tx.month === month && home.get(tx.orderId) !== month
      );
      months.set(month, {
        elsewhere: countOrders(lines),
        rows: [],
        waiting: { orders: 0, priceMinor: 0, rows: [] },
      });
    }
  }
  for (const tx of transactions) {
    const follows = isOrder(tx) || (tx.orderId !== "" && isShippingRow(tx));
    const known = follows ? home.get(tx.orderId) : undefined;
    const month = known === undefined ? tx.month : known;
    if (month) {
      months.get(month)?.rows.push(tx);
    }
  }

  const paid = new Set(orders.map(lineKey));
  for (const [month, lines] of ordersByMonth) {
    const group = months.get(month);
    if (!group) {
      continue; // without a payment report there are no fees to show
    }
    const unpaid = lines.filter((line) => !paid.has(lineKey(line)));
    group.waiting = {
      // A free replacement never gets a payment.
      ...countOrders(unpaid.filter((line) => line.salesMinor > 0)),
      rows: unpaid.map((line) => ({
        description: line.title,
        feesMinor: 0,
        month,
        orderId: line.orderId,
        otherMinor: 0,
        postedOn: line.placedOn,
        quantity: line.quantity,
        salesMinor: line.salesMinor,
        sellingFeesMinor: 0,
        sku: line.sku,
        taxMinor: line.taxMinor,
        type: "Order",
      })),
    };
  }
  return months;
}
