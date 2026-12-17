import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ShoppingBag,
  Users as UsersIcon,
  Package,
  TrendingUp,
  ArrowUpRight,
  Layers,
  Eye,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { useAuthStore } from "@/store";
import { getCategories, getOrders, getProducts, getUsers } from "@/http/api";
import { extractApiErrorMessage } from "@/lib/utils";
import type { OrderStatus } from "@/types";
import {
  formatInr,
  formatOrderDateTime,
  getOrderCustomerDisplay,
  ORDER_STATUS_BADGE_MAP,
  PAYMENT_STATUS_BADGE_MAP,
} from "./orders/orderConstants";

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const FILTER_TABS: ReadonlyArray<{ value: "all" | OrderStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "received", label: "Received" },
  { value: "confirmed", label: "Confirmed" },
  { value: "prepared", label: "Prepared" },
  { value: "out_for_delivery", label: "Out For Delivery" },
  { value: "delivered", label: "Delivered" },
];

function HomePage() {
  const { user } = useAuthStore();
  const [selectedFilter, setSelectedFilter] = useState<"all" | OrderStatus>("all");
  const isAdmin = user?.role?.toLowerCase() === "admin";

  const {
    data: ordersData,
    isLoading: isOrdersLoading,
    isError: isOrdersError,
    error: ordersError,
  } = useQuery({
    queryKey: ["dashboard-orders"],
    queryFn: async () => {
      const res = await getOrders({ page: 1, limit: 100 });
      return res.data;
    },
    staleTime: 30 * 1000,
    retry: 1,
  });

  const { data: productsData, isLoading: isProductsLoading } = useQuery({
    queryKey: ["dashboard-products"],
    queryFn: async () => {
      const res = await getProducts({ page: 1, limit: 100 });
      return res.data;
    },
    staleTime: 60 * 1000,
    retry: 1,
  });

  const { data: categories = [], isLoading: isCategoriesLoading } = useQuery({
    queryKey: ["dashboard-categories"],
    queryFn: async () => {
      const res = await getCategories();
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const { data: usersData, isLoading: isUsersLoading } = useQuery({
    queryKey: ["dashboard-users"],
    queryFn: async () => {
      const res = await getUsers({ currentPage: 1, perPage: 100 });
      return res.data;
    },
    enabled: isAdmin,
    staleTime: 60 * 1000,
    retry: 1,
  });

  const orders = useMemo(() => ordersData?.orders ?? [], [ordersData]);
  const products = useMemo(() => productsData?.data ?? [], [productsData]);

  const metrics = useMemo(() => {
    const nonCancelledOrders = orders.filter((o) => o.orderStatus !== "cancelled");
    const activeOrdersCount = orders.filter(
      (o) => o.orderStatus !== "delivered" && o.orderStatus !== "cancelled"
    ).length;
    const paidOrdersCount = nonCancelledOrders.filter(
      (o) => o.paymentStatus === "paid"
    ).length;
    const totalRevenue = nonCancelledOrders.reduce(
      (sum, o) => sum + (Number(o.total) || 0),
      0
    );
    const avgOrderValue =
      nonCancelledOrders.length > 0
        ? Math.round(totalRevenue / nonCancelledOrders.length)
        : 0;

    const publishedProductsCount = products.filter((p) => p.isPublish).length;

    const usersList = usersData?.data ?? [];
    const totalUsers = usersData?.total ?? usersList.length;
    const customerUsersCount = usersList.filter(
      (u) => u.role?.toLowerCase() === "customer"
    ).length;

    return {
      totalOrders: ordersData?.total ?? orders.length,
      activeOrdersCount,
      paidOrdersCount,
      totalRevenue,
      avgOrderValue,
      totalProducts: productsData?.total ?? products.length,
      publishedProductsCount,
      totalCategories: categories.length,
      totalUsers,
      customerUsersCount,
    };
  }, [orders, ordersData, products, productsData, categories.length, usersData]);

  const weeklySales = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = Array.from({ length: 7 }, (_, idx) => {
      const date = new Date(today);
      date.setDate(today.getDate() - (6 - idx));
      const key = toLocalDateKey(date);
      return {
        key,
        label: date.toLocaleDateString("en-IN", { weekday: "short" }),
        amount: 0,
        orderCount: 0,
      };
    });

    const dayMap = new Map(days.map((d) => [d.key, d]));

    for (const order of orders) {
      if (order.orderStatus === "cancelled" || !order.createdAt) continue;
      const orderDate = new Date(order.createdAt);
      if (Number.isNaN(orderDate.getTime())) continue;
      const bucket = dayMap.get(toLocalDateKey(orderDate));
      if (bucket) {
        bucket.amount += Number(order.total) || 0;
        bucket.orderCount += 1;
      }
    }

    const maxAmount = Math.max(...days.map((d) => d.amount), 0);
    const weeklyTotal = days.reduce((sum, d) => sum + d.amount, 0);
    const ordersToday = days[days.length - 1]?.orderCount ?? 0;

    return {
      days: days.map((d) => ({
        ...d,
        height: maxAmount > 0 ? Math.max(8, Math.round((d.amount / maxAmount) * 100)) : 0,
      })),
      weeklyTotal,
      ordersToday,
    };
  }, [orders]);

  const topProducts = useMemo(() => {
    const productStats = new Map<
      string,
      { key: string; name: string; quantity: number; revenue: number }
    >();

    for (const order of orders) {
      if (order.orderStatus === "cancelled") continue;
      for (const item of order.cart ?? []) {
        const key = item.productId || item.name;
        const existing = productStats.get(key) ?? {
          key,
          name: item.name,
          quantity: 0,
          revenue: 0,
        };
        existing.quantity += Number(item.quantity) || 0;
        existing.revenue += (Number(item.price) || 0) * (Number(item.quantity) || 0);
        productStats.set(key, existing);
      }
    }

    const sorted = Array.from(productStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);
    const topRevenue = sorted[0]?.revenue ?? 0;

    return sorted.map((item) => ({
      ...item,
      share: topRevenue > 0 ? Math.round((item.revenue / topRevenue) * 100) : 0,
    }));
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const list =
      selectedFilter === "all"
        ? orders
        : orders.filter((o) => o.orderStatus === selectedFilter);
    return list.slice(0, 8);
  }, [orders, selectedFilter]);

  const statCards = [
    {
      label: "Total Orders",
      value: isOrdersLoading ? "—" : metrics.totalOrders.toLocaleString("en-IN"),
      subtext: isOrdersLoading
        ? "Loading orders..."
        : `${metrics.activeOrdersCount} active in pipeline`,
      icon: ShoppingBag,
      href: "/orders",
    },
    isAdmin
      ? {
          label: "Registered Users",
          value: isUsersLoading ? "—" : metrics.totalUsers.toLocaleString("en-IN"),
          subtext: isUsersLoading
            ? "Loading users..."
            : `${metrics.customerUsersCount} customers on page`,
          icon: UsersIcon,
          href: "/users",
        }
      : {
          label: "Categories",
          value: isCategoriesLoading ? "—" : metrics.totalCategories.toLocaleString("en-IN"),
          subtext: "Configured product categories",
          icon: Layers,
          href: "/products",
        },
    {
      label: "Catalog Products",
      value: isProductsLoading ? "—" : metrics.totalProducts.toLocaleString("en-IN"),
      subtext: isProductsLoading
        ? "Loading catalog..."
        : `${metrics.publishedProductsCount} published · ${metrics.totalCategories} categories`,
      icon: Package,
      href: "/products",
    },
    {
      label: "Order Revenue",
      value: isOrdersLoading ? "—" : formatInr(metrics.totalRevenue),
      subtext: isOrdersLoading
        ? "Calculating revenue..."
        : `${metrics.paidOrdersCount} paid (non-cancelled)`,
      icon: TrendingUp,
      href: "/orders",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-border/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Welcome back{user?.firstname ? `, ${user.firstname}` : ""}
            </h1>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary capitalize">
              {user?.role || "Admin"}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Live overview of orders, catalog inventory, and revenue.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/50 border border-border/70 text-xs text-muted-foreground font-medium">
            <Calendar className="size-3.5 text-primary" />
            <span>
              Today,{" "}
              {new Date().toLocaleDateString("en-IN", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
        </div>
      </div>

      {/* Live API KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              to={stat.href}
              className="bg-white rounded-2xl border border-border/80 p-5 shadow-xs hover:border-primary/40 transition-all hover:shadow-sm block"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {stat.label}
                </span>
                <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-foreground mt-3 tracking-tight">
                {stat.value}
              </p>
              <p className="text-xs text-muted-foreground mt-2">{stat.subtext}</p>
            </Link>
          );
        })}
      </div>

      {/* Main Grid: Recent Orders + Weekly Sales & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Recent Orders Table */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-border/80 shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-border/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-foreground tracking-tight flex items-center gap-2">
                Recent Orders
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {filteredOrders.length}
                </span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Latest orders from the Order Service.
              </p>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {FILTER_TABS.map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setSelectedFilter(filter.value)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    selectedFilter === filter.value
                      ? "bg-primary text-white shadow-xs"
                      : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>

          {isOrdersError ? (
            <div className="p-8 text-center text-xs text-rose-700 flex flex-col items-center gap-2">
              <AlertCircle className="size-5 text-rose-500" />
              <p>{extractApiErrorMessage(ordersError, "Unable to load recent orders.")}</p>
            </div>
          ) : isOrdersLoading ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              Loading recent orders...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              {orders.length === 0
                ? "No orders yet. Customer and dealer orders will appear here."
                : "No orders match the selected status filter."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/30 text-muted-foreground font-semibold border-b border-border/70">
                  <tr>
                    <th className="py-3 px-4 sm:px-6">Order ID</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Items</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredOrders.map((order) => {
                    const statusBadge = ORDER_STATUS_BADGE_MAP[order.orderStatus];
                    const paymentBadge = PAYMENT_STATUS_BADGE_MAP[order.paymentStatus];
                    const customer = getOrderCustomerDisplay(order);
                    const totalQty = (order.cart ?? []).reduce(
                      (sum, item) => sum + (Number(item.quantity) || 0),
                      0
                    );
                    const firstItemName = order.cart?.[0]?.name || "Order item";
                    const itemSummary =
                      (order.cart?.length ?? 0) > 1
                        ? `${firstItemName} + ${order.cart.length - 1} more`
                        : firstItemName;

                    return (
                      <tr
                        key={order._id}
                        className="hover:bg-muted/20 transition-colors group"
                      >
                        <td className="py-3.5 px-4 sm:px-6">
                          <span className="font-bold text-foreground font-mono">
                            #{order._id.slice(-8)}
                          </span>
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {formatOrderDateTime(order.createdAt)}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-foreground max-w-[180px] truncate">
                            {customer.fullName}
                          </p>
                          <p className="text-[11px] text-muted-foreground max-w-[180px] truncate">
                            {customer.email || order.address}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <p className="text-foreground max-w-[200px] truncate font-medium">
                            {itemSummary}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {totalQty} unit{totalQty === 1 ? "" : "s"}
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <span className="font-bold text-foreground text-sm">
                            {formatInr(order.total)}
                          </span>
                          <p className="mt-0.5">
                            <span
                              className={`inline-block rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${paymentBadge.className}`}
                            >
                              {paymentBadge.label}
                            </span>
                          </p>
                        </td>

                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusBadge.className}`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${statusBadge.dotClassName}`}
                            />
                            {statusBadge.label}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 text-right">
                          <Link
                            to={`/orders/${order._id}`}
                            title="View order details"
                            className="inline-flex p-1.5 rounded-lg border border-border/80 bg-white hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
                          >
                            <Eye className="size-3.5" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="p-4 border-t border-border/70 flex items-center justify-between text-xs text-muted-foreground bg-muted/10">
            <span>
              Showing {filteredOrders.length} of {metrics.totalOrders} orders
            </span>
            <Link
              to="/orders"
              className="flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              <span>View Full Order Ledger</span>
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {/* RIGHT COLUMN: Weekly Sales & Top Products */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-border/80 p-5 sm:p-6 shadow-xs">
            <div className="mb-4">
              <h3 className="text-base font-bold text-foreground tracking-tight">
                Last 7 Days Sales
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Daily invoiced order totals
              </p>
            </div>

            <div className="mb-6">
              <span className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                {isOrdersLoading ? "—" : formatInr(weeklySales.weeklyTotal)}
              </span>
              <p className="text-xs text-muted-foreground mt-0.5">
                Non-cancelled orders in the past 7 days
              </p>
            </div>

            <div className="flex items-end justify-between gap-2 h-36 pt-4 px-2 border-b border-border/60">
              {weeklySales.days.map((item) => (
                <div
                  key={item.key}
                  className="flex-1 flex flex-col items-center gap-2 h-full justify-end group cursor-default"
                >
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold text-primary bg-primary/10 px-1.5 py-0.5 rounded -mb-1 whitespace-nowrap">
                    {formatInr(item.amount)}
                  </div>
                  <div
                    className="w-full max-w-[28px] rounded-t-lg bg-primary/25 group-hover:bg-primary transition-all duration-200"
                    style={{ height: `${item.height}%` }}
                  />
                  <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-2">
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-[11px] text-muted-foreground">Avg. Order Value</p>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {isOrdersLoading ? "—" : formatInr(metrics.avgOrderValue)}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-muted/40 border border-border/60">
                <p className="text-[11px] text-muted-foreground">Orders Today</p>
                <p className="text-sm font-bold text-foreground mt-0.5">
                  {isOrdersLoading ? "—" : weeklySales.ordersToday}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-border/80 p-5 sm:p-6 shadow-xs">
            <div className="mb-4">
              <h3 className="text-base font-bold text-foreground tracking-tight">
                Top Ordered Products
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Ranked by real order revenue
              </p>
            </div>

            {topProducts.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No product sales recorded yet.
              </p>
            ) : (
              <div className="space-y-4">
                {topProducts.map((prod) => (
                  <div key={prod.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">
                          {prod.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {prod.quantity} unit{prod.quantity === 1 ? "" : "s"} ordered
                        </p>
                      </div>
                      <span className="font-bold text-foreground shrink-0">
                        {formatInr(prod.revenue)}
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${prod.share}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 pt-4 border-t border-border/70 flex justify-between items-center text-xs">
              <span className="text-muted-foreground">
                {metrics.publishedProductsCount} published in catalog
              </span>
              <Link
                to="/products"
                className="font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>Manage Catalog</span>
                <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default HomePage;
