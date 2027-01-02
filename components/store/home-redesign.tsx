import {
  ArrowRight,
  ArrowSquareOut,
  Check,
  Clock,
  Package,
  ShieldCheck,
  Truck,
} from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import {
  ProductCard,
  type ProductCardProps,
} from "@/components/store/product-card";
import type { StorefrontCategoryTile } from "@/lib/catalog/storefront";
import type { HomepageContentData } from "@/lib/commerce/content";

type HomeProduct = ProductCardProps["product"];

const inr = (minor: number) => `₹${(minor / 100).toLocaleString("en-IN")}`;

function discountOf(product: HomeProduct): number | null {
  const { minPriceMinor: price, maxMrpMinor: mrp } = product;
  return price && mrp && mrp > price
    ? Math.round(((mrp - price) / mrp) * 100)
    : null;
}

/**
 * Product photos carry the Zencino tag in their top-left corner, so nothing
 * on this page is laid over that corner: labels sit along the bottom edge.
 */
function PhotoLabel({ product }: { product: HomeProduct }) {
  if (!product.minPriceMinor) {
    return null;
  }
  const off = discountOf(product);
  return (
    <span className="absolute bottom-3 left-3 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground shadow-sm">
      {inr(product.minPriceMinor)}
      {off && <span className="text-gold"> · {off}% off</span>}
    </span>
  );
}

export function HomeHero({
  content,
  products,
}: {
  content: HomepageContentData;
  products: HomeProduct[];
}) {
  const withImages = products.filter((p) => p.primaryImage);
  const [lead, ...rest] = withImages;
  const side = rest.slice(0, 2);

  return (
    <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-6 pb-10 sm:px-6 lg:grid-cols-2 lg:gap-14 lg:px-10 lg:pt-14 lg:pb-12">
      <div className="flex flex-col gap-5 lg:gap-6">
        {content.eyebrowBadge && (
          <span className="self-start rounded-full bg-primary-wash px-3.5 py-1.5 text-xs font-semibold text-primary">
            {content.eyebrowBadge}
          </span>
        )}
        <h1 className="font-heading text-4xl leading-[1.06] font-semibold tracking-tight text-primary sm:text-5xl lg:text-6xl">
          {content.headline}{" "}
          {content.headlineSub && (
            <span className="text-gold-deep">{content.headlineSub}</span>
          )}
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-muted-foreground lg:text-lg">
          {content.description}
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            className="inline-flex h-13 items-center justify-center gap-2.5 rounded-full bg-primary px-7 text-base font-bold text-primary-foreground transition-colors hover:bg-primary/90"
            href={content.ctaPrimaryLink || "/products"}
          >
            {content.ctaPrimaryText || "Shop all products"}
            <ArrowRight size={18} weight="bold" />
          </Link>
          <Link
            className="inline-flex h-13 items-center justify-center rounded-full border-[1.5px] border-primary px-7 text-base font-bold text-primary transition-colors hover:bg-primary-wash"
            href="/categories/toys"
          >
            Shop toys
          </Link>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-sm font-medium text-foreground/80">
          {[
            "Free delivery over ₹999",
            "Ships within 24h",
            "Secure checkout",
          ].map((line) => (
            <li className="flex items-center gap-2" key={line}>
              <Check className="text-primary-soft" size={16} weight="bold" />
              {line}
            </li>
          ))}
        </ul>
      </div>

      {lead?.primaryImage && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          <Link
            className={`relative block overflow-hidden rounded-3xl border border-border/70 bg-card ${
              side.length === 2
                ? "col-span-2 h-72 sm:col-span-1 sm:row-span-2 sm:h-auto sm:min-h-115"
                : "col-span-2 h-80 sm:h-115"
            }`}
            href={`/products/${lead.slug}`}
          >
            <Image
              alt={lead.primaryImageAlt}
              className="object-cover"
              fill
              priority
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 30vw"
              src={lead.primaryImage}
            />
            <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3.5 text-primary-foreground sm:inset-x-3.5 sm:bottom-3.5">
              <div className="min-w-0">
                <p className="text-2xs font-semibold tracking-[0.08em] text-gold uppercase">
                  Bestseller
                </p>
                <p className="mt-1 truncate text-sm font-semibold">
                  {lead.name}
                </p>
              </div>
              {lead.minPriceMinor && (
                <p className="shrink-0 font-heading text-2xl font-semibold">
                  {inr(lead.minPriceMinor)}
                </p>
              )}
            </div>
          </Link>
          {side.length === 2 &&
            side.map((product) =>
              product.primaryImage ? (
                <Link
                  className="relative hidden h-55 overflow-hidden rounded-3xl border border-border/70 bg-card sm:block"
                  href={`/products/${product.slug}`}
                  key={product.id}
                >
                  <Image
                    alt={product.primaryImageAlt}
                    className="object-cover"
                    fill
                    sizes="(max-width: 1024px) 50vw, 15vw"
                    src={product.primaryImage}
                  />
                  <PhotoLabel product={product} />
                </Link>
              ) : null
            )}
        </div>
      )}
    </section>
  );
}

