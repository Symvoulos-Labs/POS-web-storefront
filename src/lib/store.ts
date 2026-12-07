import { API_BASE_URL } from "@/lib/api";
import tv from "@/assets/p-tv.jpg";
import laptop from "@/assets/p-laptop.jpg";
import phone from "@/assets/p-phone.jpg";
import fridge from "@/assets/p-fridge.jpg";
import ricecooker from "@/assets/p-ricecooker.jpg";
import threewheeler from "@/assets/p-threewheeler.jpg";

export type Product = {
  id: string;
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: string;
  categoryId: string | null;
  price: number;
  old_price: number | null;
  image: string;
  stock: number;
  store_location: string;
  warranty: string;
  description: string;
  specs: Record<string, string>;
  featured: boolean;
};

export type BackendProductDto = {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  name: string;
  description: string | null;
  price: number;
  sku: string;
  imageUrl: string | null;
  specs: string | null;
  warranty: string | null;
  active: boolean;
  slug?: string | null;
  brand?: string | null;
  oldPrice?: number | null;
  featured?: boolean;
  availableStock?: number;
};

export type BackendCategoryDto = {
  id: string;
  name: string;
  description: string | null;
};

export type PublicBranchDto = {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
};

export type SpringPage<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
};

export function parseSpecsJson(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (v != null) out[k] = String(v);
      }
      return out;
    }
  } catch {
    // ignore malformed specs JSON
  }
  return {};
}

export function mapBackendProduct(p: BackendProductDto): Product {
  return {
    id: p.id,
    slug: p.slug || p.id,
    sku: p.sku,
    name: p.name,
    brand: p.brand || "KIT",
    category: p.categoryName || "Electronics",
    categoryId: p.categoryId,
    price: Number(p.price ?? 0),
    old_price: p.oldPrice != null ? Number(p.oldPrice) : null,
    image: p.imageUrl || "tv",
    stock: Number(p.availableStock ?? 0),
    store_location: "Our Branches",
    warranty: p.warranty || "Standard Company Warranty",
    description: p.description || "",
    specs: parseSpecsJson(p.specs),
    featured: Boolean(p.featured),
  };
}

export const STORE_NAME = "KIT ELECTRONICS";

export const productImages: Record<string, string> = {
  tv,
  laptop,
  phone,
  fridge,
  ricecooker,
  threewheeler,
};

export const imageFor = (key?: string | null) => {
  if (!key) return tv;
  if (key.startsWith("http://") || key.startsWith("https://")) {
    return key;
  }
  if (key.startsWith("/uploads/")) {
    return `${API_BASE_URL}${key}`;
  }
  if (key.startsWith("/")) {
    return key;
  }
  return productImages[key] ?? tv;
};

/** Fallback local image key for a backend category name when no product image is available. */
export function categoryImageKey(categoryName: string): string {
  const lower = categoryName.toLowerCase();
  if (lower.includes("phone") || lower.includes("mobile")) return "phone";
  if (lower.includes("laptop") || lower.includes("computer")) return "laptop";
  if (lower.includes("fridge") || lower.includes("refrigerator") || lower.includes("freezer")) return "fridge";
  if (lower.includes("rice") || lower.includes("cooker") || lower.includes("kitchen")) return "ricecooker";
  if (lower.includes("vehicle") || lower.includes("three")) return "threewheeler";
  return "tv";
}

// Placeholder bank details — replace with the store's real account.
export const BANK_DETAILS = {
  bankName: "Bank of Ceylon",
  branch: "Horana",
  accountNumber: "000 3632 745",
  accountName: "D.P. Lokuliyanage",
};

export const FREE_DELIVERY_FROM = 100000;
export const DELIVERY_FEE = 1500;

export function deliveryFeeFor(subtotal: number) {
  return subtotal >= FREE_DELIVERY_FROM || subtotal === 0 ? 0 : DELIVERY_FEE;
}

export function formatLKR(value: number | string) {
  return "Rs. " + Number(value).toLocaleString("en-LK", { maximumFractionDigits: 0 });
}

export const ORDER_STAGES = [
  "Order Placed & Awaiting Payment / Verification",
  "Order Confirmed & Item Reserved in Store",
  "Processing & Packaging at Store",
  "Out for Delivery / Ready for Pickup",
  "Completed / Delivered Successfully",
];

export const PAYMENT_LABELS: Record<
  string,
  { label: string; tone: "success" | "warning" | "destructive" | "secondary" }
> = {
  cod: { label: "Cash on Delivery", tone: "secondary" },
  pay_at_counter: { label: "Pay at Counter", tone: "secondary" },
  pending: { label: "Slip not uploaded", tone: "warning" },
  awaiting_verification: { label: "Slip pending approval", tone: "warning" },
  verified: { label: "Payment verified", tone: "success" },
  rejected: { label: "Slip rejected – re-upload", tone: "destructive" },
  expired: { label: "Reservation expired", tone: "destructive" },
  cancelled: { label: "Order cancelled", tone: "destructive" },
};

export function orderStageNumber(orderStatus: string | null | undefined, milestoneStage?: string | null): number {
  const s = (orderStatus || "").toUpperCase();
  if (s === "DELIVERED" || s === "COMPLETED") return 5;
  if (s === "OUT_FOR_DELIVERY" || s === "SHIPPED") return 4;
  if (s === "PACKING" || s === "PROCESSING") return 3;
  if (s === "CONFIRMED") return 2;
  if (s === "AWAITING_SLIP" || s === "PENDING_VERIFICATION") return 1;
  switch ((milestoneStage || "").toUpperCase()) {
    case "DELIVERED":
      return 5;
    case "OUT_FOR_DELIVERY":
    case "SHIPPED":
      return 4;
    case "PACKING":
      return 3;
    case "CONFIRMED":
      return 2;
    default:
      return 1;
  }
}

export function resolvePaymentBadgeKey(opts: {
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  orderStatus?: string | null;
  hasSlip?: boolean;
}): string {
  const pm = (opts.paymentMethod || "").toUpperCase();
  const ps = (opts.paymentStatus || "").toUpperCase();
  const os = (opts.orderStatus || "").toUpperCase();

  if (os === "EXPIRED") return "expired";
  if (os === "CANCELLED") return "cancelled";
  if (ps === "PAID" || ps === "VERIFIED") return "verified";
  if (pm === "COD") return "cod";
  if (pm === "CASH_AT_COUNTER" || pm === "CARD_AT_COUNTER" || pm === "PAY_AT_COUNTER") return "pay_at_counter";
  if (os === "PENDING_VERIFICATION") return "awaiting_verification";
  if (ps === "REJECTED") return "rejected";
  if (opts.hasSlip && os === "AWAITING_SLIP") return "rejected";
  return "pending";
}
