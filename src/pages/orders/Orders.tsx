import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Eye,
  Filter,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  X,
} from "lucide-react";
import { Breadcrumb } from "@/components/common/Breadcrumb";
import {
  FullScreenLoader,
  TablePaginationLoader,
} from "@/components/common/LoadingSpinner";
import { Pagination } from "@/components/common/Pagination";
import { usePermission } from "@/hooks/usePermission";
import { getOrders } from "@/http/api";
import {
  connectAdminSocket,
  socket,
  type OrderKafkaEvent,
} from "@/lib/socket";
import { useAuthStore } from "@/store";
import type { OrderStatus, PaymentStatus } from "@/types";
import {
  formatInr,
  formatOrderDateTime,
  getOrderCustomerDisplay,
  ORDER_STATUS_BADGE_MAP,
  ORDER_STATUS_OPTIONS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_BADGE_MAP,
} from "./orderConstants";

const Orders = () => {
  const { user: currentUser } = useAuthStore();
  const { isAllowed } = usePermission();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [liveNotice, setLiveNotice] = useState<{
    orderId: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const perPage = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 10)
  );

  const [selectedOrderStatus, setSelectedOrderStatus] = useState<
    OrderStatus | ""
  >("");
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<
    PaymentStatus | ""
  >("");

  const setCurrentPage = useCallback(
    (page: number) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("page", String(page));
        return next;
      });
    },
    [setSearchParams]
  );

  const setPerPage = useCallback(
    (newLimit: number) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("limit", String(newLimit));
        next.set("page", "1");
        return next;
      });
    },
    [setSearchParams]
  );

  const canManageOrders = isAllowed(currentUser);

  useEffect(() => {
    if (!canManageOrders) return;

    connectAdminSocket();

    const handleOrderUpdate = (event: OrderKafkaEvent) => {
      const orderId = typeof event.data?._id === "string" ? event.data._id : "";
      const isNewCodOrder =
        event.event_type === "ORDER_CREATE" &&
        event.data?.paymentMode === "cod";
      const isNewPaidOrder =
        event.event_type === "PAYMENT_STATUS_UPDATE" &&
        event.data?.paymentStatus === "paid";

      if (isNewCodOrder || isNewPaidOrder) {
        const totalText =
          typeof event.data?.total === "number"
            ? ` · ${formatInr(event.data.total)}`
            : "";
        setLiveNotice({
          orderId,
          title: isNewCodOrder
            ? "New Pay-on-Delivery order received"
            : "New paid online order received",
          subtitle: `Order #${orderId ? orderId.slice(-8) : "updated"}${totalText}`,
        });

        if (noticeTimerRef.current) {
          clearTimeout(noticeTimerRef.current);
        }
        noticeTimerRef.current = setTimeout(() => {
          setLiveNotice(null);
        }, 8000);
      }

      if (
        isNewCodOrder ||
        isNewPaidOrder ||
        event.event_type === "ORDER_STATUS_UPDATE" ||
        event.event_type === "PAYMENT_STATUS_UPDATE"
      ) {
        void queryClient.invalidateQueries({ queryKey: ["orders"] });
      }
    };

    socket.on("order-update", handleOrderUpdate);

    return () => {
      socket.off("order-update", handleOrderUpdate);
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, [canManageOrders, queryClient]);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: [
      "orders",
      {
        page: currentPage,
        limit: perPage,
        orderStatus: selectedOrderStatus || undefined,
        paymentStatus: selectedPaymentStatus || undefined,
      },
    ],
    queryFn: async () => {
      const res = await getOrders({
        page: currentPage,
        limit: perPage,
        orderStatus: selectedOrderStatus || undefined,
        paymentStatus: selectedPaymentStatus || undefined,
      });
      return res.data;
    },
    enabled: canManageOrders,
    placeholderData: (previousData) => previousData,
    retry: 1,
  });

  if (!currentUser) {
    return <FullScreenLoader />;
  }

  if (!canManageOrders) {
    return <Navigate to="/" replace />;
  }

  const ordersList = data?.orders ?? [];
  const totalOrders = data?.total ?? 0;

  const activeOnPage = ordersList.filter(
    (o) => o.orderStatus !== "delivered" && o.orderStatus !== "cancelled"
  ).length;
  const paidOnPage = ordersList.filter(
    (o) => o.paymentStatus === "paid"
  ).length;
  const deliveredOnPage = ordersList.filter(
    (o) => o.orderStatus === "delivered"
  ).length;

  const handleResetFilters = () => {
    setSelectedOrderStatus("");
    setSelectedPaymentStatus("");
    if (currentPage !== 1) setCurrentPage(1);
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: "Dashboard", to: "/" }, { label: "Orders" }]} />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Orders
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
              {totalOrders} Orders
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Review incoming customer orders, verify payments, and update fulfillment status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3 py-2 rounded-xl border border-border/80 bg-white text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`size-3.5 text-muted-foreground ${
              isFetching ? "animate-spin text-primary" : ""
            }`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {liveNotice && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 text-emerald-950 flex flex-wrap items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-3 text-xs">
            <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-600 text-white shrink-0">
              <Bell className="size-4" />
            </div>
            <div>
              <p className="font-bold">{liveNotice.title}</p>
              <p className="text-emerald-800 mt-0.5">{liveNotice.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {liveNotice.orderId && (
              <Link
                to={`/orders/${encodeURIComponent(liveNotice.orderId)}`}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
              >
                View Order
              </Link>
            )}
            <button
              type="button"
              onClick={() => setLiveNotice(null)}
              aria-label="Dismiss notification"
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      {isError && (
        <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/70 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="size-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-amber-950">
                Unable to load orders from Order Service
              </p>
              <p className="text-amber-800/90 mt-0.5">
                {(error as Error)?.message ||
                  "Network error fetching /api/order/orders"}
                . Ensure Order Service and Kong Gateway are running.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-amber-950 hover:bg-amber-100/50 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Matching
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ShoppingBag className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {totalOrders}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Orders matching current filters
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-amber-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              In Progress (Page)
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <Clock className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {activeOnPage}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Received, confirmed, or in transit
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-emerald-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Paid (Page)
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {paidOnPage}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Verified online payments
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-blue-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Delivered (Page)
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
              <PackageCheck className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {deliveredOnPage}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Completed fulfillments
          </p>
        </div>
      </div>

      {/* Main Orders Table Card */}
      <div className="rounded-2xl border border-border/80 bg-white shadow-sm overflow-hidden">
        {/* Filter Bar */}
        <div className="px-4 sm:px-6 py-4 border-b border-border/80 bg-muted/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Filter className="size-3.5" />
              <span>Filter:</span>
            </div>

            <select
              aria-label="Filter by order status"
              value={selectedOrderStatus}
              onChange={(e) => {
                setSelectedOrderStatus(e.target.value as OrderStatus | "");
                if (currentPage !== 1) setCurrentPage(1);
              }}
              className="h-8.5 px-3 rounded-xl border border-border/80 bg-white text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              <option value="">All Order Statuses</option>
              {ORDER_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by payment status"
              value={selectedPaymentStatus}
              onChange={(e) => {
                setSelectedPaymentStatus(e.target.value as PaymentStatus | "");
                if (currentPage !== 1) setCurrentPage(1);
              }}
              className="h-8.5 px-3 rounded-xl border border-border/80 bg-white text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
            >
              <option value="">All Payment Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          {(selectedOrderStatus || selectedPaymentStatus) && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/80 bg-white text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 cursor-pointer"
            >
              <RotateCcw className="size-3" />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Top Progress Bar */}
        <div className="h-0.5 w-full bg-transparent overflow-hidden relative">
          {isFetching && (
            <div className="h-full w-full bg-gradient-to-r from-primary via-amber-400 to-primary animate-pulse" />
          )}
        </div>

        {/* Table Body */}
        <div className="relative min-h-[380px] overflow-x-auto flex flex-col justify-between">
          {isFetching && !isLoading && (
            <TablePaginationLoader message={`Loading page ${currentPage}...`} />
          )}

          {isLoading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/75 backdrop-blur-[1px]">
              <div className="size-8 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
            </div>
          )}

          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-border/80 bg-muted/20 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="py-3.5 px-4 sm:px-6">Order ID</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Address</th>
                <th className="py-3.5 px-4">Payment</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Total</th>
                <th className="py-3.5 px-4 hidden lg:table-cell">Created At</th>
                <th className="py-3.5 px-4 text-right sm:pr-6">Actions</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-border/60 text-xs transition-opacity duration-200 ${
                isFetching ? "opacity-35 pointer-events-none" : "opacity-100"
              }`}
            >
              {isLoading ? (
                Array.from({ length: Math.min(perPage, 6) }).map((_, i) => (
                  <tr key={`skeleton-${i}`} className="animate-pulse">
                    <td className="py-4 px-4 sm:px-6">
                      <div className="h-3.5 w-32 bg-muted/70 rounded" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 w-28 bg-muted/70 rounded" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 w-40 bg-muted/60 rounded" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 w-24 bg-muted/60 rounded-full" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-5 w-24 bg-muted/60 rounded-full" />
                    </td>
                    <td className="py-4 px-4">
                      <div className="h-3.5 w-16 bg-muted/60 rounded" />
                    </td>
                    <td className="py-4 px-4 hidden lg:table-cell">
                      <div className="h-3.5 w-28 bg-muted/50 rounded" />
                    </td>
                    <td className="py-4 px-4 text-right sm:pr-6">
                      <div className="h-7 w-16 bg-muted/50 rounded-lg ml-auto" />
                    </td>
                  </tr>
                ))
              ) : ordersList.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-14 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <ShoppingBag className="size-8 text-muted-foreground/40" />
                      <p className="font-semibold text-foreground text-sm">
                        No orders found
                      </p>
                      <p className="text-xs text-muted-foreground max-w-sm">
                        {selectedOrderStatus || selectedPaymentStatus
                          ? "No orders match your current filter selection."
                          : "Customer orders will appear here once placed."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                ordersList.map((order) => {
                  const customer = getOrderCustomerDisplay(order);
                  const orderStatusBadge =
                    ORDER_STATUS_BADGE_MAP[order.orderStatus] ??
                    ORDER_STATUS_BADGE_MAP.received;
                  const paymentStatusBadge =
                    PAYMENT_STATUS_BADGE_MAP[order.paymentStatus] ??
                    PAYMENT_STATUS_BADGE_MAP.pending;

                  return (
                    <tr
                      key={order._id}
                      className="hover:bg-muted/30 transition-colors group"
                    >
                      <td className="py-3.5 px-4 sm:px-6 font-mono font-semibold text-foreground">
                        <Link
                          to={`/orders/${encodeURIComponent(order._id)}`}
                          className="hover:text-primary hover:underline"
                          title={order._id}
                        >
                          #{order._id.slice(-8)}
                        </Link>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-foreground">
                          {customer.fullName}
                        </div>
                        {customer.email && (
                          <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                            {customer.email}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <p
                          className="max-w-[200px] truncate text-muted-foreground"
                          title={order.address}
                        >
                          {order.address}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-col items-start gap-1">
                          <span className="font-medium text-foreground">
                            {PAYMENT_MODE_LABELS[order.paymentMode] ??
                              order.paymentMode}
                          </span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${paymentStatusBadge.className}`}
                          >
                            {paymentStatusBadge.label}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${orderStatusBadge.className}`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${orderStatusBadge.dotClassName}`}
                          />
                          {orderStatusBadge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-foreground">
                        {formatInr(order.total)}
                      </td>

                      <td className="py-3.5 px-4 hidden lg:table-cell text-muted-foreground">
                        {formatOrderDateTime(order.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-right sm:pr-6">
                        <Link
                          to={`/orders/${encodeURIComponent(order._id)}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border/80 bg-white text-xs font-semibold text-foreground hover:bg-muted/60 hover:border-primary/40 transition-colors"
                        >
                          <Eye className="size-3.5 text-muted-foreground" />
                          <span>Details</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          <Pagination
            currentPage={currentPage}
            perPage={perPage}
            totalCount={totalOrders}
            isFetching={isFetching}
            itemLabel="orders"
            onPageChange={setCurrentPage}
            onPerPageChange={setPerPage}
          />
        </div>
      </div>
    </div>
  );
};

export default Orders;
