import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  BarChart3,
  Download,
  IndianRupee,
  Package,
  RefreshCw,
  ShoppingBag,
  Tag,
  TrendingDown,
  TrendingUp,
  Users as UsersIcon,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getCategories,
  getCoupons,
  getOrders,
  getProducts,
  getUsers,
} from "@/http/api";
import { extractApiErrorMessage } from "@/lib/utils";
import { useAuthStore } from "@/store";
import { FullScreenLoader } from "@/components/common/LoadingSpinner";
import type { Order, OrderStatus } from "@/types";
import { formatInr } from "../orders/orderConstants";

type DateRangeKey = "7d" | "30d" | "90d" | "all";
type TrendMetric = "revenue" | "orders";

const RANGE_OPTIONS: ReadonlyArray<{ key: DateRangeKey; label: string; days: number | null }> = [
  { key: "7d", label: "7D", days: 7 },
  { key: "30d", label: "30D", days: 30 },
  { key: "90d", label: "90D", days: 90 },
  { key: "all", label: "All Time", days: null },
];

const STATUS_META: Record<OrderStatus, { label: string; color: string }> = {
  received: { label: "Received", color: "#F59E0B" },
  confirmed: { label: "Confirmed", color: "#3B82F6" },
  prepared: { label: "Prepared", color: "#8B5CF6" },
  out_for_delivery: { label: "Out for Delivery", color: "#0EA5E9" },
  delivered: { label: "Delivered", color: "#10B981" },
  cancelled: { label: "Cancelled", color: "#EF4444" },
};

const PAYMENT_STATUS_COLORS: Record<string, string> = {
  paid: "#10B981",
  pending: "#F59E0B",
  failed: "#EF4444",
};

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
}

