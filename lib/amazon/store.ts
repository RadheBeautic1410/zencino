import { asc, desc, eq, inArray, sql } from "drizzle-orm";
import {
  amazonAdsReports,
  amazonExpenses,
  amazonImports,
  amazonOrdersReports,
  amazonProductCosts,
  amazonProducts,
  amazonTransactions,
  products,
  productVariants,
} from "@/db/schema";
import type { ParsedAdsReport } from "@/lib/amazon/ads";
import { buildFeeReport, type FeeReport } from "@/lib/amazon/fees";
import {
  groupByOrderMonth,
  type MonthTransactions,
  type ParsedOrdersReport,
} from "@/lib/amazon/orders";
import { indiaDate, type ParsedAmazonReport } from "@/lib/amazon/parse";
import {
  buildMonthReport,
  costOn,
  type MonthReport,
  type ReturnsMode,
  type UnitCost,
} from "@/lib/amazon/report";
import { db } from "@/lib/db";

const INSERT_BATCH = 500;

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Lists new SKUs, so their purchase price can be entered. */
async function addMissingProducts(
  tx: Transaction,
  titles: Map<string, string>
) {
  if (titles.size === 0) {
    return;
  }
  const matches = await tx
    .select({ id: productVariants.id, sku: productVariants.sku })
    .from(productVariants)
    .where(inArray(productVariants.sku, [...titles.keys()]));
  const variantBySku = new Map(matches.map((v) => [v.sku, v.id]));
  await tx
    .insert(amazonProducts)
    .values(
      [...titles].map(([sku, title]) => ({
        sku,
        title,
        variantId: variantBySku.get(sku) ?? null,
      }))
    )
    .onConflictDoNothing({ target: amazonProducts.sku });
}

/** Saves a month, replacing any earlier upload of the same month. */
export async function saveAmazonReport(
  report: ParsedAmazonReport,
  filename: string,
  actorId: string | null
) {
  return await db.transaction(async (tx) => {
    const details = {
      filename,
      importedBy: actorId,
      rowCount: report.rows.length,
      updatedAt: new Date(),
    };
    // The upsert locks the month's row, so two uploads can't interleave.
    const [saved] = await tx
      .insert(amazonImports)
      .values({ month: report.month, ...details })
      .onConflictDoUpdate({ target: amazonImports.month, set: details })
      .returning({ id: amazonImports.id });
    const removed = await tx
      .delete(amazonTransactions)
      .where(eq(amazonTransactions.importId, saved.id))
      .returning({ id: amazonTransactions.id });

    for (let i = 0; i < report.rows.length; i += INSERT_BATCH) {
      await tx
        .insert(amazonTransactions)
        .values(
          report.rows
            .slice(i, i + INSERT_BATCH)
            .map((row) => ({ ...row, importId: saved.id }))
        );
    }

    const titles = new Map<string, string>();
    for (const row of report.rows) {
      if (row.sku && /^(order|refund)$/i.test(row.type)) {
        titles.set(row.sku, row.description);
      }
    }
    await addMissingProducts(tx, titles);
    return { replaced: removed.length > 0, rows: report.rows.length };
  });
}

/** Saves a month's ad spend, replacing any earlier upload of the same month. */
export async function saveAdsReport(
  report: ParsedAdsReport,
  filename: string,
  actorId: string | null
) {
  const { month, ...details } = report;
  const set = {
    ...details,
    filename,
    importedBy: actorId,
    updatedAt: new Date(),
  };
  await db
    .insert(amazonAdsReports)
    .values({ month, ...set })
    .onConflictDoUpdate({ target: amazonAdsReports.month, set });
}

export function listAdsReports() {
  return db
    .select()
    .from(amazonAdsReports)
    .orderBy(desc(amazonAdsReports.month));
}
export type AdsReportRow = typeof amazonAdsReports.$inferSelect;

/** Saves a month's orders, replacing any earlier upload of the same month. */
export async function saveOrdersReport(
  report: ParsedOrdersReport,
  filename: string,
  actorId: string | null
) {
  const { month, ...details } = report;
  const set = {
    ...details,
    filename,
    importedBy: actorId,
    updatedAt: new Date(),
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(amazonOrdersReports)
      .values({ month, ...set })
      .onConflictDoUpdate({ target: amazonOrdersReports.month, set });
    await addMissingProducts(
      tx,
      new Map(report.lines.map((line) => [line.sku, line.title]))
    );
  });
}

export function listOrdersReports() {
  return db
    .select()
    .from(amazonOrdersReports)
    .orderBy(desc(amazonOrdersReports.month));
}
export type OrdersReportRow = typeof amazonOrdersReports.$inferSelect;

async function loadCosts() {
  const rows = await db
    .select({
      sku: amazonProducts.sku,
      effectiveFrom: amazonProductCosts.effectiveFrom,
      purchaseMinor: amazonProductCosts.purchaseMinor,
      packagingMinor: amazonProductCosts.packagingMinor,
    })
    .from(amazonProductCosts)
    .innerJoin(
      amazonProducts,
      eq(amazonProducts.id, amazonProductCosts.productId)
    );
  const bySku = new Map<string, UnitCost[]>();
  for (const { sku, ...cost } of rows) {
    bySku.set(sku, [...(bySku.get(sku) ?? []), cost]);
  }
  return bySku;
}

