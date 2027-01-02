import { Package, ShoppingBagOpen, Star } from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";

export interface ProductCardProps {
  product: {
    id: string;
    name: string;
    slug: string;
    description: string;
    primaryCategoryName: string | null;
    hasWebsiteChannel: boolean;
    hasAmazonChannel: boolean;
    minPriceMinor: number | null;
    maxMrpMinor: number | null;
    variantCount: number;
    primaryImage: string | null;
    primaryImageAlt: string;
    /** Kept for callers that pass it; the card shows the primary photo only. */
    secondaryImage?: string | null;
    /** Present only once the catalog carries ratings; the row adapts without it. */
    rating?: number | null;
    reviewCount?: number | null;
  };
}

const STAR_POSITIONS = [1, 2, 3, 4, 5];

/** Five marks filled to the nearest half, plus the score as a number. */
function RatingRow({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="flex items-center gap-0.5">
        {STAR_POSITIONS.map((position) => (
          <Star
            className={
              position <= Math.round(rating)
                ? "text-gold"
                : "text-muted-foreground/25"
            }
            key={position}
            size={12}
            weight="fill"
          />
        ))}
      </span>
      <span className="text-2xs font-semibold text-muted-foreground">
        {rating.toFixed(1)}
      </span>
    </div>
  );
}

export function ProductCard({ product }: ProductCardProps) {
  const price = product.minPriceMinor ? product.minPriceMinor / 100 : null;
  const mrp = product.maxMrpMinor ? product.maxMrpMinor / 100 : null;
  const discountPct =
    price && mrp && mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : null;
  const href = `/products/${product.slug}`;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-22px_oklch(0.26_0.065_168/0.45)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:rounded-3xl">
      {/* Nothing is laid over the photo: every product shot carries the
          Zencino tag in its top-left corner. */}
      <Link
        className="relative block aspect-square w-full bg-card"
        href={href}
        tabIndex={-1}
      >
        {product.primaryImage ? (
          <Image
            alt={product.primaryImageAlt}
            className="object-cover"
            fill
            sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
            src={product.primaryImage}
          />
        ) : (
          <div className="grid size-full place-items-center text-muted-foreground/30">
            <Package size={44} />
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4 lg:gap-2.5 lg:px-4.5 lg:pb-4.5">
        {product.rating ? (
          <RatingRow rating={product.rating} />
        ) : (
          product.primaryCategoryName && (
            <p className="truncate text-2xs font-semibold tracking-[0.06em] text-primary-soft uppercase sm:text-xs">
              {product.primaryCategoryName}
            </p>
          )
        )}

        <h3 className="line-clamp-2 min-h-[2.8em] text-[0.8125rem] leading-[1.4] font-semibold text-foreground sm:text-[0.9375rem]">
          <Link className="hover:text-primary" href={href}>
            {product.name}
          </Link>
        </h3>

        {price === null ? (
          <p className="text-xs font-medium text-muted-foreground">
            Pricing on request
          </p>
        ) : (
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="font-heading text-lg font-semibold text-primary sm:text-2xl">
              ₹{price.toLocaleString("en-IN")}
            </span>
            {mrp && mrp > price && (
              <span className="text-xs text-muted-foreground line-through sm:text-sm">
                ₹{mrp.toLocaleString("en-IN")}
              </span>
            )}
            {discountPct && (
              <span className="rounded-full bg-primary-wash px-2 py-0.5 text-2xs font-bold text-primary sm:ml-auto sm:text-xs">
                {discountPct}% off
              </span>
            )}
          </div>
        )}

        {/* Opens the product page: the variant is chosen there, so nothing is
            added to a bag behind the shopper. */}
        <Link
          aria-label={`Shop ${product.name}`}
          className="mt-auto flex h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-primary text-[0.8125rem] font-bold text-primary transition-colors hover:bg-primary hover:text-primary-foreground sm:text-sm"
          href={href}
        >
          <ShoppingBagOpen size={17} weight="bold" />
          Shop now
        </Link>
      </div>
    </article>
  );
}
