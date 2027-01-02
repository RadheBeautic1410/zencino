"use client";

import {
  ArrowSquareOut,
  Bag,
  Check,
  Package,
  Play,
  ShieldCheck,
  SpinnerGap,
  Truck,
} from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { addToCartAction } from "@/app/actions/cart";
import { announceCartCount } from "@/components/store/cart-events";
import { ProductShare } from "@/components/store/product-share";
import { trackFunnel } from "@/lib/analytics/track";

export interface VariantData {
  active: boolean;
  amazonEnabled: boolean;
  amazonUrl: string;
  asin: string;
  heightMm: number | null;
  id: string;
  lengthMm: number | null;
  mrpMinor: number | null;
  optionSignature: string;
  options: Record<string, string>;
  priceMinor: number | null;
  sku: string;
  title: string;
  websiteEnabled: boolean;
  weightG: number | null;
  widthMm: number | null;
}

export interface MediaData {
  altText: string;
  height: number;
  id: string;
  isVideo: boolean;
  sortOrder: number;
  url: string;
  variantId: string | null;
  width: number;
}

export interface ProductDetailProps {
  product: {
    id: string;
    name: string;
    slug: string;
    description: string;
    category: { id: string; name: string; slug: string } | null;
    specifications: Record<string, string>;
    care: string;
    packageContents: string;
    seoTitle: string;
    seoDescription: string;
    variants: VariantData[];
    media: MediaData[];
  };
}

