import { AmazonProductManager } from "@/components/admin/amazon/product-manager";
import { OrbitPageHeader } from "@/components/admin/orbit-page-header";
import { indiaDate } from "@/lib/amazon/parse";
import { listAmazonProducts, listVariantOptions } from "@/lib/amazon/store";
import { requireAdmin } from "@/lib/authz";

export const metadata = { title: "Amazon Products - Zencino Admin" };
export const dynamic = "force-dynamic";

export default async function AmazonProductsPage() {
  await requireAdmin();
  const [products, variants] = await Promise.all([
    listAmazonProducts(),
    listVariantOptions(),
  ]);
  return (
    <div className="space-y-8">
      <OrbitPageHeader
        description="Purchase price, packaging and profit for each Amazon SKU. Products from uploaded reports are added automatically."
        eyebrow="Amazon"
        title="Amazon Products"
      />
      <AmazonProductManager
        products={products}
        today={indiaDate(new Date())}
        variants={variants}
      />
    </div>
  );
}
