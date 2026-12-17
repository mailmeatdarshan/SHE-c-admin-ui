import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Calendar,
  CheckCircle2,
  Coins,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Package,
  PackageCheck,
  RefreshCw,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import { FullScreenLoader } from "@/components/common/LoadingSpinner";
import { usePermission } from "@/hooks/usePermission";
import { changeOrderStatus, getSingleOrder } from "@/http/api";
import { extractApiErrorMessage } from "@/lib/utils";
import {
  connectAdminSocket,
  socket,
  type OrderKafkaEvent,
} from "@/lib/socket";
import { useAuthStore } from "@/store";
import type { OrderCartItem, OrderStatus } from "@/types";
import {
  formatInr,
  formatOrderDateTime,
  getOrderCustomerDisplay,
  ORDER_STATUS_BADGE_MAP,
  ORDER_STATUS_OPTIONS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_BADGE_MAP,
  SHIPPING_METHOD_LABELS,
} from "./orderConstants";

const SINGLE_ORDER_FIELDS = [
  "cart",
  "address",
  "paymentMode",
  "shippingMethod",
  "couponCode",
  "subtotal",
  "discountTotal",
  "deliveryCharges",
  "taxes",
  "total",
  "comment",
  "orderStatus",
  "paymentStatus",
  "paymentTransactionId",
  "createdAt",
].join(",");

function OrderItemRow({ item }: { item: OrderCartItem }) {
  const [imageError, setImageError] = useState(false);
  const showImage = Boolean(item.image) && !imageError;

  return (
    <li className="flex items-center justify-between gap-4 py-3.5 px-4 sm:px-5">
      <div className="flex items-center gap-3.5 min-w-0">
        {showImage ? (
          <img
            src={item.image}
            alt={item.name}
            onError={() => setImageError(true)}
            className="size-11 rounded-xl border border-border/70 object-cover shrink-0 bg-muted/20"
          />
        ) : (
          <div className="size-11 rounded-xl border border-border/70 bg-muted/30 flex items-center justify-center shrink-0 text-muted-foreground">
            <Package className="size-5" />
          </div>
        )}

        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
            {item.name}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {item.packSize ? `${item.packSize} · ` : ""}
            {formatInr(item.price)} × {item.quantity}{" "}
            {item.quantity === 1 ? "item" : "items"}
          </p>
        </div>
      </div>

      <span className="text-xs sm:text-sm font-bold text-foreground shrink-0">
        {formatInr(item.price * item.quantity)}
      </span>
    </li>
  );
}

