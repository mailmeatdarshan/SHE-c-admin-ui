import { useMemo, useState, type FormEvent } from "react";
import { Navigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  createCoupon,
  deleteCoupon,
  getCoupons,
  seedDefaultCoupons,
  updateCoupon,
} from "@/http/api";
import { extractApiErrorMessage } from "@/lib/utils";
import { useAuthStore } from "@/store";
import { FullScreenLoader } from "@/components/common/LoadingSpinner";
import type { Coupon, CouponType, CreateCouponData } from "@/types";

const formatDateInput = (iso?: string): string => {
  if (!iso) {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    return nextYear.toISOString().slice(0, 10);
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
};

const isExpired = (iso: string): boolean => {
  const time = new Date(iso).getTime();
  return !Number.isNaN(time) && time < Date.now();
};

const INITIAL_FORM: CreateCouponData = {
  title: "",
  code: "",
  type: "percentage",
  discount: 10,
  minOrderValue: 0,
  isActive: true,
  showOnStorefront: true,
  validUpto: formatDateInput(),
};

const Promos = () => {
  const { user: currentUser } = useAuthStore();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [form, setForm] = useState<CreateCouponData>(INITIAL_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isAdmin = currentUser?.role?.toLowerCase() === "admin";

  const {
    data: coupons = [],
    isLoading,
    isFetching,
    error: listError,
    refetch,
  } = useQuery({
    queryKey: ["coupons"],
    queryFn: async () => {
      const { data } = await getCoupons();
      return Array.isArray(data?.coupons) ? data.coupons : [];
    },
    enabled: isAdmin,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["coupons"] });

  const createMutation = useMutation({
    mutationFn: createCoupon,
    onSuccess: () => {
      setDrawerOpen(false);
      setEditingCoupon(null);
      setForm(INITIAL_FORM);
      setFormError(null);
      setBanner({ type: "success", text: "Promo coupon created." });
      void invalidate();
    },
    onError: (err) => {
      setFormError(extractApiErrorMessage(err, "Failed to create coupon."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<CreateCouponData>;
    }) => updateCoupon(id, payload),
    onSuccess: () => {
      setDrawerOpen(false);
      setEditingCoupon(null);
      setFormError(null);
      setBanner({ type: "success", text: "Promo coupon updated." });
      void invalidate();
    },
    onError: (err) => {
      setFormError(extractApiErrorMessage(err, "Failed to update coupon."));
      setBanner({
        type: "error",
        text: extractApiErrorMessage(err, "Failed to update coupon."),
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCoupon,
    onSuccess: () => {
      setBanner({ type: "success", text: "Promo coupon deleted." });
      void invalidate();
    },
    onError: (err) => {
      setBanner({
        type: "error",
        text: extractApiErrorMessage(err, "Failed to delete coupon."),
      });
    },
  });

  const seedMutation = useMutation({
    mutationFn: seedDefaultCoupons,
    onSuccess: ({ data }) => {
      setBanner({
        type: "success",
        text:
          data.seeded > 0
            ? `Added ${data.seeded} default storefront offer(s) (BULK30 / FREESHIP5000).`
            : "Default offers (BULK30 & FREESHIP5000) are already present.",
      });
      void invalidate();
    },
    onError: (err) => {
      setBanner({
        type: "error",
        text: extractApiErrorMessage(err, "Failed to load default offers."),
      });
    },
  });

  const filteredCoupons = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return coupons;
    return coupons.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.type.toLowerCase().includes(q)
    );
  }, [coupons, search]);

  const stats = useMemo(() => {
    const activeCount = coupons.filter(
      (c) => c.isActive !== false && !isExpired(c.validUpto)
    ).length;
    const storefrontCount = coupons.filter(
      (c) =>
        c.isActive !== false &&
        c.showOnStorefront &&
        !isExpired(c.validUpto)
    ).length;
    return {
      total: coupons.length,
      active: activeCount,
      storefront: storefrontCount,
    };
  }, [coupons]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (isLoading) {
    return <FullScreenLoader />;
  }

  const openCreate = () => {
    setEditingCoupon(null);
    setForm(INITIAL_FORM);
    setFormError(null);
    setBanner(null);
    setDrawerOpen(true);
  };

  const openEdit = (coupon: Coupon) => {
    setEditingCoupon(coupon);
    setForm({
      title: coupon.title,
      code: coupon.code,
      type: coupon.type ?? "percentage",
      discount: coupon.discount ?? 0,
      minOrderValue: coupon.minOrderValue ?? 0,
      isActive: coupon.isActive !== false,
      showOnStorefront: Boolean(coupon.showOnStorefront),
      validUpto: formatDateInput(coupon.validUpto),
    });
    setFormError(null);
    setBanner(null);
    setDrawerOpen(true);
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const payload: CreateCouponData = {
      title: form.title.trim(),
      code: form.code.trim().toUpperCase(),
      type: form.type,
      discount: form.type === "free_shipping" ? 0 : Number(form.discount),
      minOrderValue: Math.max(0, Number(form.minOrderValue) || 0),
      isActive: form.isActive,
      showOnStorefront: form.showOnStorefront,
      validUpto: new Date(`${form.validUpto}T23:59:59.999Z`).toISOString(),
    };

    if (editingCoupon) {
      updateMutation.mutate({ id: editingCoupon._id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Promos &amp; Coupons
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage server-side discount codes, free-shipping thresholds, and
            live storefront offers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted/50 disabled:opacity-60"
          >
            <RefreshCw
              className={`size-3.5 ${isFetching ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => seedMutation.mutate()}
            disabled={seedMutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted/50 disabled:opacity-60"
          >
            <Sparkles className="size-3.5 text-amber-600" />
            Load Default Offers
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
          >
            <Plus className="size-4" />
            New Coupon
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === "success" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertCircle className="size-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {listError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
          {extractApiErrorMessage(listError, "Could not load coupons.")}
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-white p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Total Coupons
          </p>
          <p className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.total}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Active &amp; Unexpired
          </p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-600">
            {stats.active}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-white p-5">
          <p className="text-xs font-medium text-muted-foreground">
            Shown on Storefront
          </p>
          <p className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.storefront}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-border bg-white p-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code or title..."
            className="w-full rounded-xl border border-border bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-foreground"
          />
        </div>

        {/* Coupons Table */}
        <div className="mt-4 overflow-x-auto">
          {filteredCoupons.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-12 text-center">
              <Tag className="mx-auto size-7 text-muted-foreground" />
              <p className="mt-2 text-sm font-semibold text-foreground">
                No coupons found
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Click &ldquo;New Coupon&rdquo; or &ldquo;Load Default
                Offers&rdquo; to add BULK30 and FREESHIP5000.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="py-3 pr-4">Offer / Title</th>
                  <th className="px-3 py-3">Code</th>
                  <th className="px-3 py-3">Benefit</th>
                  <th className="px-3 py-3">Min Order</th>
                  <th className="px-3 py-3">Valid Until</th>
                  <th className="px-3 py-3">Storefront</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="py-3 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredCoupons.map((coupon) => {
                  const expired = isExpired(coupon.validUpto);
                  const active = coupon.isActive !== false && !expired;
                  return (
                    <tr key={coupon._id} className="hover:bg-muted/20">
                      <td className="py-3.5 pr-4 font-semibold text-foreground">
                        <div className="flex items-center gap-2">
                          {coupon.type === "free_shipping" ? (
                            <Truck className="size-4 shrink-0 text-sky-600" />
                          ) : (
                            <Tag className="size-4 shrink-0 text-emerald-600" />
                          )}
                          <span>{coupon.title}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="rounded-md bg-muted px-2 py-1 font-mono text-[11px] font-bold text-foreground">
                          {coupon.code}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 font-semibold text-foreground">
                        {coupon.type === "free_shipping"
                          ? "Free Shipping"
                          : `${coupon.discount}% OFF`}
                      </td>
                      <td className="px-3 py-3.5 text-muted-foreground">
                        {(coupon.minOrderValue ?? 0) > 0
                          ? `₹${coupon.minOrderValue.toLocaleString("en-IN")}+`
                          : "None"}
                      </td>
                      <td className="px-3 py-3.5 text-muted-foreground">
                        <span className={expired ? "font-semibold text-red-600" : ""}>
                          {new Date(coupon.validUpto).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                          {expired ? " (Expired)" : ""}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateMutation.mutate({
                              id: coupon._id,
                              payload: {
                                showOnStorefront: !coupon.showOnStorefront,
                              },
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            coupon.showOnStorefront
                              ? "bg-sky-100 text-sky-800 hover:bg-sky-200"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {coupon.showOnStorefront ? (
                            <>
                              <Eye className="size-3" />
                              Live
                            </>
                          ) : (
                            <>
                              <EyeOff className="size-3" />
                              Hidden
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-3.5">
                        <button
                          type="button"
                          disabled={expired}
                          onClick={() =>
                            updateMutation.mutate({
                              id: coupon._id,
                              payload: { isActive: !coupon.isActive },
                            })
                          }
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                            active
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-neutral-200 text-neutral-700 hover:bg-neutral-300"
                          }`}
                        >
                          {expired ? "Expired" : active ? "Active" : "Paused"}
                        </button>
                      </td>
                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(coupon)}
                            aria-label={`Edit ${coupon.code}`}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Delete coupon "${coupon.code}"?`
                                )
                              ) {
                                deleteMutation.mutate(coupon._id);
                              }
                            }}
                            aria-label={`Delete ${coupon.code}`}
                            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <h2 className="text-lg font-bold text-foreground">
                {editingCoupon ? `Edit ${editingCoupon.code}` : "Create Coupon"}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Offer Title *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={form.title}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="e.g. Bulk Trade 30% Off"
                  className="mt-1 w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none focus:border-foreground"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={form.code}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                      }))
                    }
                    placeholder="e.g. BULK30"
                    className="mt-1 w-full rounded-xl border border-border px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-foreground"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Offer Type *
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => {
                      const nextType = e.target.value as CouponType;
                      setForm((prev) => ({
                        ...prev,
                        type: nextType,
                        discount:
                          nextType === "free_shipping"
                            ? 0
                            : prev.discount || 10,
                      }));
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2.5 text-sm outline-none focus:border-foreground"
                  >
                    <option value="percentage">Percentage Discount</option>
                    <option value="free_shipping">Free Shipping</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {form.type === "percentage" ? (
                  <div>
                    <label className="block text-xs font-semibold text-foreground">
                      Discount (%) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={100}
                      step="any"
                      value={form.discount}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          discount: Number(e.target.value),
                        }))
                      }
                      className="mt-1 w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none focus:border-foreground"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-foreground">
                      Discount (%)
                    </label>
                    <input
                      type="text"
                      disabled
                      value="Free standard shipping"
                      className="mt-1 w-full rounded-xl border border-border bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Min Order Value (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.minOrderValue}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        minOrderValue: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none focus:border-foreground"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Valid Until *
                </label>
                <input
                  type="date"
                  required
                  value={form.validUpto}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, validUpto: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-border px-3.5 py-2.5 text-sm outline-none focus:border-foreground"
                />
              </div>

              <div className="space-y-2.5 rounded-xl bg-muted/40 p-3.5 text-xs">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isActive: e.target.checked,
                      }))
                    }
                    className="size-4 accent-emerald-600"
                  />
                  <span className="font-medium text-foreground">
                    Active (customers can apply this code at checkout)
                  </span>
                </label>

                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={form.showOnStorefront}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        showOnStorefront: e.target.checked,
                      }))
                    }
                    className="size-4 accent-sky-600"
                  />
                  <span className="font-medium text-foreground">
                    Show on storefront banners &amp; announcement bar
                  </span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted/50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-foreground px-5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {isSaving
                    ? "Saving..."
                    : editingCoupon
                      ? "Save Changes"
                      : "Create Coupon"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Promos;
