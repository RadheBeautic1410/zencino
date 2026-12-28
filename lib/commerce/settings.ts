import { eq } from "drizzle-orm";
import { SELLER_INFO } from "@/config/platform";
import { storeSettings } from "@/db/schema/settings";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";

export interface StoreProfileConfig {
  checkoutEnabled: boolean;
  cin: string;
  dispatchPromise: string;
  gstin: string;
  legalEntityName: string;
  pan: string;
  registeredAddress: string;
  storeName: string;
  supportEmail: string;
  supportHours: string;
  supportPhone: string;
}

export const DEFAULT_STORE_CONFIG: StoreProfileConfig = {
  storeName: "Zencino",
  legalEntityName: SELLER_INFO.legalName,
  gstin: SELLER_INFO.gstin,
  // Characters 3 to 12 of a GSTIN are the holder's PAN
  pan: SELLER_INFO.gstin.slice(2, 12),
  // A proprietorship has no CIN
  cin: "",
  registeredAddress: `${SELLER_INFO.addressLine1}, ${SELLER_INFO.addressLine2}, ${SELLER_INFO.city}, ${SELLER_INFO.state} ${SELLER_INFO.pincode}, ${SELLER_INFO.country}`,
  supportEmail: SELLER_INFO.supportEmail,
  supportPhone: SELLER_INFO.supportPhone,
  supportHours: "Mon–Fri, 10:00 AM – 6:00 PM IST",
  dispatchPromise:
    "Orders dispatched within 24-48 business hours via insured express courier networks.",
  checkoutEnabled: true,
};

export async function getStoreProfileConfig(): Promise<StoreProfileConfig> {
  try {
    const [row] = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.key, "store_profile"))
      .limit(1);

    if (row?.value) {
      return {
        ...DEFAULT_STORE_CONFIG,
        ...(row.value as unknown as Partial<StoreProfileConfig>),
      };
    }
  } catch (error) {
    console.error("[settings] error loading store profile config:", error);
  }

  return DEFAULT_STORE_CONFIG;
}

export async function updateStoreProfileConfig(input: {
  config: Partial<StoreProfileConfig>;
  actorId?: string;
  actorEmail?: string;
}): Promise<StoreProfileConfig> {
  const current = await getStoreProfileConfig();
  const updatedConfig: StoreProfileConfig = {
    ...current,
    ...input.config,
  };

  const now = new Date();
  await db
    .insert(storeSettings)
    .values({
      key: "store_profile",
      value: updatedConfig as unknown as Record<string, unknown>,
      updatedBy: input.actorId ?? null,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: {
        value: updatedConfig as unknown as Record<string, unknown>,
        updatedBy: input.actorId ?? null,
        updatedAt: now,
      },
    });

  await audit({
    action: "settings.store_profile_updated",
    actorId: input.actorId,
    actorEmail: input.actorEmail,
    entityType: "store_settings",
    entityId: "store_profile",
    description: "Updated store profile and business information",
    metadata: {
      checkoutEnabled: updatedConfig.checkoutEnabled,
      legalEntityName: updatedConfig.legalEntityName,
    },
  });

  return updatedConfig;
}
