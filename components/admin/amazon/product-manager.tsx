"use client";

import { Plus } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { saveAmazonProductAction } from "@/app/actions/amazon";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { rupees } from "@/lib/amazon/format";
import type { AmazonProductRow } from "@/lib/amazon/store";

interface Props {
  products: AmazonProductRow[];
  today: string;
  variants: { id: string; name: string; sku: string }[];
}

const toField = (minor: number | null | undefined) =>
  minor === null || minor === undefined ? "" : String(minor / 100);
const show = (minor: number | null | undefined) =>
  minor === null || minor === undefined ? "-" : rupees(minor);

export function AmazonProductManager({ products, today, variants }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AmazonProductRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const term = filter.trim().toLowerCase();
  const visible = products.filter((p) =>
    `${p.sku} ${p.title} ${p.asin ?? ""}`.toLowerCase().includes(term)
  );

  const edit = (product: AmazonProductRow | null) => {
    setEditing(product);
    setError(null);
    setOpen(true);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(async () => {
      try {
        const result = await saveAmazonProductAction(form);
        if (result.error) {
          setError(result.error);
          return;
        }
        toast.success(result.message);
        setOpen(false);
        router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      }
    });
  };

  const amounts = [
    {
      name: "purchase",
      label: "Purchase price (₹)",
      value: editing?.cost?.purchaseMinor,
    },
    {
      name: "packaging",
      label: "Packaging (₹)",
      value: editing?.cost?.packagingMinor,
    },
    {
      name: "sellingPrice",
      label: "Selling price (₹)",
      value: editing?.sellingPriceMinor,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Input
          aria-label="Search Amazon products"
          className="max-w-xs"
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search SKU, name or ASIN"
          value={filter}
        />
        <Button className="gap-2" onClick={() => edit(null)}>
          <Plus size={14} /> Add product
        </Button>
      </div>

      <Card className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead className="text-right">Units sold</TableHead>
              <TableHead className="text-right">Selling price</TableHead>
              <TableHead className="text-right">Purchase price</TableHead>
              <TableHead className="text-right">Packaging</TableHead>
              <TableHead
                className="text-right"
                title="Average from uploaded reports, after refunds, fees and shipping, before ads"
              >
                Profit per unit (before ads)
              </TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((p) => (
              <TableRow className={p.active ? "" : "opacity-60"} key={p.id}>
                <TableCell>
                  <p className="font-mono font-semibold text-xs">{p.sku}</p>
                  <p
                    className="max-w-xs truncate text-muted-foreground text-xs"
                    title={p.title}
                  >
                    {p.title}
                  </p>
                  <p className="text-2xs text-muted-foreground">
                    {p.asin ?? "No ASIN"}
                    {p.variantId ? " · Linked to website" : ""}
                    {p.active ? "" : " · Inactive"}
                  </p>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {p.units}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {show(p.sellingPriceMinor)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {p.cost ? (
                    rupees(p.cost.purchaseMinor)
                  ) : (
                    <span className="font-semibold text-destructive">
                      Missing
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {show(p.cost?.packagingMinor)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {show(p.profitPerUnitMinor)}
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    aria-label={`Edit ${p.sku}`}
                    onClick={() => edit(p)}
                    size="sm"
                    variant="outline"
                  >
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {visible.length === 0 && (
              <TableRow>
                <TableCell
                  className="py-10 text-center text-muted-foreground"
                  colSpan={7}
                >
                  {products.length === 0
                    ? "No products yet. Upload a monthly report or add one."
                    : "No products match your search."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <AlertDialog onOpenChange={setOpen} open={open}>
        <AlertDialogContent className="max-h-[90vh] overflow-y-auto">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {editing ? editing.sku : "Add Amazon product"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              A changed cost applies from the date you choose. Sales before your
              first cost use that first cost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <form
            className="space-y-4"
            key={editing?.id ?? "new"}
            onSubmit={submit}
          >
            {error && (
              <p className="text-destructive text-sm" role="alert">
                {error}
              </p>
            )}
            <input name="id" type="hidden" value={editing?.id ?? ""} />
            {editing ? (
              <input name="sku" type="hidden" value={editing.sku} />
            ) : (
              <label
                className="block space-y-1 font-semibold text-xs"
                htmlFor="amazon-sku"
              >
                <span>Amazon SKU</span>
                <Input id="amazon-sku" maxLength={100} name="sku" required />
              </label>
            )}
            <label
              className="block space-y-1 font-semibold text-xs"
              htmlFor="amazon-title"
            >
              <span>Name</span>
              <Input
                defaultValue={editing?.title}
                id="amazon-title"
                maxLength={500}
                name="title"
              />
            </label>
            <div className="grid grid-cols-2 gap-4">
              {amounts.map(({ name, label, value }) => (
                <label
                  className="space-y-1 font-semibold text-xs"
                  htmlFor={`amazon-${name}`}
                  key={name}
                >
                  <span>{label}</span>
                  <Input
                    defaultValue={toField(value)}
                    id={`amazon-${name}`}
                    min="0"
                    name={name}
                    step="0.01"
                    type="number"
                  />
                </label>
              ))}
              <label
                className="space-y-1 font-semibold text-xs"
                htmlFor="amazon-from"
              >
                <span>Cost applies from</span>
                <Input
                  defaultValue={editing?.cost?.effectiveFrom ?? today}
                  id="amazon-from"
                  name="effectiveFrom"
                  required
                  type="date"
                />
              </label>
            </div>
            <label
              className="block space-y-1 font-semibold text-xs"
              htmlFor="amazon-asin"
            >
              <span>ASIN</span>
              <Input
                defaultValue={editing?.asin ?? ""}
                id="amazon-asin"
                maxLength={10}
                name="asin"
              />
            </label>
            <label
              className="block space-y-1 font-semibold text-xs"
              htmlFor="amazon-variant"
            >
              <span>Zencino website product</span>
              <select
                className="h-10 w-full border-input border-b bg-transparent text-sm outline-none focus-visible:border-b-ring"
                defaultValue={editing?.variantId ?? ""}
                id="amazon-variant"
                name="variantId"
              >
                <option value="">Not linked</option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name.slice(0, 60)} ({v.sku})
                  </option>
                ))}
              </select>
            </label>
            <label
              className="flex items-center gap-2 font-semibold text-xs"
              htmlFor="amazon-active"
            >
              <input
                defaultChecked={editing?.active ?? true}
                id="amazon-active"
                name="active"
                type="checkbox"
              />
              Selling on Amazon
            </label>
            <div className="flex justify-end gap-2">
              <Button
                onClick={() => setOpen(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button disabled={pending} type="submit">
                {pending ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
