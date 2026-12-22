import { createId } from "@paralleldrive/cuid2";
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { productVariants } from "@/db/schema/catalog";
import type { OrderLine } from "@/lib/amazon/orders";

const dates = () => ({
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Products as Amazon knows them. Amazon SKUs differ from website SKUs, so the
// link to a website variant is optional.
export const amazonProducts = pgTable(
  "amazon_products",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    sku: text("sku").notNull().unique(),
    title: text("title").notNull().default(""),
    asin: text("asin"),
    variantId: text("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
    sellingPriceMinor: integer("selling_price_minor"),
    active: boolean("active").notNull().default(true),
    ...dates(),
  },
  (t) => [
    index("amazon_products_variant_idx").on(t.variantId),
    check("amazon_product_price", sql`${t.sellingPriceMinor} >= 0`),
  ]
);

// Per-unit cost with a start date, so a new price never rewrites old months.
export const amazonProductCosts = pgTable(
  "amazon_product_costs",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    productId: text("product_id").notNull().references(() => amazonProducts.id, { onDelete: "cascade" }),
    effectiveFrom: date("effective_from", { mode: "string" }).notNull(),
    purchaseMinor: integer("purchase_minor").notNull(),
    packagingMinor: integer("packaging_minor").notNull().default(0),
    ...dates(),
  },
  (t) => [
    uniqueIndex("amazon_product_costs_date_unq").on(t.productId, t.effectiveFrom),
    check("amazon_cost_nonnegative", sql`${t.purchaseMinor} >= 0 AND ${t.packagingMinor} >= 0`),
  ]
);

// One import per month: uploading a month again replaces it.
export const amazonImports = pgTable("amazon_imports", {
  id: text("id").primaryKey().$defaultFn(createId),
  month: text("month").notNull().unique(), // YYYY-MM, India time
  filename: text("filename").notNull(),
  rowCount: integer("row_count").notNull(),
  importedBy: text("imported_by"),
  ...dates(),
});

// Ad spend by SKU from Amazon Ads, one report per month. Spend is before GST.
export const amazonAdsReports = pgTable("amazon_ads_reports", {
  id: text("id").primaryKey().$defaultFn(createId),
  month: text("month").notNull().unique(), // YYYY-MM
  filename: text("filename").notNull(),
  firstDay: date("first_day", { mode: "string" }).notNull(),
  lastDay: date("last_day", { mode: "string" }).notNull(),
  spend: jsonb("spend").$type<{ sku: string; spendMinor: number }[]>().notNull(),
  importedBy: text("imported_by"),
  ...dates(),
});

// Orders by the day they were placed, one report per month.
export const amazonOrdersReports = pgTable("amazon_orders_reports", {
  id: text("id").primaryKey().$defaultFn(createId),
  month: text("month").notNull().unique(), // YYYY-MM, India time
  filename: text("filename").notNull(),
  firstDay: date("first_day", { mode: "string" }).notNull(),
  lastDay: date("last_day", { mode: "string" }).notNull(),
  lines: jsonb("lines").$type<OrderLine[]>().notNull(),
  importedBy: text("imported_by"),
  ...dates(),
});

// Buyer city, state and postcode are in Amazon's file and are never stored.
export const amazonTransactions = pgTable(
  "amazon_transactions",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    importId: text("import_id").notNull().references(() => amazonImports.id, { onDelete: "cascade" }),
    postedAt: timestamp("posted_at", { withTimezone: true }).notNull(),
    postedOn: date("posted_on", { mode: "string" }).notNull(), // India date
    type: text("type").notNull(),
    orderId: text("order_id").notNull().default(""),
    sku: text("sku").notNull().default(""),
    description: text("description").notNull().default(""),
    quantity: integer("quantity").notNull().default(0),
    salesMinor: integer("sales_minor").notNull().default(0), // before GST, after promotions
    taxMinor: integer("tax_minor").notNull().default(0), // GST collected from buyers
    withheldMinor: integer("withheld_minor").notNull().default(0), // TCS and TDS
    feesMinor: integer("fees_minor").notNull().default(0),
    sellingFeesMinor: integer("selling_fees_minor"), // part of fees_minor; null if imported before this column
    otherMinor: integer("other_minor").notNull().default(0),
    totalMinor: integer("total_minor").notNull().default(0),
    ...dates(),
  },
  (t) => [index("amazon_transactions_import_idx").on(t.importId), index("amazon_transactions_sku_idx").on(t.sku)]
);

// Costs that are not in Amazon's report.
export const amazonExpenses = pgTable(
  "amazon_expenses",
  {
    id: text("id").primaryKey().$defaultFn(createId),
    month: text("month").notNull(),
    category: text("category", { enum: ["ads", "packaging", "photography", "shipping", "other"] }).notNull(),
    description: text("description").notNull().default(""),
    amountMinor: integer("amount_minor").notNull(),
    ...dates(),
  },
  (t) => [index("amazon_expenses_month_idx").on(t.month), check("amazon_expense_positive", sql`${t.amountMinor} > 0`)]
);