const SingleOrder = () => {
  const { orderId = "" } = useParams<{ orderId: string }>();
  const { user: currentUser } = useAuthStore();
  const { isAllowed } = usePermission();
  const queryClient = useQueryClient();
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const canManageOrders = isAllowed(currentUser);

  useEffect(() => {
    if (!canManageOrders || !orderId) return;

    connectAdminSocket();

    const handleOrderUpdate = (event: OrderKafkaEvent) => {
      if (event.data?._id === orderId) {
        void queryClient.invalidateQueries({ queryKey: ["order", orderId] });
      }
    };

    socket.on("order-update", handleOrderUpdate);
    return () => {
      socket.off("order-update", handleOrderUpdate);
    };
  }, [canManageOrders, orderId, queryClient]);

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["order", orderId],
    queryFn: async () => {
      const res = await getSingleOrder(orderId, SINGLE_ORDER_FIELDS);
      return res.data.order;
    },
    enabled: canManageOrders && Boolean(orderId),
    retry: 1,
  });

  const { mutate: updateStatus, isPending: isUpdatingStatus } = useMutation({
    mutationKey: ["change-order-status", orderId],
    mutationFn: async (status: OrderStatus) => {
      const res = await changeOrderStatus(orderId, { status });
      return res.data.order;
    },
    onSuccess: async (updatedOrder) => {
      setStatusError(null);
      const label =
        ORDER_STATUS_BADGE_MAP[updatedOrder.orderStatus]?.label ??
        updatedOrder.orderStatus;
      setStatusFeedback(`Order status updated to "${label}".`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["order", orderId] }),
        queryClient.invalidateQueries({ queryKey: ["orders"] }),
      ]);
    },
    onError: (err) => {
      setStatusFeedback(null);
      setStatusError(
        extractApiErrorMessage(
          err,
          "Unable to update order status. Please try again."
        )
      );
    },
  });

  if (!currentUser) {
    return <FullScreenLoader />;
  }

  if (!canManageOrders) {
    return <Navigate to="/" replace />;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Dashboard", to: "/" },
            { label: "Orders", to: "/orders" },
            { label: `Order #${orderId}` },
          ]}
        />
        <div className="rounded-2xl border border-border/80 bg-white p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 className="size-7 animate-spin text-primary" />
          <p className="text-xs font-semibold text-muted-foreground">
            Loading order details...
          </p>
        </div>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="space-y-6">
        <Breadcrumb
          items={[
            { label: "Dashboard", to: "/" },
            { label: "Orders", to: "/orders" },
            { label: `Order #${orderId}` },
          ]}
        />
        <div className="rounded-2xl border border-red-200 bg-white p-8 flex flex-col items-center text-center gap-3">
          <AlertCircle className="size-8 text-red-600" />
          <div>
            <h1 className="text-base font-bold text-foreground">
              Unable to load order
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              {(error as Error)?.message || "Order not found or inaccessible."}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => void refetch()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 cursor-pointer"
            >
              <RefreshCw className="size-3.5" />
              Retry
            </button>
            <Link
              to="/orders"
              className="px-4 py-2 rounded-xl border border-border/80 bg-white text-xs font-semibold text-foreground hover:bg-muted/50"
            >
              Back to Orders
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const orderStatusBadge =
    ORDER_STATUS_BADGE_MAP[order.orderStatus] ?? ORDER_STATUS_BADGE_MAP.received;
  const paymentStatusBadge =
    PAYMENT_STATUS_BADGE_MAP[order.paymentStatus] ??
    PAYMENT_STATUS_BADGE_MAP.pending;
  const customer = getOrderCustomerDisplay(order);

  const handleStatusChange = (nextStatus: OrderStatus) => {
    if (nextStatus === order.orderStatus || isUpdatingStatus) return;
    setStatusFeedback(null);
    setStatusError(null);
    updateStatus(nextStatus);
  };

  return (
    <div className="space-y-6">
      {/* Top Bar: Breadcrumb + Status Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Breadcrumb
            items={[
              { label: "Dashboard", to: "/" },
              { label: "Orders", to: "/orders" },
              { label: `Order #${order._id}` },
            ]}
          />
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Orders</span>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <label
            htmlFor="order-status-select"
            className="text-xs font-semibold text-foreground"
          >
            Change Order Status:
          </label>
          <div className="relative flex items-center gap-2">
            <select
              id="order-status-select"
              value={order.orderStatus}
              disabled={isUpdatingStatus}
              onChange={(e) =>
                handleStatusChange(e.target.value as OrderStatus)
              }
              className="h-9 px-3 rounded-xl border border-border/80 bg-white text-xs font-semibold text-foreground shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer disabled:opacity-60"
            >
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {isUpdatingStatus && (
              <Loader2 className="size-4 animate-spin text-primary" />
            )}
          </div>
        </div>
      </div>

      {/* Feedback Alerts */}
      {statusFeedback && (
        <div
          role="status"
          className="px-4 py-3 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 flex items-center gap-2"
        >
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          <span>{statusFeedback}</span>
        </div>
      )}

      {statusError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 flex items-center gap-2"
        >
          <AlertCircle className="size-4 shrink-0 text-red-600" />
          <span>{statusError}</span>
        </div>
      )}

      {/* Main Two-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Order Details & Cart Items */}
        <section className="lg:col-span-7 rounded-2xl border border-border/80 bg-white shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-border/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <PackageCheck className="size-4 text-primary" />
              <h1 className="text-sm sm:text-base font-bold text-foreground">
                Order Details
              </h1>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${orderStatusBadge.className}`}
            >
              <span
                className={`size-1.5 rounded-full ${orderStatusBadge.dotClassName}`}
              />
              {orderStatusBadge.label}
            </span>
          </div>

          <ul className="divide-y divide-border/60">
            {order.cart.map((item, index) => (
              <OrderItemRow
                key={`${item.productId}-${item.packSize ?? index}`}
                item={item}
              />
            ))}
          </ul>

          {/* Price Breakdown */}
          <div className="border-t border-border/80 bg-muted/15 px-5 py-4 space-y-2 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span className="font-medium text-foreground">
                {formatInr(order.subtotal)}
              </span>
            </div>
            {order.discountTotal > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  Discount{order.couponCode ? ` (${order.couponCode})` : ""}
                </span>
                <span className="font-semibold">
                  -{formatInr(order.discountTotal)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>Delivery Charges</span>
              <span className="font-medium text-foreground">
                {order.deliveryCharges === 0
                  ? "FREE"
                  : formatInr(order.deliveryCharges)}
              </span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>Taxes (GST 18%)</span>
              <span className="font-medium text-foreground">
                {formatInr(order.taxes)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border/80 pt-2.5 text-sm font-extrabold text-foreground">
              <span>Order Total</span>
              <span>{formatInr(order.total)}</span>
            </div>
          </div>
        </section>

        {/* Right: Customer & Payment Details */}
        <section className="lg:col-span-5 rounded-2xl border border-border/80 bg-white shadow-sm overflow-hidden self-start">
          <div className="px-5 py-4 border-b border-border/80 flex items-center gap-2">
            <UserIcon className="size-4 text-primary" />
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              Customer Details
            </h2>
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Name
              </p>
              <p className="text-sm font-semibold text-foreground mt-0.5">
                {customer.fullName}
              </p>
            </div>

            {customer.email && (
              <div className="flex items-start gap-2">
                <Mail className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Email
                  </p>
                  <p className="font-medium text-foreground mt-0.5">
                    {customer.email}
                  </p>
                </div>
              </div>
            )}

            <div className="flex items-start gap-2">
              <MapPin className="size-4 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Delivery Address
                </p>
                <p className="font-medium text-foreground mt-0.5 leading-relaxed">
                  {order.address}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Truck className="size-4 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Shipping Method
                </p>
                <p className="font-medium text-foreground mt-0.5">
                  {SHIPPING_METHOD_LABELS[order.shippingMethod] ??
                    order.shippingMethod}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/70">
              <div className="flex items-start gap-2">
                <Coins className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Payment Method
                  </p>
                  <p className="font-semibold text-foreground mt-0.5">
                    {PAYMENT_MODE_LABELS[order.paymentMode] ??
                      order.paymentMode}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Banknote className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Payment Status
                  </p>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold mt-0.5 ${paymentStatusBadge.className}`}
                  >
                    {paymentStatusBadge.label}
                  </span>
                </div>
              </div>
            </div>

            {order.paymentTransactionId && (
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Transaction Reference
                </p>
                <p className="font-mono font-medium text-foreground mt-0.5">
                  {order.paymentTransactionId}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/70">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Order Amount
                </p>
                <p className="text-sm font-extrabold text-foreground mt-0.5">
                  {formatInr(order.total)}
                </p>
              </div>

              <div className="flex items-start gap-2">
                <Calendar className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Order Time
                  </p>
                  <p className="font-medium text-foreground mt-0.5">
                    {formatOrderDateTime(order.createdAt)}
                  </p>
                </div>
              </div>
            </div>

            {order.comment && (
              <div className="flex items-start gap-2 pt-2 border-t border-border/70">
                <MessageSquare className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-medium text-muted-foreground">
                    Customer Comment
                  </p>
                  <p className="font-medium text-foreground mt-0.5">
                    {order.comment}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default SingleOrder;
