import type { Metadata } from "next";
import Link from "next/link";
import { StoreShell } from "@/components/store/store-shell";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <StoreShell>
      <div className="mx-auto max-w-2xl px-6 py-20 text-center md:py-28">
        <p className="text-xs font-bold uppercase tracking-ui text-muted-foreground">
          Error 404
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight md:text-5xl">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          The link may be old or the product may have moved. Try searching, or
          browse the catalog.
        </p>
        <form
          action="/search"
          className="mx-auto mt-8 flex max-w-md gap-2"
          method="get"
        >
          <input
            aria-label="Search products"
            className="min-w-0 flex-1 rounded-full border border-border bg-background px-5 py-3 text-sm"
            name="q"
            placeholder="Search products..."
            type="search"
          />
          <button
            className="rounded-full bg-primary px-6 py-3 text-xs font-bold uppercase tracking-ui text-primary-foreground hover:bg-primary/90"
            type="submit"
          >
            Search
          </button>
        </form>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-ui hover:bg-muted"
            href="/"
          >
            Home
          </Link>
          <Link
            className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-ui hover:bg-muted"
            href="/products"
          >
            All products
          </Link>
          <Link
            className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold uppercase tracking-ui hover:bg-muted"
            href="/contact"
          >
            Contact us
          </Link>
        </div>
      </div>
    </StoreShell>
  );
}
