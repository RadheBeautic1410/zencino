export const PRODUCT_NAME = "Zencino";
export const PRODUCT_DESCRIPTION =
  "Shop Zencino home, kitchen, and everyday essentials.";
export const LOGO_PATH = "/logo.png";
export const LOGO_LIGHT_PATH = "/logo-light.png";
export const BRAND_MARK_PATH = "/brand-mark.png";

export const ADMIN_ROLE = "admin";
export const USER_ROLE = "user";

export const SELLER_INFO = {
  legalName: "Zencino Retail Solutions Pvt. Ltd.",
  tradeName: "Zencino",
  addressLine1: "Unit 402, Spectrum Tower, Mindspace",
  addressLine2: "Malad West",
  city: "Mumbai",
  state: "Maharashtra",
  stateCode: "27",
  pincode: "400064",
  country: "India",
  gstin: "27AAACZ1234A1Z5",
  pan: "AAACZ1234A",
  cin: "U52100MH2025PTC123456",
  supportEmail: "support@zencino.com",
  supportPhone: "+91 98765 43210",
  defaultHsn: "39269099", // Optical acrylic organizers & household storage
};

/** Customer chat line; the storefront's floating button opens wa.me with it. */
export const WHATSAPP_NUMBER = "919499673369";

/**
 * Storefront social profiles, all verified live on 22 Dec 2026 (handle
 * "zencinoindia"; "zencino" belongs to other people). The footer renders only
 * the entries listed here.
 */
export const SOCIAL_LINKS = [
  { href: "https://instagram.com/zencinoindia", label: "Instagram" },
  { href: "https://facebook.com/zencinoindia", label: "Facebook" },
  { href: "https://youtube.com/@zencinoindia", label: "YouTube" },
] as const;
