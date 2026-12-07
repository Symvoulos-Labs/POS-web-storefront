import { queryOptions } from "@tanstack/react-query";
import { apiGet, apiPost, apiPostForm } from "@/lib/api";
import {
  mapBackendProduct,
  orderStageNumber,
  resolvePaymentBadgeKey,
  type BackendCategoryDto,
  type BackendProductDto,
  type Product,
  type PublicBranchDto,
  type SpringPage,
} from "@/lib/store";

export const productsQuery = () =>
  queryOptions({
    queryKey: ["products"],
    queryFn: async (): Promise<Product[]> => {
      const page = await apiGet<SpringPage<BackendProductDto>>("/ecom/catalog/products?size=100");
      return (page.content ?? [])
        .filter((p) => p.active !== false)
        .map(mapBackendProduct)
        .sort((a, b) => Number(b.featured) - Number(a.featured));
    },
  });

export const productQuery = (idOrSlug: string) =>
  queryOptions({
    queryKey: ["product", idOrSlug],
    queryFn: async (): Promise<Product | null> => {
      try {
        const dto = await apiGet<BackendProductDto>(
          `/ecom/catalog/products/${encodeURIComponent(idOrSlug)}`,
        );
        return mapBackendProduct(dto);
      } catch (err) {
        if (err instanceof Error && err.message.includes("404")) {
          return null;
        }
        throw err;
      }
    },
  });

export const categoriesQuery = () =>
  queryOptions({
    queryKey: ["categories"],
    queryFn: () => apiGet<BackendCategoryDto[]>("/ecom/catalog/categories"),
  });

export const branchesQuery = () =>
  queryOptions({
    queryKey: ["branches"],
    queryFn: () => apiGet<PublicBranchDto[]>("/ecom/catalog/branches"),
  });

export type BackendOrderItemDto = {
  productId: string | null;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

export type BackendOrderDetailDto = {
  id: string;
  orderId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  total: number;
  totalAmount: number;
  subtotal: number | null;
  deliveryFee: number | null;
  paymentStatus: string;
  paymentMethod: string;
  orderStatus: string;
  fulfillmentType: string | null;
  branchId: string | null;
  branchName: string | null;
  shippingCity: string | null;
  hasSlip: boolean;
  courierName: string | null;
  trackingNumber: string | null;
  milestoneStage: string | null;
  createdAt: string | null;
  items: BackendOrderItemDto[] | null;
};

export type TrackedOrder = {
  code: string;
  customer_name: string;
  phone: string;
  city: string;
  fulfillment_type: "HOME_DELIVERY" | "STORE_PICKUP";
  branch_name: string | null;
  payment_method: "cod" | "bank" | "counter";
  payment_status: string;
  order_status: string;
  status: number;
  has_slip: boolean;
  total: number;
  subtotal: number;
  delivery_fee: number;
  courier_name: string | null;
  tracking_number: string | null;
  created_at: string;
  items: { name: string; quantity: number; unit_price: number }[] | null;
};

function mapPaymentMethod(pm: string | null | undefined): "cod" | "bank" | "counter" {
  const upper = (pm || "").toUpperCase();
  if (upper === "COD") return "cod";
  if (upper === "CASH_AT_COUNTER" || upper === "CARD_AT_COUNTER" || upper === "PAY_AT_COUNTER") {
    return "counter";
  }
  return "bank";
}

function mapTrackedOrder(o: BackendOrderDetailDto): TrackedOrder {
  return {
    code: o.orderId || o.id,
    customer_name: o.customerName || "",
    phone: o.customerPhone || "",
    city: o.shippingCity || "",
    fulfillment_type: o.fulfillmentType === "STORE_PICKUP" ? "STORE_PICKUP" : "HOME_DELIVERY",
    branch_name: o.branchName ?? null,
    payment_method: mapPaymentMethod(o.paymentMethod),
    payment_status: resolvePaymentBadgeKey({
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      orderStatus: o.orderStatus,
      hasSlip: o.hasSlip,
    }),
    order_status: o.orderStatus,
    status: orderStageNumber(o.orderStatus, o.milestoneStage),
    has_slip: Boolean(o.hasSlip),
    total: Number(o.totalAmount ?? o.total ?? 0),
    subtotal: Number(o.subtotal ?? o.totalAmount ?? 0),
    delivery_fee: Number(o.deliveryFee ?? 0),
    courier_name: o.courierName ?? null,
    tracking_number: o.trackingNumber ?? null,
    created_at: o.createdAt || new Date().toISOString(),
    items: (o.items ?? []).map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unit_price: Number(i.unitPrice ?? 0),
    })),
  };
}

export type PlaceOrderInput = {
  fulfillmentType: "HOME_DELIVERY" | "STORE_PICKUP";
  branchId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress?: string;
  shippingCity?: string;
  postalCode?: string;
  notes?: string;
  paymentMethod: "COD" | "BANK_TRANSFER" | "CASH_AT_COUNTER" | "CARD_AT_COUNTER";
  items: { productId: string; quantity: number }[];
};

export async function placeOrder(input: PlaceOrderInput): Promise<BackendOrderDetailDto> {
  return apiPost<BackendOrderDetailDto>("/ecom/orders", input);
}

export async function trackOrders(q: string): Promise<TrackedOrder[]> {
  const list = await apiGet<BackendOrderDetailDto[]>(
    `/ecom/orders/track?q=${encodeURIComponent(q.trim())}`,
  );
  return (list ?? []).map(mapTrackedOrder);
}

export async function uploadSlip(code: string, _phone: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);
  await apiPostForm(`/ecom/orders/${encodeURIComponent(code)}/slip`, formData);
}
