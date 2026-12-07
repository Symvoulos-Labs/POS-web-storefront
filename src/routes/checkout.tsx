import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Banknote, Check, CreditCard, Landmark, Loader2, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BankDetailsCard, OrderSummary } from "@/components/order-bits";
import { useCart } from "@/lib/cart";
import { branchesQuery, placeOrder } from "@/lib/queries";
import { formatLKR, imageFor } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — KIT ELECTRONICS" },
      { name: "description", content: "Choose Home Delivery or Store Pickup and pay by COD, Counter, or Bank Transfer." },
      { property: "og:title", content: "Checkout — KIT ELECTRONICS" },
      { property: "og:description", content: "Secure checkout with Home Delivery or Store Pickup." },
    ],
  }),
  component: Checkout,
});

const baseSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().regex(/^\+?[0-9\s]{9,15}$/, "Enter a valid phone number"),
  email: z.string().trim().email("Invalid email").max(255).optional().or(z.literal("")),
  address: z.string().trim().max(300).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  postalCode: z.string().trim().max(32).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional(),
});

type DeliveryForm = z.infer<typeof baseSchema>;
type FulfillmentType = "HOME_DELIVERY" | "STORE_PICKUP";
type PaymentMethod = "COD" | "BANK_TRANSFER" | "CASH_AT_COUNTER" | "CARD_AT_COUNTER";

const STEPS = ["Fulfillment", "Payment", "Review"];