function loadTransactions() {
  return db
    .select({
      month: amazonImports.month,
      postedOn: amazonTransactions.postedOn,
      type: amazonTransactions.type,
      orderId: amazonTransactions.orderId,
      sku: amazonTransactions.sku,
      description: amazonTransactions.description,
      quantity: amazonTransactions.quantity,
      salesMinor: amazonTransactions.salesMinor,
      taxMinor: amazonTransactions.taxMinor,
      feesMinor: amazonTransactions.feesMinor,
      sellingFeesMinor: amazonTransactions.sellingFeesMinor,
      otherMinor: amazonTransactions.otherMinor,
    })
    .from(amazonTransactions)
    .innerJoin(
      amazonImports,
      eq(amazonImports.id, amazonTransactions.importId)
    );
}

export async function getAmazonMonths(returnsMode: ReturnsMode): Promise<
  {
    ads: AdsReportRow | null;
    elsewhere: MonthTransactions["elsewhere"];
    fees: FeeReport | null;
    hasOrders: boolean;
    month: string;
    report: MonthReport;
    waiting: Pick<MonthTransactions["waiting"], "orders" | "priceMinor">;
  }[]
> {
  const [transactions, costs, adsReports, orders, expenses] = await Promise.all(
    [
      loadTransactions(),
      loadCosts(),
      listAdsReports(),
      listOrdersReports(),
      db
        .select({
          month: amazonExpenses.month,
          total: sql<number>`sum(${amazonExpenses.amountMinor})::int`,
        })
        .from(amazonExpenses)
        .groupBy(amazonExpenses.month),
    ]
  );
  const ordersByMonth = new Map(orders.map((o) => [o.month, o.lines]));
  const adsByMonth = new Map(adsReports.map((a) => [a.month, a]));
  const expenseByMonth = new Map(expenses.map((e) => [e.month, e.total]));
  return [...groupByOrderMonth(transactions, ordersByMonth)]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, { elsewhere, rows, waiting }]) => ({
      month,
      elsewhere,
      hasOrders: ordersByMonth.has(month),
      waiting,
      ads: adsByMonth.get(month) ?? null,
      fees: buildFeeReport(rows),
      report: buildMonthReport(
        [...rows, ...waiting.rows],
        costs,
        expenseByMonth.get(month) ?? 0,
        returnsMode,
        adsByMonth.get(month)?.spend
      ),
    }));
}

export async function listAmazonProducts() {
  const [rows, costs, transactions] = await Promise.all([
    db
      .select({
        id: amazonProducts.id,
        sku: amazonProducts.sku,
        title: amazonProducts.title,
        asin: amazonProducts.asin,
        variantId: amazonProducts.variantId,
        sellingPriceMinor: amazonProducts.sellingPriceMinor,
        active: amazonProducts.active,
      })
      .from(amazonProducts)
      .orderBy(asc(amazonProducts.sku)),
    loadCosts(),
    loadTransactions(),
  ]);
  const totals = new Map(
    buildMonthReport(transactions, costs, 0, "lost").skus.map((s) => [s.sku, s])
  );
  const today = indiaDate(new Date());
  return rows
    .map((row) => {
      const history = totals.get(row.sku);
      const units = history?.units ?? 0;
      const profit = history?.profitMinor ?? null;
      return {
        ...row,
        cost: costOn(costs.get(row.sku) ?? [], today),
        units,
        profitPerUnitMinor:
          profit === null || units === 0 ? null : Math.round(profit / units),
      };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || b.units - a.units);
}
export type AmazonProductRow = Awaited<
  ReturnType<typeof listAmazonProducts>
>[number];

export function listVariantOptions() {
  return db
    .select({
      id: productVariants.id,
      sku: productVariants.sku,
      name: products.name,
    })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .orderBy(asc(products.name));
}

export interface SaveAmazonProductInput {
  active: boolean;
  asin: string | null;
  cost: UnitCost | null;
  id: string | null;
  sellingPriceMinor: number | null;
  sku: string;
  title: string;
  variantId: string | null;
}

export async function saveAmazonProduct(input: SaveAmazonProductInput) {
  const { cost, id, sku, ...fields } = input;
  return await db.transaction(async (tx) => {
    const [saved] = id
      ? await tx
          .update(amazonProducts)
          .set({ ...fields, updatedAt: new Date() }) // the SKU is fixed
          .where(eq(amazonProducts.id, id))
          .returning({ id: amazonProducts.id })
      : await tx
          .insert(amazonProducts)
          .values({ sku, ...fields })
          .onConflictDoNothing({ target: amazonProducts.sku })
          .returning({ id: amazonProducts.id });
    if (!saved) {
      return null;
    }
    if (cost) {
      await tx
        .insert(amazonProductCosts)
        .values({ productId: saved.id, ...cost })
        .onConflictDoUpdate({
          target: [
            amazonProductCosts.productId,
            amazonProductCosts.effectiveFrom,
          ],
          set: {
            purchaseMinor: cost.purchaseMinor,
            packagingMinor: cost.packagingMinor,
            updatedAt: new Date(),
          },
        });
    }
    return saved.id;
  });
}

export function listAmazonImports() {
  return db.select().from(amazonImports).orderBy(desc(amazonImports.month));
}
export type AmazonImportRow = typeof amazonImports.$inferSelect;

export function listAmazonExpenses() {
  return db
    .select()
    .from(amazonExpenses)
    .orderBy(desc(amazonExpenses.month), desc(amazonExpenses.createdAt));
}
export type AmazonExpenseRow = typeof amazonExpenses.$inferSelect;

export async function addAmazonExpense(
  values: Pick<
    typeof amazonExpenses.$inferInsert,
    "amountMinor" | "category" | "description" | "month"
  >
) {
  const [saved] = await db
    .insert(amazonExpenses)
    .values(values)
    .returning({ id: amazonExpenses.id });
  return saved.id;
}

export async function removeAmazonExpense(id: string) {
  const [removed] = await db
    .delete(amazonExpenses)
    .where(eq(amazonExpenses.id, id))
    .returning();
  return removed;
}
