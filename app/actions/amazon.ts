"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseAdsReport } from "@/lib/amazon/ads";
import { parseOrdersReport } from "@/lib/amazon/orders";
import { parseAmazonReport } from "@/lib/amazon/parse";
import {
  addAmazonExpense,
  removeAmazonExpense,
  saveAdsReport,
  saveAmazonProduct,
  saveAmazonReport,
  saveOrdersReport,
} from "@/lib/amazon/store";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/authz";

const MAX_REPORT_BYTES = 3 * 1024 * 1024;

export interface AmazonActionResult {
  error?: string;
  message?: string;
}

const text = (form: FormData, name: string) =>
  String(form.get(name) ?? "").trim();

const rupeeAmount = z
  .string()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter amounts in rupees, such as 149.50.")
  .transform((value) => Math.round(Number(value) * 100));
const optionalRupees = z
  .string()
  .regex(/^(\d{1,7}(\.\d{1,2})?)?$/, "Enter amounts in rupees, such as 149.50.")
  .transform((value) => (value ? Math.round(Number(value) * 100) : null));

function refresh() {
  revalidatePath("/admin/amazon", "layout");
}

function failure(error: unknown, message: string): AmazonActionResult {
  console.error(`[amazon] ${message}`, error);
  return { error: message };
}

export async function importAmazonReportAction(
  form: FormData
): Promise<AmazonActionResult> {
  const session = await requireAdmin();
  const file = form.get("report");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose the report CSV first." };
  }
  if (file.size > MAX_REPORT_BYTES) {
    return { error: "The file is larger than 3 MB." };
  }
  let report: ReturnType<typeof parseAmazonReport>;
  try {
    report = parseAmazonReport(await file.text());
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unreadable file.",
    };
  }
  try {
    const saved = await saveAmazonReport(
      report,
      file.name.slice(0, 200),
      session.user.id
    );
    await audit({
      action: "amazon.report_imported",
      actorEmail: session.user.email,
      actorId: session.user.id,
      description: `Imported Amazon report for ${report.month} (${saved.rows} rows)`,
      entityId: report.month,
      entityType: "amazon_import",
    });
    refresh();
    return {
      message: `${saved.replaced ? "Replaced" : "Imported"} ${report.month}: ${saved.rows} transactions.`,
    };
  } catch (error) {
    return failure(error, "The report could not be saved. Nothing changed.");
  }
}

export async function importAdsReportAction(
  form: FormData
): Promise<AmazonActionResult> {
  const session = await requireAdmin();
  const file = form.get("report");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose the ads report first." };
  }
  if (file.size > MAX_REPORT_BYTES) {
    return { error: "The file is larger than 3 MB." };
  }
  let report: ReturnType<typeof parseAdsReport>;
  try {
    report = parseAdsReport(new Uint8Array(await file.arrayBuffer()));
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unreadable file.",
    };
  }
  try {
    await saveAdsReport(report, file.name.slice(0, 200), session.user.id);
    await audit({
      action: "amazon.ads_report_imported",
      actorEmail: session.user.email,
      actorId: session.user.id,
      description: `Imported Amazon ads report for ${report.month}`,
      entityId: report.month,
      entityType: "amazon_ads_report",
    });
    refresh();
    return {
      message: `Saved ad spend for ${report.spend.length} products, ${report.firstDay} to ${report.lastDay}.`,
    };
  } catch (error) {
    return failure(error, "The ads report could not be saved.");
  }
}

export async function importOrdersReportAction(
  form: FormData
): Promise<AmazonActionResult> {
  const session = await requireAdmin();
  const files = form
    .getAll("report")
    .filter((file): file is File => file instanceof File && file.size > 0);
  if (files.length === 0) {
    return { error: "Choose the orders report first." };
  }
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_REPORT_BYTES) {
    return { error: "The files are larger than 3 MB." };
  }
  let report: ReturnType<typeof parseOrdersReport>;
  try {
    report = parseOrdersReport(
      await Promise.all(files.map((file) => file.text()))
    );
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Unreadable file.",
    };
  }
  try {
    await saveOrdersReport(
      report,
      files
        .map((file) => file.name)
        .join(", ")
        .slice(0, 200),
      session.user.id
    );
    await audit({
      action: "amazon.orders_report_imported",
      actorEmail: session.user.email,
      actorId: session.user.id,
      description: `Imported Amazon orders report for ${report.month}`,
      entityId: report.month,
      entityType: "amazon_orders_report",
    });
    refresh();
    const orders = new Set(report.lines.map((line) => line.orderId)).size;
    return {
      message: `Saved ${orders} orders, ${report.firstDay} to ${report.lastDay}.`,
    };
  } catch (error) {
    return failure(error, "The orders report could not be saved.");
  }
}

