"use client";

import { Trash, UploadSimple } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useTransition } from "react";
import { toast } from "sonner";
import {
  type AmazonActionResult,
  addAmazonExpenseAction,
  importAdsReportAction,
  importAmazonReportAction,
  importOrdersReportAction,
  removeAmazonExpenseAction,
} from "@/app/actions/amazon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { EXPENSE_CATEGORIES, monthLabel, rupees } from "@/lib/amazon/format";
import type {
  AdsReportRow,
  AmazonExpenseRow,
  AmazonImportRow,
  OrdersReportRow,
} from "@/lib/amazon/store";

interface Props {
  adsReports: AdsReportRow[];
  currentMonth: string;
  expenses: AmazonExpenseRow[];
  imports: AmazonImportRow[];
  ordersReports: OrdersReportRow[];
}

export function ImportManager({
  adsReports,
  currentMonth,
  expenses,
  imports,
  ordersReports,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const run = (action: () => Promise<AmazonActionResult>, done?: () => void) =>
    startTransition(async () => {
      try {
        const result = await action();
        if (result.error) {
          toast.error(result.error);
          return;
        }
        toast.success(result.message);
        done?.();
        router.refresh();
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });

  const submit =
    (action: (form: FormData) => Promise<AmazonActionResult>) =>
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = new FormData(form);
      run(
        () => action(data),
        () => form.reset()
      );
    };

  const remove = async (id: string) => {
    const ok = await confirm({
      confirmLabel: "Remove",
      description: "It will no longer count in the monthly report.",
      destructive: true,
      title: "Remove this expense?",
    });
    if (ok) {
      run(() => removeAmazonExpenseAction(id));
    }
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      {confirmDialog}
      <Card className="space-y-5 p-6">
        <div>
          <h2 className="font-bold text-lg">Monthly report</h2>
          <p className="mt-1 text-muted-foreground text-xs">
            In Seller Central: Payments, Reports Repository, report type
            Transaction, one month. Uploading a month again replaces it. Buyer
            locations are not saved.
          </p>
        </div>
        <form className="space-y-4" onSubmit={submit(importAmazonReportAction)}>
          <label
            className="block space-y-1 font-semibold text-xs"
            htmlFor="amazon-report"
          >
            <span>Report CSV</span>
            <Input
              accept=".csv,text/csv"
              id="amazon-report"
              name="report"
              required
              type="file"
            />
          </label>
          <Button className="gap-2" disabled={pending} type="submit">
            <UploadSimple size={16} />
            {pending ? "Working..." : "Upload report"}
          </Button>
        </form>
        <ul className="divide-y divide-border text-sm">
          {imports.map((item) => (
            <li className="flex justify-between gap-4 py-2" key={item.id}>
              <span className="font-semibold">{monthLabel(item.month)}</span>
              <span className="text-muted-foreground">
                {item.rowCount} transactions
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="font-bold text-lg">Orders report</h2>
          <p className="mt-1 text-muted-foreground text-xs">
            Makes sales match the Amazon Seller app, which counts orders by the
            day they were placed. In Seller Central: Orders, Order reports, All
            orders, exact dates for the whole month. Amazon allows 30 days per
            file, so choose two files together for a 31-day month. Uploading a
            month again replaces it. Buyer locations are not saved.
          </p>
        </div>
        <form className="space-y-4" onSubmit={submit(importOrdersReportAction)}>
          <label
            className="block space-y-1 font-semibold text-xs"
            htmlFor="orders-report"
          >
            <span>Report file (.txt)</span>
            <Input
              accept=".txt,text/plain"
              id="orders-report"
              multiple
              name="report"
              required
              type="file"
            />
          </label>
          <Button className="gap-2" disabled={pending} type="submit">
            <UploadSimple size={16} />
            {pending ? "Working..." : "Upload orders report"}
          </Button>
        </form>
        <ul className="divide-y divide-border text-sm">
          {ordersReports.map((item) => (
            <li className="flex justify-between gap-4 py-2" key={item.id}>
              <span>
                <span className="block font-semibold">
                  {monthLabel(item.month)}
                </span>
                <span className="text-muted-foreground text-xs">
                  {item.firstDay} to {item.lastDay}
                </span>
              </span>
              <span className="text-muted-foreground tabular-nums">
                {rupees(
                  item.lines.reduce(
                    (sum, l) => sum + l.salesMinor + l.taxMinor,
                    0
                  )
                )}{" "}
                with GST
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="font-bold text-lg">Ads report</h2>
          <p className="mt-1 text-muted-foreground text-xs">
            Shows each product&apos;s real share of ads. In Amazon Ads:
            Measurement &amp; reporting, Reporting, Create report, Advertised
            product template, date range Last month. Uploading a month again
            replaces it.
          </p>
        </div>
        <form className="space-y-4" onSubmit={submit(importAdsReportAction)}>
          <label
            className="block space-y-1 font-semibold text-xs"
            htmlFor="ads-report"
          >
            <span>Report file (.csv or .xlsx)</span>
            <Input
              accept=".csv,.xlsx"
              id="ads-report"
              name="report"
              required
              type="file"
            />
          </label>
          <Button className="gap-2" disabled={pending} type="submit">
            <UploadSimple size={16} />
            {pending ? "Working..." : "Upload ads report"}
          </Button>
        </form>
        <ul className="divide-y divide-border text-sm">
          {adsReports.map((item) => (
            <li className="flex justify-between gap-4 py-2" key={item.id}>
              <span>
                <span className="block font-semibold">
                  {monthLabel(item.month)}
                </span>
                <span className="text-muted-foreground text-xs">
                  {item.firstDay} to {item.lastDay}
                </span>
              </span>
              <span className="text-muted-foreground tabular-nums">
                {rupees(item.spend.reduce((sum, s) => sum + s.spendMinor, 0))}{" "}
                before GST
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="font-bold text-lg">Other expenses</h2>
          <p className="mt-1 text-muted-foreground text-xs">
            Only costs missing from Amazon&apos;s report. Ads deducted from your
            Amazon payments are already counted.
          </p>
        </div>
        <form className="space-y-4" onSubmit={submit(addAmazonExpenseAction)}>
          <div className="grid grid-cols-2 gap-4">
            <label
              className="space-y-1 font-semibold text-xs"
              htmlFor="expense-month"
            >
              <span>Month</span>
              <Input
                defaultValue={currentMonth}
                id="expense-month"
                name="month"
                required
                type="month"
              />
            </label>
            <label
              className="space-y-1 font-semibold text-xs"
              htmlFor="expense-amount"
            >
              <span>Amount (₹)</span>
              <Input
                id="expense-amount"
                min="0.01"
                name="amount"
                required
                step="0.01"
                type="number"
              />
            </label>
            <label
              className="space-y-1 font-semibold text-xs"
              htmlFor="expense-category"
            >
              <span>Category</span>
              <select
                className="h-10 w-full border-input border-b bg-transparent text-sm outline-none focus-visible:border-b-ring"
                id="expense-category"
                name="category"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label
              className="space-y-1 font-semibold text-xs"
              htmlFor="expense-note"
            >
              <span>Note (optional)</span>
              <Input id="expense-note" maxLength={200} name="description" />
            </label>
          </div>
          <Button disabled={pending} type="submit">
            Add expense
          </Button>
        </form>
        <ul className="divide-y divide-border text-sm">
          {expenses.map((item) => (
            <li className="flex items-center gap-3 py-2" key={item.id}>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {
                    EXPENSE_CATEGORIES.find((c) => c.value === item.category)
                      ?.label
                  }
                </p>
                <p className="truncate text-muted-foreground text-xs">
                  {monthLabel(item.month)}
                  {item.description && ` · ${item.description}`}
                </p>
              </div>
              <span className="tabular-nums">{rupees(item.amountMinor)}</span>
              <Button
                aria-label="Remove expense"
                disabled={pending}
                onClick={() => remove(item.id)}
                size="sm"
                variant="outline"
              >
                <Trash size={14} />
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