const PROMISES = [
  { icon: Truck, title: "Free delivery", body: "On orders above ₹999" },
  { icon: Clock, title: "Ships in 24 hours", body: "On direct orders" },
  {
    icon: ShieldCheck,
    title: "Secure checkout",
    body: "Safe payments on zencino.com",
  },
  {
    icon: Package,
    title: "On Amazon Prime",
    body: "Prime delivery & returns",
    gold: true,
  },
] as const;

export function PromiseStrip() {
  return (
    <section
      aria-label="Why shop with Zencino"
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10"
    >
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-0 lg:rounded-3xl lg:border lg:border-border/70 lg:bg-card">
        {PROMISES.map((item, index) => {
          const ItemIcon = item.icon;
          const gold = "gold" in item && item.gold;
          return (
            <li
              className={`flex flex-col gap-2 rounded-2xl border p-3.5 lg:flex-row lg:items-center lg:gap-3.5 lg:rounded-none lg:border-0 lg:bg-transparent lg:px-6 lg:py-5.5 ${
                gold
                  ? "border-gold/25 bg-gold-subtle"
                  : "border-border/70 bg-card"
              } ${index < PROMISES.length - 1 ? "lg:border-r lg:border-border/70" : ""}`}
              key={item.title}
            >
              <span
                className={`grid size-11 shrink-0 place-items-center rounded-2xl ${
                  gold
                    ? "bg-gold-subtle text-gold-deep"
                    : "bg-primary-wash text-primary"
                }`}
              >
                <ItemIcon size={22} />
              </span>
              <div>
                <p className="text-sm font-bold text-foreground lg:text-[0.9375rem]">
                  {item.title}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground lg:text-[0.8125rem]">
                  {item.body}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SectionHead({
  action,
  sub,
  title,
}: {
  action?: { href: string; label: string };
  sub?: string;
  title: string;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 lg:mb-7">
      <div>
        <h2 className="font-heading text-2xl font-semibold tracking-tight text-primary sm:text-3xl lg:text-[2.5rem]">
          {title}
        </h2>
        {sub && (
          <p className="mt-1.5 text-sm text-muted-foreground lg:text-base">
            {sub}
          </p>
        )}
      </div>
      {action && (
        <Link
          className="shrink-0 text-sm font-semibold text-primary hover:text-primary-soft lg:text-[0.9375rem]"
          href={action.href}
        >
          {action.label} →
        </Link>
      )}
    </div>
  );
}

export function CategoryGrid({
  categories,
}: {
  categories: StorefrontCategoryTile[];
}) {
  const tiles = categories.filter((c) => c.image).slice(0, 4);
  if (tiles.length === 0) {
    return null;
  }
  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-10 lg:pt-22">
      <SectionHead
        action={{ href: "/products", label: "See all" }}
        title="Shop by category"
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 lg:gap-4">
        {tiles.map((tile) => (
          <Link
            className="group block overflow-hidden rounded-3xl border border-border/70 bg-card transition-shadow hover:shadow-lg"
            href={`/categories/${tile.slug}`}
            key={tile.id}
          >
            <div className="relative aspect-4/3 lg:aspect-square">
              {tile.image && (
                <Image
                  alt={tile.imageAlt}
                  className="object-cover transition-transform duration-500 group-hover:scale-103"
                  fill
                  sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 20vw"
                  src={tile.image}
                />
              )}
            </div>
            <div className="px-3.5 py-3 lg:px-4.5 lg:py-4">
              <p className="text-sm font-bold text-foreground lg:text-base">
                {tile.name}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground lg:text-[0.8125rem]">
                {tile.productCount}{" "}
                {tile.productCount === 1 ? "product" : "products"}
              </p>
            </div>
          </Link>
        ))}
        <Link
          className="col-span-2 flex min-h-36 flex-col justify-between gap-6 rounded-3xl bg-primary p-5 text-primary-foreground transition-colors hover:bg-primary/92 md:col-span-1 lg:min-h-75 lg:p-6"
          href="/products"
        >
          <span className="grid size-12 place-items-center rounded-2xl bg-gold text-gold-foreground">
            <ArrowRight size={22} weight="bold" />
          </span>
          <div>
            <p className="font-heading text-2xl leading-tight font-semibold">
              Browse all categories
            </p>
            <p className="mt-2 text-sm text-primary-foreground/75">
              Storage, beauty, baby care, pet care, car &amp; travel and more
            </p>
          </div>
        </Link>
      </div>
    </section>
  );
}

export function Bestsellers({ products }: { products: HomeProduct[] }) {
  if (products.length === 0) {
    return null;
  }
  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-10 lg:pt-22">
      <SectionHead
        action={{ href: "/products", label: "View all" }}
        sub="What Zencino customers are ordering right now"
        title="Bestsellers"
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </section>
  );
}

export function TwoWaysToBuy() {
  return (
    <section
      className="mx-auto max-w-7xl scroll-mt-28 px-4 pt-12 sm:px-6 lg:px-10 lg:pt-22"
      id="process"
    >
      <div className="grid gap-4 rounded-[1.75rem] bg-primary p-5 sm:p-8 lg:grid-cols-[0.9fr_1fr_1fr] lg:gap-6 lg:rounded-[2.25rem] lg:p-14">
        <div className="flex flex-col justify-center gap-3">
          <p className="text-xs font-semibold tracking-[0.1em] text-gold uppercase">
            Two ways to buy
          </p>
          <h2 className="font-heading text-2xl leading-tight font-semibold text-primary-foreground sm:text-3xl lg:text-[2.375rem]">
            Same product. Pick what suits you.
          </h2>
        </div>
        <div className="flex flex-col gap-3.5 rounded-3xl bg-card p-5 lg:p-7">
          <p className="text-lg font-bold text-primary lg:text-xl">
            Order direct on zencino.com
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-foreground/80 lg:text-[0.9375rem]">
            <li>Ships within 24 hours</li>
            <li>Zencino coupon codes apply</li>
            <li>Free delivery above ₹999</li>
          </ul>
          <Link
            className="mt-auto inline-flex h-12 items-center self-start rounded-full bg-primary px-5.5 text-[0.9375rem] font-bold text-primary-foreground hover:bg-primary/90"
            href="/products"
          >
            Shop on Zencino
          </Link>
        </div>
        <div className="flex flex-col gap-3.5 rounded-3xl bg-gold-subtle p-5 lg:p-7">
          <p className="text-lg font-bold text-gold-foreground lg:text-xl">
            Buy on Amazon Prime
          </p>
          <ul className="list-disc space-y-1 pl-5 text-sm text-gold-foreground/85 lg:text-[0.9375rem]">
            <li>Use your Prime account</li>
            <li>Fast Prime delivery</li>
            <li>Verified Amazon returns</li>
          </ul>
          <p className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-gold-foreground">
            Look for the “Buy on Amazon” button on each product
            <ArrowSquareOut size={15} weight="bold" />
          </p>
        </div>
      </div>
    </section>
  );
}

export function ToysSpotlight({ image }: { image?: string | null }) {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-10 lg:pt-22">
      <div className="grid overflow-hidden rounded-[1.75rem] border border-border/70 bg-card lg:grid-cols-2 lg:rounded-[2.25rem]">
        <div className="flex flex-col justify-center gap-4 p-6 sm:p-10 lg:p-14">
          <p className="text-xs font-semibold tracking-[0.1em] text-primary-soft uppercase">
            Toys
          </p>
          <h2 className="font-heading text-3xl leading-[1.08] font-semibold text-primary lg:text-[2.75rem]">
            Fidget toys, pretend play and more.
          </h2>
          <p className="max-w-md text-base leading-relaxed text-muted-foreground lg:text-[1.0625rem]">
            Squishies, doctor and makeup trolley sets, musical toy phones —
            picked for kids and the grown-ups who borrow them.
          </p>
          <Link
            className="inline-flex h-13 items-center gap-2.5 self-start rounded-full bg-primary px-6.5 text-base font-bold text-primary-foreground hover:bg-primary/90"
            href="/categories/toys"
          >
            Shop toys
            <ArrowRight size={18} weight="bold" />
          </Link>
        </div>
        {image && (
          <div className="relative min-h-64 bg-gold-subtle lg:min-h-105">
            <Image
              alt="Toys from the Zencino range"
              className="object-cover"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              src={image}
            />
          </div>
        )}
      </div>
    </section>
  );
}
