import type { Order, OrderStatus, PaymentMode, PaymentStatus, ShippingMethod } from "@/types";

export const ORDER_STATUS_OPTIONS: ReadonlyArray<{
  value: OrderStatus;
  label: string;
}> = [
  { value: "received", label: "Received" },
  { value: "confirmed", label: "Confirmed" },
  { value: "prepared", label: "Prepared" },
  { value: "out_for_delivery", label: "Out For Delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export const ORDER_STATUS_BADGE_MAP: Record<
  OrderStatus,
  { label: string; className: string; dotClassName: string }
> = {
  received: {
    label: "Received",
    className: "border-blue-200 bg-blue-50 text-blue-700",
    dotClassName: "bg-blue-500",
  },
  confirmed: {
    label: "Confirmed",
    className: "border-amber-200 bg-amber-50 text-amber-800",
    dotClassName: "bg-amber-500",
  },
  prepared: {
    label: "Prepared",
    className: "border-orange-200 bg-orange-50 text-orange-700",
    dotClassName: "bg-orange-500",
  },
  out_for_delivery: {
    label: "Out For Delivery",
    className: "border-purple-200 bg-purple-50 text-purple-700",
    dotClassName: "bg-purple-500",
  },
  delivered: {
    label: "Delivered",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    dotClassName: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-red-200 bg-red-50 text-red-700",
    dotClassName: "bg-red-500",
  },
};

export const PAYMENT_STATUS_BADGE_MAP: Record<
  PaymentStatus,
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  pending: {
    label: "Pending",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  failed: {
    label: "Failed",
    className: "border-red-200 bg-red-50 text-red-700",
  },
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  card: "Razorpay (Card / Online)",
  shop_pay: "Razorpay (Shop Pay)",
  apple_pay: "Razorpay (UPI)",
  paypal: "Razorpay (Online)",
  afterpay: "Razorpay (NetBanking)",
  cod: "Pay on Delivery (COD)",
};

export const SHIPPING_METHOD_LABELS: Record<ShippingMethod, string> = {
  standard: "Standard Trade Dispatch (3–5 days)",
  express: "Express Industrial Freight (1–2 days)",
};

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatOrderDateTime(iso?: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getOrderCustomerDisplay(order: Order): {
  fullName: string;
  email: string;
} {
  if (order.customerId && typeof order.customerId === "object") {
    const fullName = `${order.customerId.firstName ?? ""} ${order.customerId.lastName ?? ""}`.trim();
    return {
      fullName: fullName || "Customer",
      email: order.customerId.email ?? "",
    };
  }
  return {
    fullName: order.userId ? `User #${order.userId}` : "Customer",
    email: "",
  };
}