function Checkout() {
  const { items, subtotal, clear } = useCart();
  const navigate = useNavigate();
  const { data: branches = [], isLoading: loadingBranches } = useQuery(branchesQuery());

  const [step, setStep] = useState(0);
  const [fulfillment, setFulfillment] = useState<FulfillmentType>("HOME_DELIVERY");
  const [branchId, setBranchId] = useState<string>("");
  const [form, setForm] = useState<DeliveryForm>({
    name: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    postalCode: "",
    notes: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [method, setMethod] = useState<PaymentMethod>("COD");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!branchId && branches.length > 0) {
      setBranchId(branches[0]!.id);
    }
  }, [branches, branchId]);

  const handleFulfillmentChange = (next: FulfillmentType) => {
    setFulfillment(next);
    setErrors({});
    if (next === "HOME_DELIVERY" && (method === "CASH_AT_COUNTER" || method === "CARD_AT_COUNTER")) {
      setMethod("COD");
    }
    if (next === "STORE_PICKUP" && method === "COD") {
      setMethod("CASH_AT_COUNTER");
    }
  };

  if (items.length === 0)
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <Button asChild variant="hero" size="xl" className="mt-6"><Link to="/shop">Browse products</Link></Button>
      </div>
    );

  const field = (k: keyof DeliveryForm, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={k}>{label}</Label>
      <Input id={k} value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...props} />
      {errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>}
    </div>
  );

  const nextFromFulfillment = () => {
    const r = baseSchema.safeParse(form);
    const nextErrors: Record<string, string> = {};
    if (!r.success) {
      for (const issue of r.error.issues) {
        const key = String(issue.path[0] ?? "");
        if (key) nextErrors[key] = issue.message;
      }
    }
    if (fulfillment === "HOME_DELIVERY") {
      if ((form.address ?? "").trim().length < 5) {
        nextErrors.address = "Enter your delivery address";
      }
      if ((form.city ?? "").trim().length < 2) {
        nextErrors.city = "Enter your city";
      }
    } else if (!branchId) {
      nextErrors.branchId = "Select a pickup branch";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setStep(1);
  };

  const selectedBranch = branches.find((b) => b.id === branchId);

  const submitOrder = async () => {
    setBusy(true);
    try {
      const created = await placeOrder({
        fulfillmentType: fulfillment,
        ...(fulfillment === "STORE_PICKUP" && branchId ? { branchId } : {}),
        customerName: form.name.trim(),
        customerPhone: form.phone.trim(),
        ...(form.email?.trim() ? { customerEmail: form.email.trim() } : {}),
        ...(fulfillment === "HOME_DELIVERY"
          ? {
              shippingAddress: form.address?.trim() ?? "",
              shippingCity: form.city?.trim() ?? "",
              ...(form.postalCode?.trim() ? { postalCode: form.postalCode.trim() } : {}),
            }
          : {}),
        ...(form.notes?.trim() ? { notes: form.notes.trim() } : {}),
        paymentMethod: method,
        items: items.map((i) => ({ productId: i.product_id, quantity: i.quantity })),
      });
      clear();
      navigate({
        to: "/order/$code",
        params: { code: created.orderId || created.id },
        search: { phone: form.phone.replace(/\s/g, "") },
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not place order");
    } finally {
      setBusy(false);
    }
  };

  const paymentOptions: { id: PaymentMethod; icon: typeof Banknote; t: string; d: string }[] =
    fulfillment === "HOME_DELIVERY"
      ? [
          { id: "COD", icon: Banknote, t: "Cash on Delivery", d: "Pay in cash when your item arrives." },
          { id: "BANK_TRANSFER", icon: Landmark, t: "Direct Bank Transfer", d: "Transfer to our account and upload your deposit slip." },
        ]
      : [
          { id: "CASH_AT_COUNTER", icon: Banknote, t: "Pay Cash at Counter", d: "Pay in cash when picking up at the branch." },
          { id: "CARD_AT_COUNTER", icon: CreditCard, t: "Pay by Card at Counter", d: "Pay by card when picking up at the branch." },
          { id: "BANK_TRANSFER", icon: Landmark, t: "Direct Bank Transfer", d: "Transfer in advance and upload your deposit slip." },
        ];

  const paymentLabel = paymentOptions.find((p) => p.id === method)?.t ?? method;

  return (
    <div className="container-x py-10">
      <h1 className="text-3xl font-bold">Checkout</h1>
      <ol className="mt-6 flex items-center gap-2">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={cn("grid size-8 place-items-center rounded-full text-sm font-bold", i < step ? "bg-success text-success-foreground" : i === step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
              {i < step ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn("text-sm font-semibold", i > step && "text-muted-foreground")}>{s}</span>
            {i < STEPS.length - 1 && <span className="mx-2 h-px flex-1 bg-border" />}
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="rounded-2xl border border-border bg-card p-6">
          {step === 0 && (
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-2">
                {([
                  { id: "HOME_DELIVERY", icon: Truck, t: "Home Delivery", d: "Delivered island-wide to your address" },
                  { id: "STORE_PICKUP", icon: Store, t: "Store Pickup", d: "Collect in person from a branch (no delivery fee)" },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleFulfillmentChange(opt.id)}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border-2 p-4 text-left transition",
                      fulfillment === opt.id ? "border-primary bg-accent" : "border-border hover:border-primary/40",
                    )}
                  >
                    <opt.icon className="mt-0.5 size-5 shrink-0 text-primary" />
                    <div>
                      <p className="font-semibold">{opt.t}</p>
                      <p className="text-xs text-muted-foreground">{opt.d}</p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {field("name", "Full name")}
                {field("phone", "Phone number", { placeholder: "07X XXX XXXX", inputMode: "tel" })}
                <div className="sm:col-span-2">{field("email", "Email (optional)", { type: "email" })}</div>

                {fulfillment === "HOME_DELIVERY" ? (
                  <>
                    <div className="sm:col-span-2">{field("address", "Delivery address")}</div>
                    {field("city", "City")}
                    {field("postalCode", "Postal code (optional)")}
                  </>
                ) : (
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="branchId">Pickup branch</Label>
                    <select
                      id="branchId"
                      value={branchId}
                      disabled={loadingBranches}
                      onChange={(e) => setBranchId(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      {branches.length === 0 && <option value="">Loading branches...</option>}
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}{b.address ? ` — ${b.address}` : ""}
                        </option>
                      ))}
                    </select>
                    {errors.branchId && <p className="text-xs text-destructive">{errors.branchId}</p>}
                  </div>
                )}

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="notes">Order notes (optional)</Label>
                  <Textarea id="notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                </div>
                <Button variant="hero" size="xl" className="sm:col-span-2" onClick={nextFromFulfillment}>
                  Continue to payment
                </Button>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              {paymentOptions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={cn(
                    "flex w-full items-start gap-4 rounded-xl border-2 p-4 text-left transition",
                    method === m.id ? "border-primary bg-accent" : "border-border hover:border-primary/40",
                  )}
                >
                  <m.icon className="mt-0.5 size-5 text-primary" />
                  <div>
                    <p className="font-semibold">{m.t}</p>
                    <p className="text-sm text-muted-foreground">{m.d}</p>
                  </div>
                </button>
              ))}
              {method === "BANK_TRANSFER" && (
                <>
                  <BankDetailsCard />
                  <p className="rounded-xl bg-warning-soft p-3 text-sm text-warning-foreground">
                    After placing the order you can upload your slip right away, or later from Track Order. Your order stays pending until our team verifies the payment.
                  </p>
                </>
              )}
              <div className="flex gap-3">
                <Button variant="outline" size="xl" onClick={() => setStep(0)}>Back</Button>
                <Button variant="hero" size="xl" className="flex-1" onClick={() => setStep(2)}>Review order</Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-bold">{fulfillment === "HOME_DELIVERY" ? "Deliver to" : "Store Pickup"}</h2>
                {fulfillment === "HOME_DELIVERY" ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {form.name} · {form.phone}<br />
                    {form.address}, {form.city}{form.postalCode ? ` (${form.postalCode})` : ""}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {form.name} · {form.phone}<br />
                    Branch: {selectedBranch ? `${selectedBranch.name}${selectedBranch.address ? ` — ${selectedBranch.address}` : ""}` : branchId}
                  </p>
                )}
              </div>
              <div>
                <h2 className="font-bold">Payment</h2>
                <p className="mt-1 text-sm text-muted-foreground">{paymentLabel}</p>
              </div>
              <ul className="divide-y divide-border">
                {items.map((i) => (
                  <li key={i.product_id} className="flex items-center gap-3 py-3">
                    <img src={imageFor(i.image)} alt="" className="size-12 rounded-lg object-cover" />
                    <span className="flex-1 text-sm">{i.name} × {i.quantity}</span>
                    <span className="text-sm font-semibold">{formatLKR(i.price * i.quantity)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-3">
                <Button variant="outline" size="xl" onClick={() => setStep(1)}>Back</Button>
                <Button variant="hero" size="xl" className="flex-1" disabled={busy} onClick={submitOrder}>
                  {busy && <Loader2 className="animate-spin" />} Place order
                </Button>
              </div>
            </div>
          )}
        </div>
        <aside className="h-fit rounded-2xl border border-border bg-card p-6 shadow-card">
          <h2 className="mb-4 font-bold">Order summary</h2>
          <OrderSummary subtotal={subtotal} fulfillmentType={fulfillment} />
        </aside>
      </div>
    </div>
  );
}
