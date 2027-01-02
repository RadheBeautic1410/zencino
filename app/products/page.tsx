import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard } from "@/components/store/product-card";
import { StoreShell } from "@/components/store/store-shell";
import {
  getStorefrontCategories,
  getStorefrontProducts,
} from "@/lib/catalog/storefront";

export const metadata: Metadata = {
  alternates: { canonical: "/products" },
  title: "All Products",
  description:
    "Browse Zencino's full catalog of acrylic organizers, home and kitchen essentials.",
};

interface SearchParams {
  category?: string;
  page?: string;
  sort?: "newest" | "price-asc" | "price-desc";
}

const SORTS = [
  { label: "Newest", value: "newest" },
  { label: "Price: Low to High", short: "Low–High", value: "price-asc" },
  { label: "Price: High to Low", short: "High–Low", value: "price-desc" },
] as const;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const resolved = await searchParams;
  const categorySlug = resolved.category;
  const sort = resolved.sort || "newest";
  const page = Number(resolved.page) || 1;

  const [{ products }, categories] = await Promise.all([
    getStorefrontProducts({
      categorySlug,
      sort,
      page,
      pageSize: 24,
    }),
    getStorefrontCategories(),
  ]);

  const sortSuffix = sort === "newest" ? "" : `&sort=${sort}`;
  const categoryHref = (slug?: string) =>
    slug
      ? `/products?category=${slug}${sortSuffix}`
      : `/products${sort === "newest" ? "" : `?sort=${sort}`}`;
  const sortHref = (value: string) =>
    `/products?${categorySlug ? `category=${categorySlug}&` : ""}sort=${value}`;
  const activeName =
    categories.find((c) => c.slug === categorySlug)?.name ?? "All products";
  const categoryLinks = [
    { href: categoryHref(), id: "all", name: "All products", slug: undefined },
    ...categories.map((c) => ({
      href: categoryHref(c.slug),
      id: c.id,
      name: c.name,
      slug: c.slug,
    })),
  ];

  return (
    <StoreShell>
      <div className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-10 lg:pt-8 lg:pb-20">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <Link className="hover:text-primary" href="/">
            Home
          </Link>{" "}
          / {activeName}
        </nav>

        <div className="mt-2 mb-5 flex flex-wrap items-end justify-between gap-4 lg:mb-7">
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-primary md:text-5xl">
            {activeName}
          </h1>
          <nav aria-label="Sort products" className="flex items-center gap-1.5">
            <span className="mr-1 text-sm font-semibold">Sort</span>
            {SORTS.map((option) => (
              <Link
                aria-current={sort === option.value ? "true" : undefined}
                className={`rounded-full px-3 py-2 text-[0.8125rem] font-semibold whitespace-nowrap sm:px-3.5 ${
                  sort === option.value
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground/85 hover:bg-primary-wash"
                }`}
                href={sortHref(option.value)}
                key={option.value}
              >
                {"short" in option ? (
                  <>
                    <span className="sm:hidden">{option.short}</span>
                    <span className="hidden sm:inline">{option.label}</span>
                  </>
                ) : (
                  option.label
                )}
              </Link>
            ))}
          </nav>
        </div>

        {/* Phones and tablets: one swipeable row of categories. */}
        <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:hidden [&::-webkit-scrollbar]:hidden">
          {categoryLinks.map((c) => (
            <Link
              className={`shrink-0 rounded-full px-3.5 py-2 text-[0.8125rem] font-medium whitespace-nowrap ${
                categorySlug === c.slug
                  ? "bg-primary font-semibold text-primary-foreground"
                  : "border border-border bg-card text-foreground/85"
              }`}
              href={c.href}
              key={c.id}
            >
              {c.name}
            </Link>
          ))}
        </div>

        <div className="flex items-start gap-8">
          <aside
            aria-label="Filter by category"
            className="sticky top-36 hidden w-64 shrink-0 rounded-3xl border border-border/70 bg-card p-5 lg:block"
          >
            <h2 className="mb-3 text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">
              Categories
            </h2>
            <ul className="space-y-0.5">
              {categoryLinks.map((c) => (
                <li key={c.id}>
                  <Link
                    aria-current={categorySlug === c.slug ? "page" : undefined}
                    className={`flex min-h-10 items-center rounded-xl px-3 text-sm ${
                      categorySlug === c.slug
                        ? "bg-primary font-bold text-primary-foreground"
                        : "font-medium text-foreground/85 hover:bg-primary-wash"
                    }`}
                    href={c.href}
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>

          <div className="min-w-0 flex-1">
            {products.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border/80 bg-card p-16 text-center">
                <p className="font-heading text-lg font-semibold text-foreground">
                  No products found in this selection
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try another category or view all products.
                </p>
                <Link
                  className="mt-6 inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-bold text-primary-foreground hover:bg-primary/90"
                  href="/products"
                >
                  View all products
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                {products.map((prod) => (
                  <ProductCard key={prod.id} product={prod} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
