import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

const getPageNumbers = (current: number, total: number): (number | string)[] => {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, "...", total];
  }
  if (current >= total - 3) {
    return [1, "...", total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, "...", current - 1, current, current + 1, "...", total];
};

export interface PaginationProps {
  currentPage: number;
  perPage: number;
  totalCount: number;
  isFetching?: boolean;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  onPerPageChange: (perPage: number) => void;
}

export const Pagination = ({
  currentPage,
  perPage,
  totalCount,
  isFetching = false,
  itemLabel = "items",
  onPageChange,
  onPerPageChange,
}: PaginationProps) => {
  const totalPages = Math.max(1, Math.ceil(totalCount / perPage));

  return (
    <div className="px-4 sm:px-6 py-3.5 border-t border-border/80 bg-muted/10 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
      {/* Left: Summary & Per Page Selector */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="text-muted-foreground">
          {totalCount === 0 ? (
            <span>No {itemLabel} found</span>
          ) : (
            <span>
              Showing{" "}
              <strong className="font-semibold text-foreground">
                {(currentPage - 1) * perPage + 1}
              </strong>{" "}
              &ndash;{" "}
              <strong className="font-semibold text-foreground">
                {Math.min(currentPage * perPage, totalCount)}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-foreground">
                {totalCount}
              </strong>{" "}
              {itemLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 pl-3 border-l border-border/80">
          <span className="text-muted-foreground text-xs">Per page:</span>
          <select
            aria-label="Rows per page"
            value={perPage}
            onChange={(e) => onPerPageChange(Number(e.target.value))}
            className="h-7.5 px-2 rounded-lg border border-border/80 bg-white text-xs font-medium text-foreground hover:border-primary/40 focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer shadow-2xs"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* Right: Page Navigation Controls */}
      <div className="flex items-center gap-1.5 self-center md:self-auto">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage <= 1 || isFetching}
          className="size-8 inline-flex items-center justify-center rounded-lg border border-border/80 bg-white text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
          title="First Page"
          aria-label="First Page"
        >
          <ChevronsLeft className="size-4" />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1 || isFetching}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border/80 bg-white text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
          title="Previous Page"
          aria-label="Previous Page"
        >
          <ChevronLeft className="size-4" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        <div className="flex items-center gap-1">
          {getPageNumbers(currentPage, totalPages).map((p, idx) => {
            if (typeof p === "string") {
              return (
                <span
                  key={`ellipsis-${idx}`}
                  className="px-1.5 py-1 text-xs text-muted-foreground select-none"
                >
                  &hellip;
                </span>
              );
            }

            const isActive = p === currentPage;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p)}
                disabled={isFetching}
                className={`size-8 inline-flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-xs shadow-primary/25"
                    : "border border-border/80 bg-white text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
                aria-current={isActive ? "page" : undefined}
                aria-label={`Page ${p}`}
              >
                {p}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages || isFetching}
          className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border/80 bg-white text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
          title="Next Page"
          aria-label="Next Page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-4" />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage >= totalPages || isFetching}
          className="size-8 inline-flex items-center justify-center rounded-lg border border-border/80 bg-white text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
          title="Last Page"
          aria-label="Last Page"
        >
          <ChevronsRight className="size-4" />
        </button>
      </div>
    </div>
  );
};
