"use client";

import type { Icon } from "@phosphor-icons/react";
import {
  ArrowRight,
  CaretDown,
  FacebookLogo,
  Heart,
  InstagramLogo,
  List,
  MagnifyingGlass,
  PinterestLogo,
  ShoppingCart,
  User,
  WhatsappLogoIcon,
  X,
  XLogo,
  YoutubeLogo,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { getCartCountAction } from "@/app/actions/cart";
import { BrandLogo } from "@/components/brand-logo";
import { CampaignTracker } from "@/components/store/campaign-tracker";
import { CART_UPDATED_EVENT } from "@/components/store/cart-events";
import { DepthPointer } from "@/components/store/depth-pointer";
import { FirebaseAnalytics } from "@/components/store/firebase-analytics";
import { MetaPixel } from "@/components/store/meta-pixel";
import { NewsletterSignup } from "@/components/store/newsletter-signup";
import { ScrollMotion } from "@/components/store/scroll-motion";
import { WaveEdge } from "@/components/store/wave-edge";
import { SELLER_INFO, SOCIAL_LINKS, WHATSAPP_NUMBER } from "@/config/platform";

/** Mega menu columns, shared by the desktop panel and the mobile drawer. */
const MEGA_GROUPS = [
  {
    title: "Home",
    links: [
      { href: "/categories/home-kitchen", label: "Home & Kitchen" },
      { href: "/categories/kitchen-dining", label: "Kitchen & Dining" },
      {
        href: "/categories/storage-organization",
        label: "Storage & Organization",
      },
    ],
  },
  {
    title: "Work & study",
    links: [
      { href: "/categories/stationery-office", label: "Stationery & Office" },
      { href: "/categories/desk-accessories", label: "Desk Accessories" },
    ],
  },
  {
    title: "Kids & family",
    links: [
      { href: "/categories/toys", label: "Toys" },
      { href: "/categories/baby-care", label: "Baby Care" },
      { href: "/categories/pet-care", label: "Pet Care" },
    ],
  },
  {
    title: "Care & travel",
    links: [
      {
        href: "/categories/beauty-personal-care",
        label: "Beauty & Personal Care",
      },
      { href: "/categories/health-fitness", label: "Health & Fitness" },
      { href: "/categories/car-travel", label: "Car & Travel" },
    ],
  },
] as const;

/** Links beside "Shop" in the one-row header; the last hides below xl. */
const TOP_LINKS = [
  { href: "/categories/toys", label: "Toys" },
  { href: "/categories/home-kitchen", label: "Home & Kitchen" },
  {
    href: "/categories/desk-accessories",
    label: "Desk Accessories",
    wide: true,
  },
];

/** The published lines. One entry today; the menu grows with the catalog. */
const COLLECTION_LINKS = [
  {
    hint: "The signature diamond-polished line",
    href: "/collections/acrylic-essentials",
    label: "Acrylic Essentials",
  },
  {
    hint: "Everything currently in stock",
    href: "/products",
    label: "Browse everything",
  },
];

/** Flat links sitting to the right of the two menus. */
const NAV_LINKS = [
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/#process", label: "How It Works" },
  { href: "/faq", label: "FAQs" },
];

/** Session flag so a dismissed announcement stays dismissed. */
const NOTICE_KEY = "zencino:notice-dismissed";

/** The three navigational footer columns, between brand and newsletter. */
const FOOTER_COLUMNS = [
  {
    title: "Shop",
    links: [
      { href: "/products", label: "All Products" },
      { href: "/categories/home-kitchen", label: "Home & Kitchen" },
      { href: "/categories/stationery-office", label: "Stationery & Office" },
      {
        href: "/categories/storage-organization",
        label: "Storage & Organization",
      },
      { href: "/collections/acrylic-essentials", label: "Acrylic Essentials" },
    ],
  },
  {
    title: "Quick Links",
    links: [
      { href: "/about", label: "About Us" },
      { href: "/blog", label: "Blog" },
      { href: "/#process", label: "How It Works" },
      { href: "/faq", label: "FAQs" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Customer Care",
    links: [
      { href: "/policies/shipping", label: "Shipping Policy" },
      { href: "/policies/returns", label: "Return & Replacement" },
      { href: "/track-order", label: "Track Your Order" },
      { href: "/policies/terms", label: "Terms & Conditions" },
      { href: "/policies/privacy", label: "Privacy Policy" },
    ],
  },
] as const;

/** Keyed by the label in `SOCIAL_LINKS`, so config drives what renders. */
const SOCIAL_ICONS: Record<string, Icon> = {
  Facebook: FacebookLogo,
  Instagram: InstagramLogo,
  Pinterest: PinterestLogo,
  X: XLogo,
  YouTube: YoutubeLogo,
};

export function StoreShell({
  children,
  tone = "default",
}: {
  children: ReactNode;
  /** `luxe` gives the homepage its dark emerald header with a gold Home pill. */
  tone?: "default" | "luxe";
}) {
  const luxe = tone === "luxe";
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const megaCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const megaHoverAt = useRef(0);
  const [noticeOpen, setNoticeOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const desktopSearchRef = useRef<HTMLInputElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [chromeHeight, setChromeHeight] = useState<number | null>(null);
  const [headerHeight, setHeaderHeight] = useState<number | null>(null);
  const [cartCount, setCartCount] = useState(0);

  // Bag badge: load the count once, then follow add/update/remove events.
  useEffect(() => {
    let cancelled = false;
    getCartCountAction().then((count) => {
      if (!cancelled) {
        setCartCount(count);
      }
    });
    const onCartUpdated = (event: Event) => {
      setCartCount((event as CustomEvent<number>).detail);
    };
    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
    };
  }, []);

  // Escape closes whichever layer is open; Ctrl/Cmd+K jumps to the field.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setMobileSearchOpen(false);
        setMegaOpen(false);
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (desktopSearchRef.current?.offsetParent) {
          desktopSearchRef.current.focus();
        } else {
          setMobileSearchOpen(true);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // A new page closes the mega menu.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs on navigation only
  useEffect(() => {
    setMegaOpen(false);
  }, [pathname]);

  // The search panel on phones is worthless without focus landing in it.
  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  // Pointer can cross the gap between "Shop" and the panel without it closing.
  const openMega = () => {
    if (megaCloseTimer.current) {
      clearTimeout(megaCloseTimer.current);
    }
    if (!megaOpen) {
      megaHoverAt.current = Date.now();
    }
    setMegaOpen(true);
  };
  const closeMegaSoon = () => {
    megaCloseTimer.current = setTimeout(() => setMegaOpen(false), 160);
  };

  // Every page mounts its own shell, so the dismissal has to outlive it.
  useEffect(() => {
    try {
      if (sessionStorage.getItem(NOTICE_KEY) === "1") {
        setNoticeOpen(false);
      }
    } catch {
      // Private mode or blocked storage: the notice simply stays.
    }
  }, []);

  // Published so a section can fill exactly the screen left below the chrome
  // (the hero does). Two states are skipped rather than measured: past the top
  // of the page the header is mid-tighten, and an open mobile panel sits inside
  // the header, so either reading would be of something taller than the chrome.
  useEffect(() => {
    const measure = () => {
      if (window.scrollY > 4 || mobileMenuOpen) {
        return;
      }
      const notice = noticeOpen ? (noticeRef.current?.offsetHeight ?? 0) : 0;
      const header = headerRef.current?.offsetHeight ?? 0;
      setChromeHeight(notice + header);
      setHeaderHeight(header);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [mobileMenuOpen, noticeOpen]);

  const dismissNotice = () => {
    setNoticeOpen(false);
    try {
      sessionStorage.setItem(NOTICE_KEY, "1");
    } catch {
      // Nothing to persist to; the notice returns on the next page.
    }
  };

  const closeAll = () => {
    setMobileMenuOpen(false);
    setMobileSearchOpen(false);
    setMegaOpen(false);
  };

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (!query) {
      return;
    }
    router.push(`/search?q=${encodeURIComponent(query)}`);
    closeAll();
  };

  return (
    <div
      className="flex min-h-screen flex-col bg-page text-foreground"
      style={
        chromeHeight === null
          ? undefined
          : ({
              "--chrome-h": `${chromeHeight}px`,
              "--header-h": `${headerHeight ?? 0}px`,
            } as CSSProperties)
      }
    >
      <CampaignTracker />
      <DepthPointer />
      <FirebaseAnalytics />
      <MetaPixel />
      <ScrollMotion />
      <a
        className="sr-only bg-primary font-semibold text-primary-foreground focus:not-sr-only focus:block focus:p-4"
        href="#main-content"
      >
        Skip to content
      </a>

      {noticeOpen && (
        <div
          className={`relative bg-primary text-primary-foreground ${
            luxe ? "luxe-notice" : ""
          }`}
          ref={noticeRef}
        >
          <div className="mx-auto flex max-w-7xl items-center justify-center gap-2.5 px-12 py-2 text-center text-2xs tracking-wide">
            <span className="inline-flex size-1.5 shrink-0 animate-pulse rounded-full bg-gold" />
            <span>
              Free delivery on orders above ₹999
              <span className="hidden sm:inline">
                {" "}
                <span className="text-gold">·</span> Direct orders ship within
                24 hours <span className="text-gold">·</span> Also on Amazon
                Prime
              </span>
            </span>
          </div>
          <button
            aria-label="Dismiss announcement"
            className="-translate-y-1/2 absolute top-1/2 right-3 rounded-full p-1.5 text-primary-foreground/60 transition-colors hover:bg-primary-foreground/10 hover:text-primary-foreground"
            onClick={dismissNotice}
            type="button"
          >
            <X size={13} weight="bold" />
          </button>
        </div>
      )}

      <header
        className={`header-settle sticky top-0 z-50 border-b border-border bg-background ${
          luxe ? "luxe-header" : ""
        }`}
        data-menu-open={mobileMenuOpen || undefined}
        ref={headerRef}
      >
        {/* Reading progress — scroll-linked in CSS, inert where unsupported */}
        <span
          aria-hidden
          className="scroll-progress absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-linear-to-r from-primary via-gold to-primary"
        />

        <div className="mx-auto flex max-w-7xl items-center gap-1 px-3 py-2 sm:px-6 lg:gap-2 lg:px-10 lg:py-3.5">
          <button
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="-ml-1 grid size-11 place-items-center rounded-full text-foreground transition-colors hover:bg-muted/70 lg:hidden"
            onClick={() => {
              setMobileMenuOpen(!mobileMenuOpen);
              setMobileSearchOpen(false);
            }}
            type="button"
          >
            {mobileMenuOpen ? (
              <X size={20} weight="bold" />
            ) : (
              <List size={20} weight="bold" />
            )}
          </button>

          <Link className="mr-2 shrink-0 lg:mr-5" href="/">
            <BrandLogo className="h-6 sm:h-7" onDark={luxe} priority />
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-0.5 lg:flex"
          >
            {/* No relative wrapper: the panel spans the whole header. */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: hover only opens the panel early; the Shop button is the keyboard control */}
            {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above */}
            <div onMouseEnter={openMega} onMouseLeave={closeMegaSoon}>
              <button
                aria-controls="mega-menu"
                aria-expanded={megaOpen}
                className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                  megaOpen
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-primary-wash"
                }`}
                onClick={() =>
                  // A click just after hover opened it should not shut it.
                  setMegaOpen(
                    Date.now() - megaHoverAt.current < 500 ? true : !megaOpen
                  )
                }
                type="button"
              >
                <List size={16} weight="bold" />
                Shop
                <CaretDown
                  className={`transition-transform duration-200 ${megaOpen ? "rotate-180" : ""}`}
                  size={11}
                  weight="bold"
                />
              </button>

              {megaOpen && (
                <div
                  className="absolute inset-x-0 top-full border-b border-border bg-background shadow-[0_24px_48px_-24px_oklch(0.26_0.065_168/0.35)]"
                  id="mega-menu"
                >
                  <div className="mx-auto grid max-w-7xl grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.25fr)] gap-8 px-10 py-8">
                    {MEGA_GROUPS.map((group) => (
                      <div key={group.title}>
                        <p className="text-xs font-bold tracking-[0.08em] text-muted-foreground uppercase">
                          {group.title}
                        </p>
                        <ul className="mt-3 space-y-0.5">
                          {group.links.map((link) => (
                            <li key={link.href}>
                              <Link
                                className={`-mx-3 flex min-h-10 items-center rounded-xl px-3 text-[0.9375rem] font-medium transition-colors ${
                                  pathname === link.href
                                    ? "bg-primary-wash text-primary"
                                    : "text-foreground hover:bg-primary-wash hover:text-primary"
                                }`}
                                href={link.href}
                                onClick={closeAll}
                              >
                                {link.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    <div className="flex flex-col gap-3">
                      <Link
                        className="group flex flex-1 flex-col justify-between gap-4 rounded-3xl bg-primary p-5 text-primary-foreground"
                        href="/products"
                        onClick={closeAll}
                      >
                        <span className="grid size-10 place-items-center rounded-xl bg-gold text-gold-foreground">
                          <ArrowRight size={18} weight="bold" />
                        </span>
                        <span>
                          <span className="block font-heading text-xl font-semibold">
                            Shop all products
                          </span>
                          <span className="mt-1 block text-sm text-primary-foreground/75">
                            Every category in one place
                          </span>
                        </span>
                      </Link>
                      {COLLECTION_LINKS.filter(
                        (c) => c.href !== "/products"
                      ).map((collection) => (
                        <Link
                          className="flex items-center justify-between gap-3 rounded-2xl bg-gold-subtle px-4 py-3 text-sm font-semibold text-gold-foreground hover:bg-gold-subtle/70"
                          href={collection.href}
                          key={collection.href}
                          onClick={closeAll}
                        >
                          {collection.label}
                          <ArrowRight size={14} weight="bold" />
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {TOP_LINKS.map((link) => (
              <Link
                className={`h-11 shrink-0 items-center rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  link.wide ? "hidden xl:flex" : "flex"
                } ${
                  pathname === link.href
                    ? "bg-primary-wash text-primary"
                    : "text-foreground/85 hover:bg-primary-wash hover:text-primary"
                }`}
                href={link.href}
                key={link.href}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* A real field on desktop: search is the shop's main way in. */}
          <form
            className="relative ml-auto hidden w-full max-w-sm min-w-48 lg:block xl:max-w-md"
            onSubmit={handleSearch}
          >
            <MagnifyingGlass
              className="-translate-y-1/2 absolute top-1/2 left-4 text-muted-foreground"
              size={17}
            />
            <input
              aria-label="Search products"
              className="h-11 w-full rounded-full border border-border bg-muted/60 pr-4 pl-10.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-background focus:outline-none focus:ring-4 focus:ring-primary/8"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search products…"
              ref={desktopSearchRef}
              type="search"
              value={searchQuery}
            />
          </form>

          <div className="ml-auto flex items-center gap-0.5 lg:ml-2 lg:gap-1.5">
            <button
              aria-expanded={mobileSearchOpen}
              aria-label="Search products"
              className="grid size-11 place-items-center rounded-full text-foreground transition-colors hover:bg-muted/70 lg:hidden"
              onClick={() => {
                setMobileSearchOpen(!mobileSearchOpen);
                setMobileMenuOpen(false);
              }}
              type="button"
            >
              <MagnifyingGlass size={20} weight="bold" />
            </button>

            <Link
              aria-label="Customer account"
              className="flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold whitespace-nowrap text-foreground transition-colors hover:bg-muted/70 xl:px-3.5"
              href="/account"
              title="Customer account"
            >
              <User size={20} />
              <span className="hidden xl:inline">Account</span>
            </Link>

            <Link
              aria-label={
                cartCount > 0
                  ? `Shopping bag, ${cartCount} ${cartCount === 1 ? "item" : "items"}`
                  : "Shopping bag"
              }
              className="relative inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-gold whitespace-nowrap px-3 text-sm font-bold text-gold-foreground transition-colors hover:bg-gold/90 sm:px-4.5"
              href="/cart"
              title="Shopping bag"
            >
              <ShoppingCart size={19} weight="bold" />
              <span className="hidden sm:inline">
                Bag
                {cartCount > 0
                  ? ` · ${cartCount > 99 ? "99+" : cartCount}`
                  : ""}
              </span>
              {cartCount > 0 && (
                <span
                  aria-hidden="true"
                  className="-top-1 -right-1 absolute grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-2xs leading-none font-bold text-primary-foreground sm:hidden"
                >
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        {mobileSearchOpen && (
          <form
            className="relative border-t border-border/60 px-4 py-3 sm:px-6 lg:hidden"
            onSubmit={handleSearch}
          >
            <MagnifyingGlass
              className="-translate-y-1/2 absolute top-1/2 left-8 text-muted-foreground sm:left-10"
              size={18}
            />
            <input
              aria-label="Search products"
              className="h-11.5 w-full rounded-full border border-border bg-muted/60 pr-4 pl-11 text-[0.9375rem] text-foreground placeholder:text-muted-foreground focus:border-primary/40 focus:bg-background focus:outline-none"
              enterKeyHint="search"
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search toys, kitchen tools…"
              ref={mobileSearchRef}
              type="search"
              value={searchQuery}
            />
          </form>
        )}

        {mobileMenuOpen && (
          <div className="animate-in fade-in slide-in-from-top-2 max-h-[calc(100vh-8rem)] overflow-y-auto border-t border-border/60 bg-background/97 px-6 py-6 backdrop-blur-xl duration-300 lg:hidden">
            <Link
              className="mb-6 flex items-center justify-between rounded-2xl bg-primary px-5 py-4 text-primary-foreground"
              href="/products"
              onClick={closeAll}
            >
              <span className="font-heading text-lg font-semibold">
                Shop all products
              </span>
              <ArrowRight size={16} weight="bold" />
            </Link>
            {MEGA_GROUPS.map((group) => (
              <div className="mb-5" key={group.title}>
                <p className="text-2xs font-bold tracking-eyebrow text-muted-foreground uppercase">
                  {group.title}
                </p>
                <nav
                  aria-label={group.title}
                  className="mt-2 flex flex-wrap gap-2"
                >
                  {group.links.map((link) => (
                    <Link
                      className="rounded-full border border-border bg-card px-3.5 py-2.5 text-sm font-medium text-foreground hover:bg-primary-wash"
                      href={link.href}
                      key={link.href}
                      onClick={closeAll}
                    >
                      {link.label}
                    </Link>
                  ))}
                </nav>
              </div>
            ))}

            <div className="grid grid-cols-2 gap-2">
              {NAV_LINKS.map((link) => (
                <Link
                  className="rounded-xl border border-border/70 px-4 py-3 text-xs font-semibold text-foreground/80 transition-colors hover:bg-muted/60"
                  href={link.href}
                  key={link.href}
                  onClick={closeAll}
                >
                  {link.label}
                </Link>
              ))}
              <Link
                className="rounded-xl border border-border/70 px-4 py-3 text-xs font-semibold text-foreground/80 transition-colors hover:bg-muted/60"
                href="/track-order"
                onClick={closeAll}
              >
                Track order
              </Link>
              <Link
                className="rounded-xl border border-border/70 px-4 py-3 text-xs font-semibold text-foreground/80 transition-colors hover:bg-muted/60"
                href="/account"
                onClick={closeAll}
              >
                Account
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className={`flex-1 ${luxe ? "luxe-main" : ""}`} id="main-content">
        {children}
      </main>

      {/* The last page section hands off to the footer on the same curve the
          dark bands above use, rather than a ruled line. */}
      <WaveEdge className="text-primary" side="top" />

      {/* One deep evergreen band: brand, three link columns, the newsletter,
          and a base bar that carries the legal line. */}
      <footer className="grain relative overflow-hidden bg-primary text-primary-foreground">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-32 top-0 size-120 rounded-full bg-gold/8 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-6 pt-16 pb-28 sm:pb-8">
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-12">
            <div className="col-span-2 space-y-6 sm:col-span-1 lg:col-span-4">
              <Link className="inline-block" href="/">
                <BrandLogo className="h-6 sm:h-7" onDark />
              </Link>

              <p className="max-w-xs text-xs leading-relaxed text-primary-foreground/65">
                Useful products for the home, kitchen, desk and kids, delivered
                across India.
              </p>

              <ul className="flex items-center gap-2.5">
                {SOCIAL_LINKS.map((social) => {
                  const SocialIcon = SOCIAL_ICONS[social.label];
                  // A label added to config without a matching icon is skipped
                  // rather than crashing the whole footer.
                  if (!SocialIcon) {
                    return null;
                  }
                  return (
                    <li key={social.href}>
                      <a
                        className="inline-flex size-8 items-center justify-center rounded-full border border-primary-foreground/20 text-primary-foreground/75 transition-all duration-300 hover:-translate-y-0.5 hover:border-gold/60 hover:text-gold"
                        href={social.href}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        <span className="sr-only">{social.label}</span>
                        <SocialIcon size={14} weight="fill" />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            {FOOTER_COLUMNS.map((column) => (
              <div className="lg:col-span-2" key={column.title}>
                <h4 className="text-xs font-semibold text-primary-foreground">
                  {column.title}
                </h4>
                <ul className="mt-4 space-y-2.5 text-xs text-primary-foreground/65">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        className="link-underline transition-colors hover:text-primary-foreground"
                        href={link.href}
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <div className="col-span-2 lg:col-span-2">
              <h4 className="text-xs font-semibold text-primary-foreground">
                Join our newsletter
              </h4>
              <p className="mt-4 mb-4 text-xs leading-relaxed text-primary-foreground/65">
                Get updates on new arrivals and exclusive offers.
              </p>
              <NewsletterSignup />
            </div>
          </div>

          <div className="mt-14 flex flex-col items-center gap-4 border-t border-primary-foreground/12 pt-7 md:flex-row md:justify-between">
            <p className="text-2xs text-primary-foreground/55">
              © {new Date().getFullYear()} Zencino. All rights reserved.
            </p>
            <p className="flex items-center gap-1.5 text-2xs text-primary-foreground/55">
              Made with
              <Heart className="text-gold" size={11} weight="fill" />
              in India
            </p>
          </div>

          <p className="mt-5 text-center text-3xs leading-relaxed text-primary-foreground/35 md:text-left">
            {SELLER_INFO.legalName} · GSTIN {SELLER_INFO.gstin} ·{" "}
            {SELLER_INFO.addressLine1}, {SELLER_INFO.city}, {SELLER_INFO.state}{" "}
            {SELLER_INFO.pincode}
          </p>
        </div>
      </footer>

      {/* Floating chat button, pinned bottom-right on every storefront page. */}
      <a
        aria-label="Chat with us on WhatsApp"
        className="whatsapp-fab fixed right-4 bottom-4 z-40 grid size-12 place-items-center sm:right-5 sm:bottom-5 sm:size-14 rounded-full bg-[#25D366] text-white shadow-lg transition-transform duration-300 hover:-translate-y-0.5 hover:scale-105 hover:shadow-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/40"
        href={`https://wa.me/${WHATSAPP_NUMBER}`}
        rel="noopener noreferrer"
        target="_blank"
        title="Chat with us on WhatsApp"
      >
        <WhatsappLogoIcon size={30} weight="fill" />
      </a>
    </div>
  );
}
