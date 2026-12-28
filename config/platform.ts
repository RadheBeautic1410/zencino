export const PRODUCT_NAME = "Zencino";
export const PRODUCT_DESCRIPTION =
  "Shop Zencino home, kitchen, and everyday essentials.";
export const LOGO_PATH = "/logo.png";
export const LOGO_LIGHT_PATH = "/logo-light.png";
export const BRAND_MARK_PATH = "/brand-mark.png";

export const ADMIN_ROLE = "admin";
export const USER_ROLE = "user";

/**
 * Registered seller, as printed on the GST certificate. Used by the footer,
 * contact page, tax invoices and credit notes. The business is a
 * proprietorship, so it has no CIN.
 */
export const SELLER_INFO = {
  legalName: "Aadhya Enterprise (Prop. Tavethiya Bhumika Tilakbhai)",
  tradeName: "Zencino",
  addressLine1: "G-202, Abhishek Residency",
  addressLine2: "Amroli Sayan Road",
  city: "Surat",
  state: "Gujarat",
  stateCode: "24",
  pincode: "394107",
  country: "India",
  gstin: "24CRZPT2186G1Z1",
  supportEmail: "zencino.india@gmail.com",
  supportPhone: "+91 94996 73369",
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