export function ProductDetailView({ product }: ProductDetailProps) {
  // Initial selected variant (default to first active variant)
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    () =>
      product.variants.find((v) => v.active)?.id ||
      product.variants[0]?.id ||
      ""
  );

  const selectedVariant = useMemo(
    () =>
      product.variants.find((v) => v.id === selectedVariantId) ||
      product.variants[0],
    [product.variants, selectedVariantId]
  );

  // Funnel: one product_view per product page load
  const viewedProductRef = useRef<string | null>(null);
  useEffect(() => {
    if (viewedProductRef.current === product.id || !selectedVariant) {
      return;
    }
    viewedProductRef.current = product.id;
    const priceMinor = selectedVariant.priceMinor ?? 0;
    trackFunnel("product_view", {
      productId: product.id,
      variantId: selectedVariant.id,
      valueMinor: priceMinor,
      items: [
        {
          id: selectedVariant.sku,
          name: product.name,
          variant: selectedVariant.title,
          priceMinor,
          quantity: 1,
        },
      ],
    });
  }, [product.id, product.name, selectedVariant]);

  // Gallery active image
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  // Cart add state
  const [isAdding, setIsAdding] = useState(false);
  const [addedSuccess, setAddedSuccess] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  // Mobile sticky buy bar: shown while the "Ways to Purchase" box is off screen
  const purchaseRef = useRef<HTMLDivElement>(null);
  const [purchaseInView, setPurchaseInView] = useState(true);
  const canPurchase = Boolean(
    selectedVariant?.amazonEnabled || selectedVariant?.websiteEnabled
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: the purchase box mounts/unmounts with canPurchase, so re-attach the observer
  useEffect(() => {
    const el = purchaseRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      return;
    }
    const io = new IntersectionObserver(([entry]) =>
      setPurchaseInView(entry.isIntersecting)
    );
    io.observe(el);
    return () => io.disconnect();
  }, [canPurchase]);

  // When variant changes, see if there's a variant-specific image
  const handleVariantSelect = (variantId: string) => {
    setSelectedVariantId(variantId);
    setAddedSuccess(false);
    setCartError(null);
    const varMediaIndex = product.media.findIndex(
      (m) => m.variantId === variantId
    );
    if (varMediaIndex !== -1) {
      setActiveImageIndex(varMediaIndex);
    }
  };

  const handleAddToCart = async (variantId: string) => {
    setIsAdding(true);
    setCartError(null);
    try {
      const res = await addToCartAction(variantId, 1);
      if (res.error) {
        setCartError(res.error);
      } else {
        setAddedSuccess(true);
        announceCartCount(res.totalItems);
        const variant = product.variants.find((v) => v.id === variantId);
        const priceMinor = variant?.priceMinor ?? 0;
        trackFunnel("add_to_cart", {
          productId: product.id,
          variantId,
          valueMinor: priceMinor,
          items: [
            {
              id: variant?.sku ?? variantId,
              name: product.name,
              variant: variant?.title,
              priceMinor,
              quantity: 1,
            },
          ],
        });
      }
    } catch {
      setCartError("Unable to add product to bag. Please try again.");
    } finally {
      setIsAdding(false);
    }
  };

  const activeMedia = product.media[activeImageIndex] || product.media[0];

  // Swipe left/right on the main image to change media
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    const count = product.media.length;
    if (!start || count < 2) {
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) {
      return;
    }
    setActiveImageIndex((i) =>
      dx < 0 ? (i + 1) % count : (i - 1 + count) % count
    );
  };

  const price = selectedVariant?.priceMinor
    ? selectedVariant.priceMinor / 100
    : null;
  const mrp = selectedVariant?.mrpMinor ? selectedVariant.mrpMinor / 100 : null;
  const discountPct =
    price && mrp && mrp > price
      ? Math.round(((mrp - price) / mrp) * 100)
      : null;

  return (
    <div className="mx-auto w-full max-w-7xl overflow-x-hidden px-4 py-6 sm:px-6 md:py-14">
      {/* Breadcrumb Navigation */}
      <nav
        aria-label="Breadcrumb"
        className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground md:mb-6"
      >
        <Link className="hover:text-primary transition-colors" href="/">
          Home
        </Link>
        <span>/</span>
        <Link className="hover:text-primary transition-colors" href="/products">
          Products
        </Link>
        {product.category && (
          <>
            <span>/</span>
            <Link
              className="hover:text-primary transition-colors"
              href={`/categories/${product.category.slug}`}
            >
              {product.category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-foreground font-medium max-w-full truncate">
          {product.name}
        </span>
      </nav>

      <div className="grid gap-8 lg:gap-12 lg:grid-cols-12 lg:items-start">
        {/* Gallery Section */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <div onTouchEnd={handleTouchEnd} onTouchStart={handleTouchStart} className={`aspect-square w-full touch-pan-y overflow-hidden rounded-3xl border border-border/80 bg-card ${activeMedia?.isVideo ? "relative shadow-sm" : "tilt-3d card-3d"}`}>
            {activeMedia?.isVideo ? (
              // biome-ignore lint/a11y/useMediaCaption: product videos are uploaded without caption tracks.
              <video
                aria-label={activeMedia.altText || product.name}
                className="size-full bg-black object-contain"
                controls
                key={activeMedia.id}
                playsInline
                preload="metadata"
                src={activeMedia.url}
              />
            ) : activeMedia ? (
              <Image
                alt={activeMedia.altText || product.name}
                className="gallery-turn object-cover"
                fill
                key={activeMedia.id}
                priority
                sizes="(max-width: 1024px) 100vw, 55vw"
                src={activeMedia.url}
              />
            ) : (
              <div className="grid size-full place-items-center text-muted-foreground/30">
                <Package size={64} />
              </div>
            )}

            {discountPct && (
              <span className="absolute top-4 left-4 rounded-full bg-emerald-700/90 text-white backdrop-blur-xs px-3 py-1 text-xs font-extrabold uppercase tracking-ui shadow-xs">
                {discountPct}% OFF
              </span>
            )}
          </div>

          {/* Thumbnails Row */}
          {product.media.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2 pt-1">
              {product.media.map((m, idx) => (
                <button
                  className={`relative size-16 shrink-0 sm:size-20 overflow-hidden rounded-2xl border-2 transition-all duration-200 ${
                    activeImageIndex === idx
                      ? "border-primary ring-2 ring-primary/20 scale-102 shadow-xs"
                      : "border-border/80 hover:border-foreground/40 opacity-75 hover:opacity-100"
                  }`}
                  key={m.id}
                  onClick={() => setActiveImageIndex(idx)}
                  type="button"
                >
                  {m.isVideo ? (
                    <>
                      <video
                        aria-hidden
                        className="size-full bg-black object-cover"
                        muted
                        playsInline
                        preload="metadata"
                        src={`${m.url}#t=0.1`}
                      />
                      <span className="absolute inset-0 grid place-items-center bg-black/25 text-white">
                        <Play size={22} weight="fill" />
                      </span>
                      <span className="sr-only">
                        Play {product.name} video {idx + 1}
                      </span>
                    </>
                  ) : (
                    <Image
                      alt={m.altText || `${product.name} thumbnail ${idx + 1}`}
                      className="object-cover"
                      fill
                      sizes="80px"
                      src={m.url}
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Purchase & Option Details */}
        <div className="min-w-0 space-y-5 md:space-y-6 lg:col-span-5">
          {product.category && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100/80 text-emerald-800 text-xs font-bold tracking-wider uppercase">
              <span>{product.category.name}</span>
            </div>
          )}

          <h1 className="font-heading text-2xl font-extrabold tracking-tight sm:text-3xl md:text-4xl text-foreground leading-tight break-words">
            {product.name}
          </h1>

          {/* Price Header */}
          <div className="border-b border-border/80 pb-5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {price === null ? (
                <span className="text-xl font-semibold text-muted-foreground">
                  Price on Request
                </span>
              ) : (
                <>
                  <span className="font-heading text-3xl md:text-4xl font-black text-foreground">
                    ₹{price.toLocaleString("en-IN")}
                  </span>
                  {mrp && mrp > price && (
                    <span className="text-base text-muted-foreground/75 line-through">
                      ₹{mrp.toLocaleString("en-IN")}
                    </span>
                  )}
                  {discountPct && (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      Save {discountPct}%
                    </span>
                  )}
                </>
              )}
            </div>
            <p className="mt-1 text-2xs text-muted-foreground">
              Inclusive of all applicable GST. Free shipping over ₹999.
            </p>
          </div>

          {/* Variant / Option Selector */}
          {product.variants.length > 1 && (
            <div className="space-y-3">
              <p className="block text-xs font-bold uppercase tracking-ui text-foreground">
                Select Option / Pack:
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => {
                  const isSelected = v.id === selectedVariant?.id;
                  return (
                    <button
                      className={`rounded-xl border px-4 py-2.5 text-xs font-bold uppercase tracking-ui transition-all duration-200 ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground shadow-xs scale-102"
                          : "border-border/80 bg-card text-foreground hover:border-primary/50"
                      }`}
                      key={v.id}
                      onClick={() => handleVariantSelect(v.id)}
                      type="button"
                    >
                      <span>{v.title}</span>
                      {v.priceMinor && (
                        <span className="ml-1.5 opacity-80 font-normal">
                          · ₹{(v.priceMinor / 100).toLocaleString("en-IN")}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dual Purchasing Action Buttons */}
          {(selectedVariant?.amazonEnabled ||
            selectedVariant?.websiteEnabled) && (
            <div
              className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-sm sm:rounded-3xl sm:p-6"
              ref={purchaseRef}
            >
              <p className="text-xs font-bold uppercase tracking-ui text-foreground">
                Ways to Purchase
              </p>

              {/* Path A: Amazon Outbound Link */}
              {selectedVariant?.amazonEnabled && (
                <div className="space-y-1.5">
                  <a
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#FF9900] hover:bg-[#FF9900]/90 text-black py-3.5 px-6 font-extrabold text-sm tracking-wide shadow-xs transition-all hover:scale-101"
                    href={`/api/outbound/amazon?variantId=${selectedVariant.id}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <span>Buy on Amazon Prime</span>
                    <ArrowSquareOut size={16} weight="bold" />
                  </a>
                  <p className="text-center text-2xs text-muted-foreground">
                    Order with your Amazon Prime account for fast delivery &
                    verified returns.
                  </p>
                  <p className="text-center text-2xs font-semibold text-muted-foreground">
                    Zencino coupon codes apply to zencino.com orders only.
                  </p>
                </div>
              )}

              {/* Path B: Direct Storefront Checkout */}
              {selectedVariant?.websiteEnabled && (
                <div className="pt-1 space-y-1.5">
                  {addedSuccess ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs font-semibold text-emerald-900">
                        <div className="flex items-center gap-2">
                          <Check
                            className="text-emerald-700"
                            size={18}
                            weight="bold"
                          />
                          <span>Added to your shopping bag!</span>
                        </div>
                        <Link
                          className="rounded-full bg-primary text-primary-foreground px-4 py-1.5 text-xs font-bold hover:bg-primary/90 uppercase tracking-ui shadow-2xs"
                          href="/cart"
                        >
                          View Bag &rarr;
                        </Link>
                      </div>
                      <button
                        className="w-full text-center text-2xs text-muted-foreground hover:text-foreground py-1 font-medium transition-colors"
                        disabled={isAdding}
                        onClick={() => handleAddToCart(selectedVariant.id)}
                        type="button"
                      >
                        + Add another piece
                      </button>
                    </div>
                  ) : (
                    <button
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-primary text-primary-foreground py-3.5 px-6 font-extrabold text-sm hover:bg-primary/90 shadow-sm transition-all hover:scale-101 disabled:opacity-50"
                      disabled={isAdding}
                      onClick={() => handleAddToCart(selectedVariant.id)}
                      type="button"
                    >
                      {isAdding ? (
                        <>
                          <SpinnerGap className="animate-spin" size={18} />
                          <span>Adding to Bag...</span>
                        </>
                      ) : (
                        <>
                          <Bag size={18} weight="bold" />
                          <span>Order Direct with Zencino</span>
                        </>
                      )}
                    </button>
                  )}

                  {cartError && (
                    <p className="mt-2 text-xs text-destructive text-center font-medium">
                      {cartError}
                    </p>
                  )}

                  <p className="text-center text-2xs text-muted-foreground">
                    Direct orders ship within 24h · Free delivery &gt; ₹999 ·
                    Secure checkout
                  </p>
                </div>
              )}
            </div>
          )}

          <ProductShare name={product.name} price={price} slug={product.slug} />

          {/* Trust Value Badges */}
          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-card border border-border/70 text-xs text-foreground">
              <ShieldCheck
                className="text-emerald-700 shrink-0"
                size={20}
                weight="bold"
              />
              <span>Optical grade clear acrylic</span>
            </div>
            <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-card border border-border/70 text-xs text-foreground">
              <Truck
                className="text-emerald-700 shrink-0"
                size={20}
                weight="bold"
              />
              <span>Protective cushioned packaging</span>
            </div>
          </div>

          {/* Description */}
          {product.description?.trim() && (
            <div className="border-t border-border/80 pt-6">
              <h3 className="text-xs font-bold uppercase tracking-ui text-foreground mb-2">
                Description
              </h3>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {product.description.trim()}
              </p>
            </div>
          )}

          {/* Specifications Table */}
          {Object.keys(product.specifications).length > 0 && (
            <div className="border-t border-border/80 pt-6">
              <h3 className="text-xs font-bold uppercase tracking-ui text-foreground mb-3">
                Product Specifications
              </h3>
              <dl className="divide-y divide-border/60 text-xs">
                {Object.entries(product.specifications).map(([k, v]) => (
                  <div className="grid grid-cols-3 py-2.5" key={k}>
                    <dt className="text-muted-foreground font-medium">{k}</dt>
                    <dd className="col-span-2 text-foreground font-semibold">
                      {v}
                    </dd>
                  </div>
                ))}
                {selectedVariant?.weightG && (
                  <div className="grid grid-cols-3 py-2.5">
                    <dt className="text-muted-foreground font-medium">
                      Weight
                    </dt>
                    <dd className="col-span-2 text-foreground font-semibold">
                      {selectedVariant.weightG} grams
                    </dd>
                  </div>
                )}
                {selectedVariant?.lengthMm && (
                  <div className="grid grid-cols-3 py-2.5">
                    <dt className="text-muted-foreground font-medium">
                      Dimensions
                    </dt>
                    <dd className="col-span-2 text-foreground font-semibold">
                      {selectedVariant.lengthMm} × {selectedVariant.widthMm} ×{" "}
                      {selectedVariant.heightMm} mm
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          {/* Care Instructions */}
          {product.care && (
            <div className="border-t border-border/80 pt-6">
              <h3 className="text-xs font-bold uppercase tracking-ui text-foreground mb-2">
                Care Instructions
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {product.care}
              </p>
            </div>
          )}

          {/* Package Contents */}
          {product.packageContents && (
            <div className="border-t border-border/80 pt-6">
              <h3 className="text-xs font-bold uppercase tracking-ui text-foreground mb-2">
                What&apos;s Included
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {product.packageContents}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mobile sticky buy bar */}
      {selectedVariant && canPurchase && !purchaseInView && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-card/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_oklch(0_0_0/0.25)] backdrop-blur-xl lg:hidden"
          data-sticky-buy
        >
          <div className="mx-auto flex max-w-xl items-center gap-3">
            <div className="min-w-0 shrink-0">
              {price === null ? (
                <span className="text-sm font-semibold text-muted-foreground">
                  Price on Request
                </span>
              ) : (
                <>
                  <p className="font-heading text-xl font-black leading-none text-foreground">
                    ₹{price.toLocaleString("en-IN")}
                  </p>
                  {mrp && mrp > price && (
                    <p className="mt-1 text-2xs text-muted-foreground">
                      <span className="line-through">
                        ₹{mrp.toLocaleString("en-IN")}
                      </span>
                      {discountPct && (
                        <span className="ml-1 font-bold text-emerald-700">
                          {discountPct}% off
                        </span>
                      )}
                    </p>
                  )}
                </>
              )}
            </div>
            <div className="flex min-w-0 flex-1 justify-end gap-2">
              {selectedVariant.amazonEnabled && (
                <a
                  className={`flex items-center justify-center gap-1.5 rounded-full bg-[#FF9900] px-4 py-3 text-xs font-extrabold text-black ${
                    selectedVariant.websiteEnabled ? "shrink-0" : "flex-1"
                  }`}
                  href={`/api/outbound/amazon?variantId=${selectedVariant.id}`}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <span>
                    {selectedVariant.websiteEnabled ? "Amazon" : "Buy on Amazon"}
                  </span>
                  <ArrowSquareOut size={14} weight="bold" />
                </a>
              )}
              {selectedVariant.websiteEnabled &&
                (addedSuccess ? (
                  <Link
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-3 text-xs font-extrabold text-primary-foreground"
                    href="/cart"
                  >
                    <Check size={16} weight="bold" />
                    <span>View Bag</span>
                  </Link>
                ) : (
                  <button
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-3 text-xs font-extrabold text-primary-foreground disabled:opacity-50"
                    disabled={isAdding}
                    onClick={() => handleAddToCart(selectedVariant.id)}
                    type="button"
                  >
                    {isAdding ? (
                      <SpinnerGap className="animate-spin" size={16} />
                    ) : (
                      <Bag size={16} weight="bold" />
                    )}
                    <span>{isAdding ? "Adding..." : "Add to Bag"}</span>
                  </button>
                ))}
            </div>
          </div>
          {cartError && (
            <p className="mt-2 text-center text-2xs font-medium text-destructive">
              {cartError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
