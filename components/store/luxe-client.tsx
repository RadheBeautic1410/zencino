"use client";

import { CaretLeft, CaretRight, Check, Copy } from "@phosphor-icons/react";
import Image from "next/image";
import Link from "next/link";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

/**
 * A horizontal snap rail with round arrow buttons on either side. The cards
 * stay server-rendered children; only the scrolling needs the browser.
 */
export function LuxeRail({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const sync = useCallback(() => {
    const el = track.current;
    if (!el) {
      return;
    }
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [sync]);

  const step = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) {
      return;
    }
    const card = el.querySelector<HTMLElement>("[data-rail-card]");
    const amount = card ? card.offsetWidth + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: amount * direction, behavior: "smooth" });
  };

  return (
    // min-w-0: as a grid/flex child the rail would otherwise grow to the
    // full width of its cards, leaving nothing to scroll.
    <div className="relative min-w-0">
      <button
        aria-label="Previous products"
        className={`luxe-rail-arrow left-1 md:-left-5 ${atStart ? "pointer-events-none opacity-0" : ""}`}
        disabled={atStart}
        onClick={() => step(-1)}
        type="button"
      >
        <CaretLeft size={16} weight="bold" />
      </button>

      <div
        className="luxe-rail -my-6 flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 py-6"
        onScroll={sync}
        ref={track}
      >
        {children}
      </div>

      <button
        aria-label="Next products"
        className={`luxe-rail-arrow right-1 md:-right-5 ${atEnd ? "pointer-events-none opacity-0" : ""}`}
        disabled={atEnd}
        onClick={() => step(1)}
        type="button"
      >
        <CaretRight size={16} weight="bold" />
      </button>
    </div>
  );
}

/** The coupon code in a dashed chip, copied to the clipboard on click. */
export function CopyCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked; the code is still on screen to type.
    }
  };

  return (
    <button
      aria-label={`Copy coupon code ${code}`}
      className="group inline-flex items-center gap-3 rounded-2xl border-2 border-dashed border-primary/30 bg-white/60 px-5 py-2.5 text-sm text-foreground transition-colors hover:border-primary/60"
      onClick={copy}
      type="button"
    >
      Use Code:
      <span className="font-heading text-xl font-bold tracking-wide text-gold-deep">
        {code}
      </span>
      {copied ? (
        <Check className="text-success" size={18} weight="bold" />
      ) : (
        <Copy
          className="text-primary/60 transition-colors group-hover:text-primary"
          size={18}
        />
      )}
    </button>
  );
}

/** One product the hero window can show, with its prices already formatted. */
export interface HeroFind {
  alt: string;
  category: string | null;
  id: string;
  image: string;
  mrp: string | null;
  name: string;
  price: string | null;
  slug: string;
}

/**
 * The hero's display window: one real product under a gold-rimmed arch, and
 * a row of portholes that swap which find stands in it. Every picture stays
 * mounted so a swap is a crossfade, not a fresh load.
 */
export function HeroWindow({ finds }: { finds: HeroFind[] }) {
  const [active, setActive] = useState(0);
  const shown = finds[active] ?? finds[0];

  return (
    <div className="luxe-hero-window-wrap">
      <Link
        aria-label={`${shown.name}${shown.price ? `, ${shown.price}` : ""}`}
        className="luxe-hero-window group"
        href={`/products/${shown.slug}`}
      >
        <span className="luxe-hero-window-stage">
          {finds.map((find, idx) => (
            <Image
              alt={idx === active ? find.alt : ""}
              className={`luxe-hero-window-img ${idx === active ? "is-active" : ""}`}
              fill
              key={find.id}
              priority={idx === 0}
              sizes="(max-width: 1024px) 80vw, 30vw"
              src={find.image}
            />
          ))}
        </span>

        <span aria-hidden className="luxe-hero-window-caption">
          {shown.category && (
            <span className="block text-xs text-[oklch(0.45_0.05_166)]">
              {shown.category}
            </span>
          )}
          <span className="mt-1 line-clamp-2 font-heading text-base leading-snug font-semibold text-[oklch(0.24_0.06_167)] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
            {shown.name}
          </span>
          {shown.price && (
            <span className="mt-2 flex items-baseline gap-2">
              <span className="text-lg font-bold text-[oklch(0.24_0.06_167)]">
                {shown.price}
              </span>
              {shown.mrp && (
                <span className="text-sm text-[oklch(0.5_0.03_166)] line-through">
                  {shown.mrp}
                </span>
              )}
            </span>
          )}
        </span>
      </Link>

      {finds.length > 1 && (
        <ul aria-label="Choose a product to show" className="luxe-hero-portholes">
          {finds.map((find, idx) => (
            <li key={find.id}>
              <button
                aria-label={`Show ${find.name}`}
                aria-pressed={idx === active}
                className="luxe-hero-porthole"
                onClick={() => setActive(idx)}
                type="button"
              >
                <Image
                  alt=""
                  className="object-contain p-1.5"
                  fill
                  sizes="4rem"
                  src={find.image}
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