function formatCompactInr(value: number): string {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(value >= 10000 ? 0 : 1)}k`;
  return `₹${Math.round(value)}`;
}

function escapeCsvCell(value: string | number): string {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

async function fetchAllOrders(): Promise<Order[]> {
  const pageSize = 100;
  const maxPages = 10;
  const firstRes = await getOrders({ page: 1, limit: pageSize });
  const firstData = firstRes.data;
  const collected: Order[] = [...(firstData.orders ?? [])];
  const total = firstData.total ?? collected.length;
  const totalPages = Math.min(maxPages, Math.ceil(total / pageSize));

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, idx) =>
        getOrders({ page: idx + 2, limit: pageSize }).then(
          (res) => res.data.orders ?? []
        )
      )
    );
    for (const batch of rest) {
      collected.push(...batch);
    }
  }

  return collected;
}

interface TooltipPayloadEntry {
  name?: string;
  value?: number;
  color?: string;
  payload?: Record<string, unknown>;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadEntry[];
  mode?: "currency" | "count" | "product" | "payment";
}

function ChartTooltip({ active, label, payload, mode }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  if (mode === "product") {
    const row = payload[0]?.payload as
      | { fullName?: string; revenue?: number; units?: number }
      | undefined;
    if (!row) return null;
    return (
      <div className="rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs shadow-lg">
        <p className="font-semibold text-foreground">{row.fullName}</p>
        <p className="mt-1 text-muted-foreground">
          Revenue:{" "}
          <span className="font-bold text-emerald-700">
            {formatInr(Number(row.revenue ?? 0))}
          </span>
        </p>
        <p className="text-muted-foreground">
          Quantity Sold:{" "}
          <span className="font-semibold text-foreground">
            {Number(row.units ?? 0)} L / units
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs shadow-lg">
      {label && <p className="mb-1.5 font-semibold text-foreground">{label}</p>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name ?? "val"}-${idx}`} className="flex items-center gap-2">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: entry.color || "#10B981" }}
            />
            <span className="text-muted-foreground">{entry.name}:</span>
            <span className="font-bold text-foreground">
              {mode === "currency"
                ? formatInr(Number(entry.value ?? 0))
                : Number(entry.value ?? 0).toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const Analytics = () => {
  const { user } = useAuthStore();
  const isAdmin = user?.role?.toLowerCase() === "admin";

  const [range, setRange] = useState<DateRangeKey>("30d");
  const [trendMetric, setTrendMetric] = useState<TrendMetric>("revenue");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const {
    data: allOrders = [],
    isLoading: isOrdersLoading,
    isFetching: isOrdersFetching,
    error: ordersError,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: ["analytics-orders"],
    queryFn: fetchAllOrders,
    staleTime: 30 * 1000,
    retry: 1,
  });

  const { data: productsData } = useQuery({
    queryKey: ["analytics-products"],
    queryFn: async () => (await getProducts({ page: 1, limit: 200 })).data,
    staleTime: 60 * 1000,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["analytics-categories"],
    queryFn: async () => (await getCategories()).data,
    staleTime: 5 * 60 * 1000,
  });

  const { data: usersData } = useQuery({
    queryKey: ["analytics-users"],
    queryFn: async () =>
      (await getUsers({ currentPage: 1, perPage: 100 })).data,
    enabled: isAdmin,
    staleTime: 60 * 1000,
  });

  const { data: coupons = [] } = useQuery({
    queryKey: ["analytics-coupons"],
    queryFn: async () => (await getCoupons()).data.coupons ?? [],
    enabled: isAdmin,
    staleTime: 60 * 1000,
  });

  const rangeDays = RANGE_OPTIONS.find((r) => r.key === range)?.days ?? null;

  const { filteredOrders, previousOrders } = useMemo(() => {
    if (rangeDays === null) {
      return { filteredOrders: allOrders, previousOrders: [] as Order[] };
    }

    const now = new Date();
    const startCurrent = new Date(now);
    startCurrent.setHours(0, 0, 0, 0);
    startCurrent.setDate(startCurrent.getDate() - (rangeDays - 1));

    const startPrevious = new Date(startCurrent);
    startPrevious.setDate(startPrevious.getDate() - rangeDays);

    const current: Order[] = [];
    const previous: Order[] = [];

    for (const order of allOrders) {
      const created = new Date(order.createdAt);
      if (Number.isNaN(created.getTime())) continue;
      if (created >= startCurrent) {
        current.push(order);
      } else if (created >= startPrevious && created < startCurrent) {
        previous.push(order);
      }
    }

    return { filteredOrders: current, previousOrders: previous };
  }, [allOrders, rangeDays]);

  const analytics = useMemo(() => {
    const validOrders = filteredOrders.filter(
      (o) => o.orderStatus !== "cancelled"
    );
    const prevValidOrders = previousOrders.filter(
      (o) => o.orderStatus !== "cancelled"
    );

    const revenue = validOrders.reduce((sum, o) => sum + (o.total || 0), 0);
    const prevRevenue = prevValidOrders.reduce(
      (sum, o) => sum + (o.total || 0),
      0
    );

    const gstCollected = validOrders.reduce(
      (sum, o) => sum + (o.taxes || 0),
      0
    );
    const shippingCollected = validOrders.reduce(
      (sum, o) => sum + (o.deliveryCharges || 0),
      0
    );
    const totalDiscounts = validOrders.reduce(
      (sum, o) => sum + (o.discountTotal || 0),
      0
    );
    const deliveredCount = filteredOrders.filter(
      (o) => o.orderStatus === "delivered"
    ).length;
    const paidCount = filteredOrders.filter(
      (o) => o.paymentStatus === "paid"
    ).length;
    const aov = validOrders.length > 0 ? revenue / validOrders.length : 0;
    const prevAov =
      prevValidOrders.length > 0 ? prevRevenue / prevValidOrders.length : 0;

    const pctDelta = (curr: number, prev: number): number | null => {
      if (rangeDays === null) return null;
      if (prev === 0) return curr > 0 ? 100 : 0;
      return Number((((curr - prev) / prev) * 100).toFixed(1));
    };

    // Time-series trend data
    const dailyMap = new Map<
      string,
      { dateKey: string; label: string; revenue: number; orders: number }
    >();

    if (rangeDays !== null) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = rangeDays - 1; i >= 0; i -= 1) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const key = toDateKey(d);
        dailyMap.set(key, {
          dateKey: key,
          label: formatShortDate(key),
          revenue: 0,
          orders: 0,
        });
      }
    }

    for (const order of validOrders) {
      const created = new Date(order.createdAt);
      if (Number.isNaN(created.getTime())) continue;
      const key = toDateKey(created);
      const bucket = dailyMap.get(key) ?? {
        dateKey: key,
        label: formatShortDate(key),
        revenue: 0,
        orders: 0,
      };
      bucket.revenue += order.total || 0;
      bucket.orders += 1;
      dailyMap.set(key, bucket);
    }

    const trendData = Array.from(dailyMap.values()).sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );

    // Order Status donut
    const statusCounts: Record<OrderStatus, number> = {
      received: 0,
      confirmed: 0,
      prepared: 0,
      out_for_delivery: 0,
      delivered: 0,
      cancelled: 0,
    };
    for (const order of filteredOrders) {
      if (order.orderStatus in statusCounts) {
        statusCounts[order.orderStatus] += 1;
      }
    }
    const statusData = (Object.keys(STATUS_META) as OrderStatus[])
      .map((status) => ({
        status,
        name: STATUS_META[status].label,
        value: statusCounts[status],
        color: STATUS_META[status].color,
      }))
      .filter((entry) => entry.value > 0);

    // Top products by revenue
    const productStats = new Map<
      string,
      { fullName: string; name: string; revenue: number; units: number }
    >();
    for (const order of validOrders) {
      for (const item of order.cart ?? []) {
        const key = item.productId || item.name;
        const fullName = item.name || "Product";
        const shortName =
          fullName.length > 18 ? `${fullName.slice(0, 17)}…` : fullName;
        const existing = productStats.get(key) ?? {
          fullName,
          name: shortName,
          revenue: 0,
          units: 0,
        };
        existing.revenue += (item.price || 0) * (item.quantity || 1);
        existing.units += item.quantity || 1;
        productStats.set(key, existing);
      }
    }
    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);

    // Payment mode & status breakdown
    const paymentStatusMap = new Map<string, number>([
      ["paid", 0],
      ["pending", 0],
      ["failed", 0],
    ]);
    let onlineCount = 0;
    let onlineRevenue = 0;
    let codCount = 0;
    let codRevenue = 0;

    for (const order of filteredOrders) {
      const pStatus = order.paymentStatus || "pending";
      paymentStatusMap.set(pStatus, (paymentStatusMap.get(pStatus) ?? 0) + 1);
      if (order.orderStatus === "cancelled") continue;
      if (order.paymentMode === "cod") {
        codCount += 1;
        codRevenue += order.total || 0;
      } else {
        onlineCount += 1;
        onlineRevenue += order.total || 0;
      }
    }

    const paymentStatusData = Array.from(paymentStatusMap.entries()).map(
      ([status, count]) => ({
        name: status.charAt(0).toUpperCase() + status.slice(1),
        count,
        color: PAYMENT_STATUS_COLORS[status] ?? "#9CA3AF",
      })
    );

    const paymentModeSummary = [
      { label: "Online (Razorpay)", count: onlineCount, revenue: onlineRevenue },
      { label: "Cash on Delivery", count: codCount, revenue: codRevenue },
    ];

    // Coupon usage summary
    const couponMap = new Map<
      string,
      { code: string; uses: number; discount: number; revenue: number }
    >();
    for (const order of validOrders) {
      const code = order.couponCode?.trim().toUpperCase() || "No Coupon";
      const existing = couponMap.get(code) ?? {
        code,
        uses: 0,
        discount: 0,
        revenue: 0,
      };
      existing.uses += 1;
      existing.discount += order.discountTotal || 0;
      existing.revenue += order.total || 0;
      couponMap.set(code, existing);
    }
    const couponUsage = Array.from(couponMap.values()).sort(
      (a, b) => b.revenue - a.revenue
    );

    return {
      revenue,
      revenueDelta: pctDelta(revenue, prevRevenue),
      totalOrders: filteredOrders.length,
      validOrdersCount: validOrders.length,
      ordersDelta: pctDelta(validOrders.length, prevValidOrders.length),
      deliveredCount,
      paidCount,
      paidRate:
        filteredOrders.length > 0
          ? Math.round((paidCount / filteredOrders.length) * 100)
          : 0,
      aov,
      aovDelta: pctDelta(aov, prevAov),
      gstCollected,
      shippingCollected,
      totalDiscounts,
      trendData,
      statusData,
      topProducts,
      paymentStatusData,
      paymentModeSummary,
      couponUsage,
    };
  }, [filteredOrders, previousOrders, rangeDays]);

  const catalogSnapshot = useMemo(() => {
    const products = productsData?.data ?? [];
    const published = products.filter((p) => p.isPublish !== false).length;
    const categoryCounts = categories.map((cat) => ({
      id: cat._id,
      name: cat.name,
      count: products.filter(
        (p) =>
          p.categoryId === cat._id ||
          p.category?._id === cat._id
      ).length,
    }));
    const activePromos = coupons.filter(
      (c) =>
        c.isActive !== false &&
        new Date(c.validUpto).getTime() >= nowMs
    ).length;

    return {
      totalProducts: products.length,
      published,
      categoryCounts,
      totalUsers: usersData?.total ?? 0,
      activePromos,
    };
  }, [productsData, categories, usersData, coupons, nowMs]);

  const handleExportCsv = () => {
    const headers = [
      "Order ID",
      "Date",
      "Order Status",
      "Payment Mode",
      "Payment Status",
      "Coupon Code",
      "Subtotal (INR)",
      "Discount (INR)",
      "Shipping (INR)",
      "GST (INR)",
      "Total (INR)",
    ];
    const rows = filteredOrders.map((o) => [
      o._id,
      new Date(o.createdAt).toISOString(),
      o.orderStatus,
      o.paymentMode,
      o.paymentStatus,
      o.couponCode ?? "",
      o.subtotal,
      o.discountTotal,
      o.deliveryCharges,
      o.taxes,
      o.total,
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map(escapeCsvCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `she-analytics-${range}-${toDateKey(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isOrdersLoading) {
    return <FullScreenLoader />;
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Live revenue, order pipeline, product velocity, GST, and coupon
            performance from your store.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Date Range Segmented Control */}
          <div
            role="group"
            aria-label="Date range"
            className="inline-flex rounded-xl border border-border bg-white p-1"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRange(opt.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-foreground text-white shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setNowMs(Date.now());
              void refetchOrders();
            }}
            disabled={isOrdersFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted/50 disabled:opacity-60"
          >
            <RefreshCw
              className={`size-3.5 ${isOrdersFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredOrders.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-foreground px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <Download className="size-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {ordersError && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          <AlertCircle className="size-4 shrink-0" />
          <span>
            {extractApiErrorMessage(ordersError, "Could not load order analytics.")}
          </span>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Gross Revenue"
          value={formatInr(analytics.revenue)}
          delta={analytics.revenueDelta}
          subtitle={`GST ${formatInr(analytics.gstCollected)} · Ship ${formatInr(analytics.shippingCollected)}`}
          icon={<IndianRupee className="size-4 text-emerald-600" />}
          iconBg="bg-emerald-50"
        />
        <KpiCard
          title="Orders Placed"
          value={analytics.totalOrders.toLocaleString("en-IN")}
          delta={analytics.ordersDelta}
          subtitle={`${analytics.deliveredCount} delivered · ${analytics.validOrdersCount} active/valid`}
          icon={<ShoppingBag className="size-4 text-blue-600" />}
          iconBg="bg-blue-50"
        />
        <KpiCard
          title="Avg Order Value"
          value={formatInr(Math.round(analytics.aov))}
          delta={analytics.aovDelta}
          subtitle={`Based on ${analytics.validOrdersCount} non-cancelled order(s)`}
          icon={<BarChart3 className="size-4 text-violet-600" />}
          iconBg="bg-violet-50"
        />
        <KpiCard
          title="Paid Rate & Discounts"
          value={`${analytics.paidRate}%`}
          delta={null}
          subtitle={`${analytics.paidCount} paid · Discounts ${formatInr(analytics.totalDiscounts)}`}
          icon={<Tag className="size-4 text-amber-600" />}
          iconBg="bg-amber-50"
        />
      </div>

      {/* Row 1: Revenue/Orders Trend + Order Status Donut */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-border bg-white p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                {trendMetric === "revenue"
                  ? "Revenue Trend"
                  : "Order Volume Trend"}
              </h2>
              <p className="text-xs text-muted-foreground">
                Excludes cancelled orders
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-muted/30 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTrendMetric("revenue")}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  trendMetric === "revenue"
                    ? "bg-white text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setTrendMetric("orders")}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  trendMetric === "orders"
                    ? "bg-white text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Orders
              </button>
            </div>
          </div>

          <div className="mt-5 h-[280px] w-full min-w-0">
            {analytics.trendData.length === 0 ? (
              <EmptyChartState message="No orders recorded in this period." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={analytics.trendData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="sheRevGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="sheOrdGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    allowDecimals={trendMetric === "revenue"}
                    tickFormatter={(val: number) =>
                      trendMetric === "revenue"
                        ? formatCompactInr(val)
                        : String(val)
                    }
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        mode={trendMetric === "revenue" ? "currency" : "count"}
                      />
                    }
                  />
                  {trendMetric === "revenue" ? (
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      fill="url(#sheRevGrad)"
                      activeDot={{ r: 5 }}
                    />
                  ) : (
                    <Area
                      type="monotone"
                      dataKey="orders"
                      name="Orders"
                      stroke="#3B82F6"
                      strokeWidth={2.5}
                      fill="url(#sheOrdGrad)"
                      activeDot={{ r: 5 }}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-white p-5 xl:col-span-4">
          <h2 className="text-sm font-bold text-foreground">
            Order Status Breakdown
          </h2>
          <p className="text-xs text-muted-foreground">
            Distribution across fulfillment stages
          </p>

          <div className="relative mt-4 h-[210px] w-full min-w-0">
            {analytics.statusData.length === 0 ? (
              <EmptyChartState message="No orders yet." />
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.statusData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={86}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {analytics.statusData.map((entry) => (
                        <Cell key={entry.status} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip mode="count" />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-bold text-foreground">
                    {analytics.totalOrders}
                  </span>
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Orders
                  </span>
                </div>
              </>
            )}
          </div>

          {analytics.statusData.length > 0 && (
            <ul className="mt-3 space-y-2 text-xs">
              {analytics.statusData.map((entry) => {
                const pct =
                  analytics.totalOrders > 0
                    ? Math.round((entry.value / analytics.totalOrders) * 100)
                    : 0;
                return (
                  <li
                    key={entry.status}
                    className="flex items-center justify-between"
                  >
                    <span className="flex items-center gap-2 text-foreground">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: entry.color }}
                      />
                      {entry.name}
                    </span>
                    <span className="font-semibold text-muted-foreground">
                      {entry.value}{" "}
                      <span className="font-normal">({pct}%)</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Row 2: Top Products + Payment Analytics */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-border bg-white p-5 xl:col-span-7">
          <h2 className="text-sm font-bold text-foreground">
            Top Products by Revenue
          </h2>
          <p className="text-xs text-muted-foreground">
            Highest-earning SKUs from non-cancelled orders
          </p>

          <div className="mt-5 h-[260px] w-full min-w-0">
            {analytics.topProducts.length === 0 ? (
              <EmptyChartState message="Product revenue will appear once orders are placed." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.topProducts}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val: number) => formatCompactInr(val)}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={126}
                    tick={{ fontSize: 11, fill: "#374151" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartTooltip mode="product" />} />
                  <Bar
                    dataKey="revenue"
                    name="Revenue"
                    fill="#10B981"
                    radius={[0, 8, 8, 0]}
                    barSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-white p-5 xl:col-span-5">
          <h2 className="text-sm font-bold text-foreground">
            Payment Methods &amp; Status
          </h2>
          <p className="text-xs text-muted-foreground">
            Razorpay vs Cash on Delivery &amp; settlement health
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {analytics.paymentModeSummary.map((mode) => (
              <div
                key={mode.label}
                className="rounded-xl border border-border/80 bg-muted/20 p-3.5"
              >
                <p className="text-[11px] font-medium text-muted-foreground">
                  {mode.label}
                </p>
                <p className="mt-1 text-lg font-bold text-foreground">
                  {formatInr(mode.revenue)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {mode.count} order{mode.count === 1 ? "" : "s"}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-4 h-[175px] w-full min-w-0">
            {analytics.totalOrders === 0 ? (
              <EmptyChartState message="No payment records yet." />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.paymentStatusData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#6B7280" }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip content={<ChartTooltip mode="count" />} />
                  <Bar
                    dataKey="count"
                    name="Orders"
                    radius={[8, 8, 0, 0]}
                    barSize={42}
                  >
                    {analytics.paymentStatusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      {/* Row 3: Coupon Impact + Catalog Snapshot */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <section className="min-w-0 rounded-2xl border border-border bg-white p-5 xl:col-span-7">
          <h2 className="text-sm font-bold text-foreground">
            Coupon &amp; Discount Impact
          </h2>
          <p className="text-xs text-muted-foreground">
            Orders, discount value, and revenue by applied promo code
          </p>

          <div className="mt-4 overflow-x-auto">
            {analytics.couponUsage.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                No order data available for this period.
              </p>
            ) : (
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 pr-3">Code</th>
                    <th className="px-3 py-2.5 text-right">Orders</th>
                    <th className="px-3 py-2.5 text-right">Discounts Given</th>
                    <th className="py-2.5 pl-3 text-right">Net Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {analytics.couponUsage.map((row) => (
                    <tr key={row.code}>
                      <td className="py-3 pr-3 font-mono font-semibold text-foreground">
                        {row.code}
                      </td>
                      <td className="px-3 py-3 text-right text-muted-foreground">
                        {row.uses}
                      </td>
                      <td className="px-3 py-3 text-right text-amber-700">
                        {formatInr(row.discount)}
                      </td>
                      <td className="py-3 pl-3 text-right font-semibold text-foreground">
                        {formatInr(row.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-border bg-white p-5 xl:col-span-5">
          <h2 className="text-sm font-bold text-foreground">
            Catalog &amp; Operations Snapshot
          </h2>
          <p className="text-xs text-muted-foreground">
            Live counts across products, categories, users, and promos
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Package className="size-3.5" />
                <span>Published SKUs</span>
              </div>
              <p className="mt-1 text-xl font-bold text-foreground">
                {catalogSnapshot.published}
                <span className="ml-1 text-xs font-normal text-muted-foreground">
                  / {catalogSnapshot.totalProducts}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <UsersIcon className="size-3.5" />
                <span>{isAdmin ? "Registered Users" : "Active Promos"}</span>
              </div>
              <p className="mt-1 text-xl font-bold text-foreground">
                {isAdmin
                  ? catalogSnapshot.totalUsers.toLocaleString("en-IN")
                  : catalogSnapshot.activePromos}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {catalogSnapshot.categoryCounts.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No categories configured.
              </p>
            ) : (
              catalogSnapshot.categoryCounts.map((cat) => {
                const maxCount = Math.max(
                  1,
                  ...catalogSnapshot.categoryCounts.map((c) => c.count)
                );
                const widthPct = Math.round((cat.count / maxCount) * 100);
                return (
                  <div key={cat.id} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="truncate font-medium text-foreground">
                        {cat.name}
                      </span>
                      <span className="text-muted-foreground">
                        {cat.count} SKU{cat.count === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

function KpiCard({
  title,
  value,
  delta,
  subtitle,
  icon,
  iconBg,
}: {
  title: string;
  value: string;
  delta: number | null;
  subtitle: string;
  icon: React.ReactNode;
  iconBg: string;
}) {
  return (
    <div className="rounded-2xl border border-border bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {title}
        </span>
        <span
          className={`flex size-8 items-center justify-center rounded-xl ${iconBg}`}
        >
          {icon}
        </span>
      </div>

      <div className="mt-2.5 flex items-baseline justify-between gap-2">
        <p className="text-2xl font-bold tracking-tight text-foreground">
          {value}
        </p>
        {delta !== null && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              delta >= 0
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {delta >= 0 ? (
              <TrendingUp className="size-3" />
            ) : (
              <TrendingDown className="size-3" />
            )}
            {delta >= 0 ? "+" : ""}
            {delta}%
          </span>
        )}
      </div>

      <p className="mt-1.5 text-[11px] text-muted-foreground">{subtitle}</p>
    </div>
  );
}

function EmptyChartState({ message }: { message: string }) {
  return (
    <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-border bg-muted/15 px-4 text-center text-xs text-muted-foreground">
      {message}
    </div>
  );
}

export default Analytics;
