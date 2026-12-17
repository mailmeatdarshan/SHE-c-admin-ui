import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  FolderPlus,
  Layers,
  Package,
  PackagePlus,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { deleteProduct, getCategories, getProducts } from "@/http/api";
import { extractApiErrorMessage } from "@/lib/utils";
import { useAuthStore } from "@/store";
import { usePermission } from "@/hooks/usePermission";
import {
  FullScreenLoader,
  TablePaginationLoader,
} from "@/components/common/LoadingSpinner";
import { Pagination } from "@/components/common/Pagination";
import type { Product } from "@/types";
import ProductsFilter from "./ProductsFilter";
import ProductFormDrawer from "./ProductFormDrawer";
import CategoryFormDrawer from "./CategoryFormDrawer";

const formatStartingPrice = (product: Product): string => {
  const groups = Object.values(product.priceConfiguration ?? {});
  const baseGroup = groups.find((g) => g.priceType === "base") ?? groups[0];
  if (!baseGroup) return "N/A";
  const entries = Object.entries(baseGroup.availableOptions ?? {});
  if (entries.length === 0) return "N/A";
  return entries
    .slice(0, 2)
    .map(([opt, price]) => `${opt}: ₹${price}`)
    .join(" · ");
};

const Products = () => {
  const { user: currentUser } = useAuthStore();
  const { isAllowed } = usePermission();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentPage = Math.max(1, Number(searchParams.get("page")) || 1);
  const perPage = Math.min(
    100,
    Math.max(1, Number(searchParams.get("limit")) || 10)
  );

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [showPublishedOnly, setShowPublishedOnly] = useState(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isCategoryDrawerOpen, setIsCategoryDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Debounce search input & reset to page 1 on change
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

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

  const canManageProducts = isAllowed(currentUser);
  const isAdmin = currentUser?.role?.toLowerCase() === "admin";

  const { data: categories = [], isLoading: isCategoriesLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await getCategories();
      return res.data;
    },
    enabled: canManageProducts,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const {
    data: paginatedProducts,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: [
      "products",
      {
        q: debouncedQuery,
        categoryId: selectedCategoryId,
        isPublish: showPublishedOnly,
        page: currentPage,
        limit: perPage,
      },
    ],
    queryFn: async () => {
      const res = await getProducts({
        q: debouncedQuery || undefined,
        categoryId: selectedCategoryId || undefined,
        isPublish: showPublishedOnly ? true : undefined,
        page: currentPage,
        limit: perPage,
      });
      return res.data;
    },
    placeholderData: (prev) => prev,
    enabled: canManageProducts,
    retry: 1,
  });

  const deleteMutation = useMutation({
    mutationFn: (productId: string) => deleteProduct(productId),
    onSuccess: () => {
      setConfirmDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });

  const productsList = useMemo(
    () => paginatedProducts?.data ?? [],
    [paginatedProducts]
  );
  const totalProducts = paginatedProducts?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalProducts / perPage));

  useEffect(() => {
    if (totalProducts > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages, totalProducts, setCurrentPage]);

  const publishedOnPage = productsList.filter((p) => p.isPublish).length;
  const draftsOnPage = productsList.filter((p) => !p.isPublish).length;

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (currentPage !== 1) setCurrentPage(1);
  };

  const handleCategoryChange = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    if (currentPage !== 1) setCurrentPage(1);
  };

  const handlePublishedToggle = (checked: boolean) => {
    setShowPublishedOnly(checked);
    if (currentPage !== 1) setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setDebouncedQuery("");
    setSelectedCategoryId("");
    setShowPublishedOnly(false);
    setCurrentPage(1);
  };

  if (!currentUser) {
    return <FullScreenLoader />;
  }

  if (!canManageProducts) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Product Catalog
            </h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary">
              {totalProducts} Products
            </span>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Manage paints, dyes, thinners, pack-size pricing, and publication status.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border/80 bg-white text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors cursor-pointer disabled:opacity-60"
            title="Refresh Products"
          >
            <RefreshCw
              className={`size-3.5 text-muted-foreground ${
                isFetching ? "animate-spin text-primary" : ""
              }`}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsCategoryDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border/80 bg-white text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
            >
              <FolderPlus className="size-3.5 text-primary" />
              <span>Add Category</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setIsDrawerOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all shadow-sm shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
          >
            <PackagePlus className="size-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Backend Connection Warning */}
      {isError && (
        <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/70 text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="size-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-amber-950">
                Unable to load products from Catalog Service
              </p>
              <p className="text-amber-800/90 mt-0.5">
                {extractApiErrorMessage(
                  error,
                  "Unable to reach the catalog service."
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="px-3 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-amber-950 hover:bg-amber-100/50 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Metric KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Total Matching
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Package className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {totalProducts}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Catalog SKUs matching filters
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-emerald-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Published (Page)
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {publishedOnPage}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Visible to dealers &amp; customers
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-amber-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Drafts (Page)
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
              <EyeOff className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {draftsOnPage}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Hidden pending review
          </p>
        </div>

        <div className="rounded-2xl border border-border/80 bg-white p-4 shadow-sm hover:border-blue-500/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">
              Categories
            </span>
            <div className="flex size-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
              <Layers className="size-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            {categories.length}
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Configured product lines
          </p>
        </div>
      </div>

      {/* Main Table Container */}
      <div className="rounded-2xl border border-border/80 bg-white shadow-sm overflow-hidden">
        <ProductsFilter
          searchQuery={searchInput}
          onSearchChange={handleSearchChange}
          selectedCategoryId={selectedCategoryId}
          onCategoryChange={handleCategoryChange}
          showPublishedOnly={showPublishedOnly}
          onPublishedToggle={handlePublishedToggle}
          categories={categories}
          isCategoriesLoading={isCategoriesLoading}
          onResetFilters={handleResetFilters}
        />

        {/* Top Progress Bar */}
        <div className="h-0.5 w-full bg-transparent overflow-hidden relative">
          {isFetching && (
            <div className="h-full w-full bg-gradient-to-r from-primary via-amber-400 to-primary animate-pulse" />
          )}
        </div>

        {/* Table Body */}
        <div className="relative min-h-[420px] overflow-x-auto flex flex-col justify-between">
          {isFetching && !isLoading && (
            <TablePaginationLoader message={`Loading page ${currentPage}...`} />
          )}

          {isLoading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/75 backdrop-blur-[1px]">
              <div className="size-8 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
            </div>
          )}

          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-border/80 bg-muted/20 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                <th className="py-3.5 px-4 sm:px-6">Product</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Pricing</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 hidden lg:table-cell">Created</th>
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
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="size-11 rounded-xl bg-muted/70 shrink-0" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-36 bg-muted/70 rounded" />
                          <div className="h-2.5 w-48 bg-muted/40 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-6 w-28 bg-muted/60 rounded-full" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-3.5 w-32 bg-muted/60 rounded" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-5 w-20 bg-muted/60 rounded-full" />
                    </td>
                    <td className="py-3.5 px-4 hidden lg:table-cell">
                      <div className="h-3 w-24 bg-muted/40 rounded" />
                    </td>
                    <td className="py-3.5 px-4 text-right sm:pr-6">
                      <div className="h-7 w-24 bg-muted/50 rounded-lg ml-auto" />
                    </td>
                  </tr>
                ))
              ) : productsList.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-14 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Package className="size-8 text-muted-foreground/40" />
                      <p className="font-semibold text-foreground text-sm">
                        No products found
                      </p>
                      <p className="text-xs text-muted-foreground max-w-sm">
                        {debouncedQuery || selectedCategoryId || showPublishedOnly
                          ? "No products match your current search or filter settings."
                          : "No products have been added to the catalog yet."}
                      </p>
                      {(debouncedQuery ||
                        selectedCategoryId ||
                        showPublishedOnly) && (
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="mt-2 text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          Clear all filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                productsList.map((product) => (
                  <tr
                    key={product._id}
                    className="hover:bg-muted/30 transition-colors group"
                  >
                    {/* Product Info & Image */}
                    <td className="py-3.5 px-4 sm:px-6">
                      <div className="flex items-center gap-3">
                        <img
                          src={product.image}
                          alt={product.name}
                          className="size-11 rounded-xl object-cover border border-border/80 bg-muted/30 shrink-0"
                        />
                        <div className="min-w-0 max-w-[240px] sm:max-w-[300px]">
                          <div className="font-semibold text-foreground text-sm truncate">
                            {product.name}
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">
                            {product.description}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/10 text-blue-700 border border-blue-500/20">
                        {product.category?.name ?? "Uncategorized"}
                      </span>
                    </td>

                    {/* Pricing */}
                    <td className="py-3.5 px-4 text-xs font-medium text-foreground whitespace-nowrap">
                      {formatStartingPrice(product)}
                    </td>

                    {/* Publish Status */}
                    <td className="py-3.5 px-4">
                      {product.isPublish ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                          <span className="size-1.5 rounded-full bg-emerald-500" />
                          Published
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                          <span className="size-1.5 rounded-full bg-amber-500" />
                          Draft
                        </span>
                      )}
                    </td>

                    {/* Created At */}
                    <td className="py-3.5 px-4 hidden lg:table-cell text-muted-foreground text-[11px]">
                      {product.createdAt
                        ? new Date(product.createdAt).toLocaleDateString(
                            undefined,
                            {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            }
                          )
                        : "—"}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right sm:pr-6">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProduct(product);
                            setIsDrawerOpen(true);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border/80 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                          title="Edit product"
                        >
                          <Pencil className="size-3" />
                          <span>Edit</span>
                        </button>

                        {confirmDeleteId === product._id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deleteMutation.isPending}
                              onClick={() => deleteMutation.mutate(product._id)}
                              className="px-2.5 py-1 rounded-lg bg-destructive text-white text-[11px] font-semibold hover:bg-destructive/90 cursor-pointer disabled:opacity-50"
                            >
                              {deleteMutation.isPending
                                ? "Deleting..."
                                : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg border border-border/80 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border/80 text-[11px] font-medium text-destructive/80 hover:text-destructive hover:bg-destructive/10 hover:border-destructive/30 transition-colors cursor-pointer"
                            title="Delete product"
                          >
                            <Trash2 className="size-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <Pagination
          currentPage={currentPage}
          perPage={perPage}
          totalCount={totalProducts}
          isFetching={isFetching}
          itemLabel="products"
          onPageChange={setCurrentPage}
          onPerPageChange={setPerPage}
        />
      </div>

      {/* Create / Edit Slide-over Drawer */}
      <ProductFormDrawer
        isOpen={isDrawerOpen}
        editingProduct={editingProduct}
        categories={categories}
        onClose={() => {
          setIsDrawerOpen(false);
          setEditingProduct(null);
        }}
      />

      {/* Create Category Slide-over Drawer */}
      <CategoryFormDrawer
        isOpen={isCategoryDrawerOpen}
        onClose={() => setIsCategoryDrawerOpen(false)}
      />
    </div>
  );
};

export default Products;
