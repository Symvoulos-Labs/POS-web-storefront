import { describe, expect, it } from "vitest";
import {
  deliveryFeeFor,
  imageFor,
  mapBackendProduct,
  orderStageNumber,
  parseSpecsJson,
  resolvePaymentBadgeKey,
} from "@/lib/store";
import { API_BASE_URL } from "@/lib/api";

describe("Storefront model & mapping helpers", () => {
  it("parses valid specs JSON and safely handles malformed/null input", () => {
    expect(parseSpecsJson('{"Display":"55 inch","Panel":"OLED"}')).toEqual({
      Display: "55 inch",
      Panel: "OLED",
    });
    expect(parseSpecsJson(null)).toEqual({});
    expect(parseSpecsJson("{bad json")).toEqual({});
  });

  it("maps BackendProductDto with slug fallback and stock", () => {
    const p = mapBackendProduct({
      id: "p-1",
      categoryId: "c-1",
      categoryName: "TVs",
      name: "Sony 55",
      description: "4K",
      price: 350000,
      sku: "SONY-55",
      imageUrl: null,
      specs: '{"Size":"55"}',
      warranty: "2 Years",
      active: true,
      availableStock: 4,
      featured: true,
    });
    expect(p.slug).toBe("p-1");
    expect(p.stock).toBe(4);
    expect(p.featured).toBe(true);
    expect(p.specs).toEqual({ Size: "55" });
  });

  it("maps backend orderStatus and paymentStatus to UI stages and badges", () => {
    expect(orderStageNumber("AWAITING_SLIP")).toBe(1);
    expect(orderStageNumber("CONFIRMED")).toBe(2);
    expect(orderStageNumber("PACKING")).toBe(3);
    expect(orderStageNumber("SHIPPED")).toBe(4);
    expect(orderStageNumber("COMPLETED")).toBe(5);

    expect(
      resolvePaymentBadgeKey({
        paymentMethod: "BANK_TRANSFER",
        paymentStatus: "PENDING",
        orderStatus: "PENDING_VERIFICATION",
        hasSlip: true,
      }),
    ).toBe("awaiting_verification");

    expect(
      resolvePaymentBadgeKey({
        paymentMethod: "COD",
        paymentStatus: "PENDING",
        orderStatus: "CONFIRMED",
      }),
    ).toBe("cod");

    expect(
      resolvePaymentBadgeKey({
        paymentMethod: "CASH_AT_COUNTER",
        paymentStatus: "PENDING",
        orderStatus: "CONFIRMED",
      }),
    ).toBe("pay_at_counter");
  });

  it("computes delivery fee threshold correctly", () => {
    expect(deliveryFeeFor(50000)).toBe(1500);
    expect(deliveryFeeFor(100000)).toBe(0);
    expect(deliveryFeeFor(0)).toBe(0);
  });

  it("resolves backend /uploads/ image paths against API_BASE_URL", () => {
    expect(imageFor("/uploads/products/test.png")).toBe(`${API_BASE_URL}/uploads/products/test.png`);
    expect(imageFor("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
  });
});
