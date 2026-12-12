/** Fired on window after the bag changes; detail is the new total item count. */
export const CART_UPDATED_EVENT = "zencino:cart-updated";

export function announceCartCount(totalItems: number | undefined) {
  if (typeof window === "undefined" || totalItems === undefined) {
    return;
  }
  window.dispatchEvent(
    new CustomEvent<number>(CART_UPDATED_EVENT, { detail: totalItems })
  );
}
