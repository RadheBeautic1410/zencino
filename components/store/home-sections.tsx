import {
  ArrowRight,
  ArrowSquareOut,
  ArrowsClockwise,
  MagnifyingGlass,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from "@phosphor-icons/react/dist/ssr";
import Image from "next/image";
import Link from "next/link";
import { order, travel } from "@/components/store/motion";
import { RevealWords } from "@/components/store/reveal-words";
import { TestimonialRail } from "@/components/store/testimonial-rail";
import { WaveEdge, waveCutBottom } from "@/components/store/wave-edge";

/* ══ 1. How it works ════════════════════════════════════════════
   Four stages that hold for every product in the range. The copy
   restates the shipping policy rather than adding new promises. */

interface ShoppingStep {
  body: string;
  icon: typeof ShoppingBag;
  title: string;
}

const SHOPPING_STEPS: ShoppingStep[] = [
  {
    icon: MagnifyingGlass,
    title: "Find what you need",
    body: "Browse by category and check the features, size and price on each product page.",
  },
  {
    icon: ShoppingBag,
    title: "Order your way",
    body: "Check out here on zencino.com, or use the Buy on Amazon link where it is available.",
  },
  {
    icon: Package,
    title: "Dispatched with tracking",
    body: "In-stock website orders leave within 1 to 2 business days, with a tracking link by email.",
  },
  {
    icon: Truck,
    title: "Delivered to your door",
    body: "Metro delivery usually takes 3 to 5 business days, and other areas 5 to 7.",
  },
];

/** The tinted panel each stage draws around its icon. */
function StepPanel({ step }: { step: ShoppingStep }) {
  return (
    <>
      <span
        aria-hidden
        className="absolute inset-0 bg-linear-to-br from-primary-wash via-background to-gold-subtle"
      />
      <span
        aria-hidden
        className="absolute inset-0 hidden place-items-center text-gold/30 transition-transform sm:grid duration-700 ease-out group-hover:scale-105"
      >
        <step.icon className="coin-flip" size={52} weight="thin" />
      </span>
    </>
  );
}

export function HowItWorks() {
  return (
    <section
      className="grain relative overflow-clip border-y border-border/60 bg-primary-wash/40"
      id="process"
    >
      <div
        aria-hidden
        className="parallax pointer-events-none absolute -right-28 top-8 size-96 rounded-full bg-gold/10 blur-3xl"
        style={travel("2.5rem", "-2.5rem")}
      />

      <div className="relative mx-auto grid max-w-7xl gap-12 px-6 py-16 md:py-20 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-14">
        <div className="reveal-soft lg:pt-2">
          <p className="text-2xs font-bold uppercase tracking-eyebrow text-primary-soft">
            How it works
          </p>
          <h2 className="display mt-3 text-3xl text-foreground md:text-[2.5rem]">
            From browsing to your doorstep
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            Four simple steps, whichever product you choose and wherever you
            prefer to buy it.
          </p>
          <Link
            className="press-3d group sheen mt-8 inline-flex items-center gap-2.5 rounded-full bg-primary px-6 py-3.5 text-xs font-bold uppercase tracking-ui text-primary-foreground transition-all duration-300 hover:-translate-y-0.5"
            href="/products"
          >
            Start shopping
            <ArrowRight
              className="transition-transform duration-300 group-hover:translate-x-1.5"
              size={13}
              weight="bold"
            />
          </Link>
        </div>

        {/* Phones get a compact row per step (icon tile + copy); the tall
            picture cards only start at sm, where there is room for them. */}
        <ol className="grid gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 lg:gap-4">
          {SHOPPING_STEPS.map((step, idx) => (
            <li
              className="reveal-item relative grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-4 rounded-2xl border border-border/60 bg-background/80 p-4 shadow-xs sm:block sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
              key={step.title}
              style={order(idx)}
            >
              {/* The connector hangs off the item so it can cross the gutter
                  while the card below clips its own picture. */}
              {idx > 0 && (
                <span
                  aria-hidden
                  className="-left-4 absolute top-24 hidden text-muted-foreground/40 lg:block"
                >
                  <ArrowRight size={14} weight="bold" />
                </span>
              )}

              <p className="display hidden text-2xl text-muted-foreground/35 sm:block">
                {String(idx + 1).padStart(2, "0")}
              </p>

              <div className="tilt-3d card-3d group relative size-16 overflow-hidden rounded-xl border border-border/60 bg-primary-wash sm:mt-3 sm:aspect-4/3 sm:size-auto">
                <StepPanel step={step} />

                <span className="absolute inset-0 z-2 m-auto grid size-10 place-items-center rounded-lg bg-background/90 text-primary-soft shadow-xs sm:inset-auto sm:bottom-3 sm:left-3 sm:m-0 sm:size-8">
                  <step.icon className="size-5 sm:size-3.75" weight="light" />
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-2xs font-bold uppercase tracking-eyebrow text-primary-soft sm:hidden">
                  Step {String(idx + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-1 font-heading text-sm font-semibold text-foreground sm:mt-4">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:mt-2 sm:text-2xs">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ══ 2. The everyday band ═══════════════════════════════════════
   The page's dark anchor: the argument for the range, with the
   three numbers that support it. */

const EVERYDAY_STATS = [
  { label: "Happy customers", value: "20K+" },
  { label: "Average rating", value: "4.8★" },
  { label: "Day return window", value: "7" },
];

export function EverydayBand({ image }: { image?: string | null }) {
  return (
    <section className="relative text-primary">
      <WaveEdge side="top" />

      <div className="grain relative overflow-clip bg-primary text-primary-foreground">
        {/* Faded out before the band's ends, or the glow would stop dead where
          the flat-coloured waves take over. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            maskImage:
              "linear-gradient(transparent, #000 30%, #000 70%, transparent)",
          }}
        >
          <div
            className="parallax absolute -left-32 bottom-0 size-128 rounded-full bg-gold/10 blur-3xl"
            style={travel("3rem", "-3rem")}
          />
        </div>

        <div className="relative grid items-stretch lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col justify-center px-6 py-16 sm:px-10 md:py-20 lg:pr-14 lg:pl-[max(1.5rem,calc((100vw-80rem)/2+1.5rem))]">
            <p className="reveal-soft text-2xs font-bold uppercase tracking-eyebrow text-gold">
              Made for everyday homes
            </p>
            <h2 className="reveal-words display mt-4 text-3xl text-primary-foreground md:text-[2.5rem]">
              <RevealWords text="Small things, easier days" />
            </h2>
            <p className="reveal-soft mt-5 max-w-md text-sm leading-relaxed text-primary-foreground/75 md:text-base">
              The right product saves a little time every day, in the kitchen,
              at the desk and around the house.
            </p>

            <div className="reveal-soft mt-8" style={order(1)}>
              <Link
                className="press-3d press-3d-gold group sheen sheen-gold inline-flex w-fit items-center gap-2.5 rounded-full bg-primary-foreground px-6 py-3.5 text-xs font-bold uppercase tracking-ui text-primary transition-all duration-300 hover:-translate-y-0.5 hover:bg-gold hover:text-gold-foreground"
                href="/products"
              >
                Browse all products
                <ArrowRight
                  className="transition-transform duration-300 group-hover:translate-x-1.5"
                  size={13}
                  weight="bold"
                />
              </Link>
            </div>

            <dl className="mt-12 flex flex-wrap items-start gap-x-10 gap-y-6 border-t border-primary-foreground/15 pt-8">
              {EVERYDAY_STATS.map((stat, idx) => (
                <div
                  className="reveal-item"
                  key={stat.label}
                  style={order(idx)}
                >
                  <dt className="sr-only">{stat.label}</dt>
                  <dd>
                    <span className="display block text-2xl text-primary-foreground">
                      {stat.value}
                    </span>
                    <span className="mt-1.5 block text-2xs text-primary-foreground/60">
                      {stat.label}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div
            className="reveal-media relative min-h-72 overflow-clip lg:min-h-112"
            style={waveCutBottom}
          >
            {image ? (
              <div className="scroll-tilt absolute inset-0">
                <Image
                  alt=""
                  className="object-cover"
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  src={image}
                />
              </div>
            ) : (
              <span
                aria-hidden
                className="absolute inset-0 bg-linear-to-br from-primary-foreground/10 via-gold/10 to-transparent"
              />
            )}

            {/* The seal in the corner, the way a maker's mark sits on a print. */}
            <span className="absolute top-8 right-8 hidden size-28 flex-col items-center justify-center gap-1.5 rounded-full bg-primary/70 p-4 text-center backdrop-blur-sm md:flex">
              <span className="text-3xs font-semibold leading-tight text-primary-foreground/85">
                Useful finds for your home
              </span>
              <ArrowRight className="text-gold" size={13} weight="bold" />
            </span>
          </div>
        </div>
      </div>

      <WaveEdge side="bottom" />
    </section>
  );
}

/* ══ 3. Why choose Zencino ══════════════════════════════════════ */

const REASONS = [
  {
    icon: Truck,
    title: "Free delivery above ₹999",
    body: "Pan-India delivery with tracking.",
  },
  {
    icon: ArrowsClockwise,
    title: "7-day returns",
    body: "For unused items in their original packaging.",
  },
  {
    icon: ShieldCheck,
    title: "Damaged in transit?",
    body: "Free replacement when reported within 48 hours.",
  },
  {
    icon: ArrowSquareOut,
    title: "Direct or on Amazon",
    body: "Buy here, or on Amazon India where available.",
  },
];

export function WhyZencino() {
  return (
    <section className="relative">
      <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-16 md:py-20 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-14">
        <div className="reveal-soft lg:pt-4">
          <p className="text-2xs font-bold uppercase tracking-eyebrow text-primary-soft">
            Why choose Zencino
          </p>
          <h2 className="display mt-3 text-3xl text-foreground md:text-[2.5rem]">
            Shopping made simple
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            Clear policies, tracked delivery and two ways to buy, across the
            whole range.
          </p>
        </div>

        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {REASONS.map((reason, idx) => (
            <li className="reveal-item" key={reason.title} style={order(idx)}>
              <div className="tilt-3d card-3d group h-full rounded-2xl border border-border bg-card p-6 hover:border-gold/45">
                {/* Directly inside the 3D card, half the turning icon would
                    pass behind the card's face and disappear. */}
                <span className="block w-fit">
                  <reason.icon
                    className="coin-flip text-primary-soft"
                    size={22}
                    weight="light"
                  />
                </span>
                <h3 className="mt-5 font-heading text-sm font-semibold leading-snug text-foreground">
                  {reason.title}
                </h3>
                <p className="mt-2 text-2xs leading-relaxed text-muted-foreground">
                  {reason.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ══ 4. Testimonials ════════════════════════════════════════════ */

export interface Testimonial {
  author: string;
  id: string;
  image?: string | null;
  quote: string;
  rating: number;
}

export function Testimonials({ items }: { items: Testimonial[] }) {
  if (items.length === 0) {
    return null;
  }

  const average =
    items.reduce((sum, item) => sum + item.rating, 0) / items.length;

  return (
    <section className="mx-auto max-w-7xl px-6 py-16 md:py-20">
      <TestimonialRail average={average} items={items} />
    </section>
  );
}

/* ══ 5. Questions asked before ordering ═════════════════════════ */

export function HomeFaq({ items }: { items: Array<{ a: string; q: string }> }) {
  if (items.length === 0) {
    return null;
  }

  return (
    <section className="relative text-primary">
      <WaveEdge side="top" />

      <div className="grain relative overflow-clip bg-primary text-primary-foreground">
        {/* Light from above, the way it falls through the material. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(52% 56% at 50% 0%, color-mix(in oklch, var(--gold) 14%, transparent), transparent 72%)",
          }}
        />

        <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-16 md:py-20 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-14">
          <div className="reveal-soft lg:pt-4">
            <p className="text-2xs font-bold uppercase tracking-eyebrow text-gold">
              Questions, answered
            </p>
            <h2 className="display mt-3 text-3xl text-primary-foreground md:text-[2.5rem]">
              Frequently asked questions
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-primary-foreground/75">
              Everything you need to know about our products, shipping and
              returns.
            </p>
            <Link
              className="press-3d press-3d-gold group sheen sheen-gold mt-8 inline-flex items-center gap-2.5 rounded-full bg-primary-foreground px-6 py-3.5 text-xs font-bold uppercase tracking-ui text-primary transition-all duration-300 hover:-translate-y-0.5 hover:bg-gold hover:text-gold-foreground"
              href="/faq"
            >
              View all FAQs
              <ArrowRight
                className="transition-transform duration-300 group-hover:translate-x-1.5"
                size={13}
                weight="bold"
              />
            </Link>
          </div>

          {/* `details` keeps the accordion working without a line of JavaScript. */}
          <div className="reveal-soft divide-y divide-primary-foreground/12 overflow-hidden rounded-2xl border border-primary-foreground/15 bg-primary-foreground/5 backdrop-blur-sm">
            {items.map((item) => (
              <details className="group px-5 py-4 sm:px-6" key={item.q}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-sm font-medium text-primary-foreground transition-colors hover:text-gold">
                  {item.q}
                  <Plus
                    className="shrink-0 text-primary-foreground/55 transition-transform duration-300 group-open:rotate-45 group-hover:text-gold"
                    size={15}
                    weight="bold"
                  />
                </summary>
                <p className="mt-3 max-w-2xl text-xs leading-relaxed text-primary-foreground/70">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>

      <WaveEdge side="bottom" />
    </section>
  );
}

/* ══ 6. Closing invitation ══════════════════════════════════════ */

export function ClosingInvitation({ image }: { image?: string | null }) {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0">
        {image ? (
          <Image
            alt=""
            className="object-cover"
            fill
            sizes="100vw"
            src={image}
          />
        ) : (
          <span
            aria-hidden
            className="absolute inset-0 bg-linear-to-br from-primary-wash via-background to-gold-subtle"
          />
        )}
        {/* The type has to hold over whatever photograph is dropped in, and
            solid ground at the top lets the picture start without a ruled line
            under the wave above it. */}
        <span
          aria-hidden
          className="absolute inset-0 backdrop-blur-[1px]"
          style={{
            background:
              "linear-gradient(to bottom, var(--page), color-mix(in oklch, var(--page) 72%, transparent) 10rem, color-mix(in oklch, var(--page) 72%, transparent) 72%, var(--page))",
          }}
        />
      </div>

      <div className="relative mx-auto max-w-2xl px-6 py-20 text-center md:py-28">
        <p className="reveal-soft text-2xs font-bold uppercase tracking-eyebrow text-primary-soft">
          Keep exploring
        </p>
        <h2 className="reveal-words display mt-4 text-3xl text-foreground md:text-[2.75rem]">
          <RevealWords text="Find something useful today." />
        </h2>
        <p className="reveal-soft mx-auto mt-5 max-w-md text-sm leading-relaxed text-muted-foreground">
          Browse home and kitchen essentials, stationery, toys and more.
        </p>
        <div className="reveal-soft mt-9" style={order(1)}>
          <Link
            className="press-3d group sheen inline-flex items-center gap-2.5 rounded-full bg-primary px-8 py-4 text-xs font-bold uppercase tracking-ui text-primary-foreground transition-all duration-300 hover:-translate-y-0.5"
            href="/products"
          >
            Shop all products
            <ArrowRight
              className="transition-transform duration-300 group-hover:translate-x-1.5"
              size={13}
              weight="bold"
            />
          </Link>
        </div>
      </div>
    </section>
  );
}
