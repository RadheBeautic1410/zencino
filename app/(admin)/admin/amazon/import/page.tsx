import { ImportManager } from "@/components/admin/amazon/import-manager";
import { OrbitPageHeader } from "@/components/admin/orbit-page-header";
import { indiaDate } from "@/lib/amazon/parse";
import {
  listAdsReports,
  listAmazonExpenses,
  listAmazonImports,
  listOrdersReports,
} from "@/lib/amazon/store";
import { requireAdmin } from "@/lib/authz";

export const metadata = { title: "Amazon Import & Expenses - Zencino Admin" };
export const dynamic = "force-dynamic";

export default async function AmazonImportPage() {
  await requireAdmin();
  const [imports, ordersReports, adsReports, expenses] = await Promise.all([
    listAmazonImports(),
    listOrdersReports(),
    listAdsReports(),
    listAmazonExpenses(),
  ]);
  return (
    <div className="space-y-8">
      <OrbitPageHeader
        description="Upload Amazon's monthly reports and add costs they do not include."
        eyebrow="Amazon"
        title="Import & Expenses"
      />
      <ImportManager
        adsReports={adsReports}
        currentMonth={indiaDate(new Date()).slice(0, 7)}
        expenses={expenses}
        imports={imports}
        ordersReports={ordersReports}
      />
    </div>
  );
}
