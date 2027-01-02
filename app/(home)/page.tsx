import type { Metadata } from "next";
import {
  Bestsellers,
  CategoryGrid,
  HomeHero,
  PromiseStrip,
  ToysSpotlight,
  TwoWaysToBuy,
} from "@/components/store/home-redesign";
import { StoreShell } from "@/components/store/store-shell";
import {
  getStorefrontCategoryTiles,
  getStorefrontProducts,
} from "@/lib/catalog/storefront";
import {
  getPublishedContent,
  type HomepageContentData,
} from "@/lib/commerce/content";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: {
    absolute: "Zencino — Home, Kitchen & Everyday Essentials Online in India",
  },
  description:
    "Useful products for the home, kitchen, desk and kids. Shop direct with Zencino or through verified Amazon India listings, with delivery across India.",
};

export default async function HomePage() {
  const [
    categoryTiles,
    { products: latestProducts },
    { products: toyProducts },
    { data: heroContent },
  ] = await Promise.all([
    // Top level only — sub-categories belong on their parent's page.
    getStorefrontCategoryTiles(),
    getStorefrontProducts({ pageSize: 12 }),
    getStorefrontProducts({ categorySlug: "toys", pageSize: 1 }),
    getPublishedContent<HomepageContentData>("home", "homepage"),
  ]);

  return (
    <StoreShell>
      <HomeHero content={heroContent} products={latestProducts} />
      <PromiseStrip />
      <CategoryGrid categories={categoryTiles} />
      <Bestsellers products={latestProducts.slice(0, 8)} />
      <TwoWaysToBuy />
      <ToysSpotlight image={toyProducts[0]?.primaryImage} />
      <div className="h-16 lg:h-24" />
    </StoreShell>
  );
}
