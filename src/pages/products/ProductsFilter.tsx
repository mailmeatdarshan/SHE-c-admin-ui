import type { ReactNode } from "react";
import { RotateCcw, Search, SlidersHorizontal, X } from "lucide-react";
import type { Category } from "@/types";

export interface ProductsFilterProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedCategoryId: string;
  onCategoryChange: (categoryId: string) => void;
  showPublishedOnly: boolean;
  onPublishedToggle: (checked: boolean) => void;
  categories: Category[];
  isCategoriesLoading?: boolean;
  onResetFilters: () => void;
  children?: ReactNode;
}

const ProductsFilter = ({
  searchQuery,
  onSearchChange,
  selectedCategoryId,
  onCategoryChange,
  showPublishedOnly,
  onPublishedToggle,
  categories,
  isCategoriesLoading = false,
  onResetFilters,
  children,
}: ProductsFilterProps) => {
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(selectedCategoryId) ||
    showPublishedOnly;

  return (
    <div className="p-4 border-b border-border/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-muted/10">
      {/* Left: Search & Category Select */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search paints, dyes, thinners by name..."
            aria-label="Search products"
            className="w-full h-9 pl-9 pr-8 rounded-xl bg-white border border-border/80 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        {/* Category Filter Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold text-muted-foreground hidden sm:inline-flex items-center gap-1">
            <SlidersHorizontal className="size-3" />
            Category:
          </span>
          <select
            aria-label="Filter by category"
            value={selectedCategoryId}
            onChange={(e) => onCategoryChange(e.target.value)}
            disabled={isCategoriesLoading}
            className="h-9 min-w-[180px] px-3 rounded-xl border border-border/80 bg-white text-xs font-medium text-foreground hover:border-primary/40 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 cursor-pointer disabled:opacity-60"
          >
            <option value="">All Categories</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Right: Published Only Toggle + Clear Filters + Extra Children */}
      <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
        <label className="inline-flex items-center gap-2.5 cursor-pointer select-none px-3 py-1.5 rounded-xl border border-border/80 bg-white hover:border-primary/30 transition-colors">
          <input
            type="checkbox"
            checked={showPublishedOnly}
            onChange={(e) => onPublishedToggle(e.target.checked)}
            className="sr-only peer"
          />
          <span className="relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full bg-muted-foreground/25 transition-colors peer-checked:bg-primary">
            <span
              className={`inline-block size-3.5 rounded-full bg-white shadow-xs transition-transform ${
                showPublishedOnly ? "translate-x-4" : "translate-x-0.5"
              }`}
            />
          </span>
          <span className="text-xs font-semibold text-foreground">
            Show only published
          </span>
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/80 bg-white text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
          >
            <RotateCcw className="size-3" />
            <span>Reset</span>
          </button>
        )}

        {children}
      </div>
    </div>
  );
};

export default ProductsFilter;
