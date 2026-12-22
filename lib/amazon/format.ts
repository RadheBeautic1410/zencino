export const EXPENSE_CATEGORIES = [
  { value: "ads", label: "Ads paid by card" },
  { value: "packaging", label: "Packaging" },
  { value: "photography", label: "Photography" },
  { value: "shipping", label: "Shipping" },
  { value: "other", label: "Other" },
] as const;

export const rupees = (minor: number) =>
  `${minor < 0 ? "-" : ""}₹${(Math.abs(minor) / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  })}`;

export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-IN", {
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  });