const productSchema = z.object({
  asin: z
    .string()
    .toUpperCase()
    .regex(/^([A-Z0-9]{10})?$/, "An ASIN has 10 letters and numbers."),
  effectiveFrom: z.iso.date("Choose the date the cost starts."),
  packaging: optionalRupees,
  purchase: optionalRupees,
  sellingPrice: optionalRupees,
  sku: z.string().min(1, "Enter the Amazon SKU.").max(100),
  title: z.string().max(500),
});

export async function saveAmazonProductAction(
  form: FormData
): Promise<AmazonActionResult> {
  const session = await requireAdmin();
  const parsed = productSchema.safeParse(
    Object.fromEntries(
      Object.keys(productSchema.shape).map((key) => [key, text(form, key)])
    )
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const value = parsed.data;
  if (value.purchase === null && value.packaging !== null) {
    return { error: "Enter the purchase price too." };
  }
  try {
    const id = await saveAmazonProduct({
      id: text(form, "id") || null,
      sku: value.sku,
      title: value.title,
      asin: value.asin || null,
      variantId: text(form, "variantId") || null,
      sellingPriceMinor: value.sellingPrice,
      active: form.get("active") === "on",
      cost:
        value.purchase === null
          ? null
          : {
              effectiveFrom: value.effectiveFrom,
              packagingMinor: value.packaging ?? 0,
              purchaseMinor: value.purchase,
            },
    });
    if (!id) {
      return { error: "That SKU is already in the list, or was removed." };
    }
    await audit({
      action: "amazon.product_saved",
      actorEmail: session.user.email,
      actorId: session.user.id,
      description: `Saved Amazon product ${value.sku}`,
      entityId: id,
      entityType: "amazon_product",
    });
    refresh();
    return { message: `${value.sku} saved.` };
  } catch (error) {
    return failure(error, "The product could not be saved.");
  }
}

const expenseSchema = z.object({
  amount: rupeeAmount.refine((value) => value > 0, "Enter an amount."),
  category: z.enum(["ads", "packaging", "photography", "shipping", "other"]),
  description: z.string().max(200),
  month: z.string().regex(/^20\d{2}-(0[1-9]|1[0-2])$/, "Choose a month."),
});

export async function addAmazonExpenseAction(
  form: FormData
): Promise<AmazonActionResult> {
  const session = await requireAdmin();
  const parsed = expenseSchema.safeParse(
    Object.fromEntries(
      Object.keys(expenseSchema.shape).map((key) => [key, text(form, key)])
    )
  );
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }
  const { amount, ...values } = parsed.data;
  try {
    const id = await addAmazonExpense({ ...values, amountMinor: amount });
    await audit({
      action: "amazon.expense_added",
      actorEmail: session.user.email,
      actorId: session.user.id,
      description: `Added ${values.category} expense for ${values.month}`,
      entityId: id,
      entityType: "amazon_expense",
      metadata: { amountMinor: amount },
    });
    refresh();
    return { message: "Expense added." };
  } catch (error) {
    return failure(error, "The expense could not be saved.");
  }
}

export async function removeAmazonExpenseAction(
  id: string
): Promise<AmazonActionResult> {
  const session = await requireAdmin();
  try {
    const removed = await removeAmazonExpense(String(id));
    if (!removed) {
      return { error: "That expense was already removed." };
    }
    await audit({
      action: "amazon.expense_removed",
      actorEmail: session.user.email,
      actorId: session.user.id,
      description: `Removed ${removed.category} expense for ${removed.month}`,
      entityId: removed.id,
      entityType: "amazon_expense",
      metadata: { amountMinor: removed.amountMinor },
    });
    refresh();
    return { message: "Expense removed." };
  } catch (error) {
    return failure(error, "The expense could not be removed.");
  }
}
