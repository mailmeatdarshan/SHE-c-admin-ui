import type { ReactNode } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";

export interface UsersFilterProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedRole: string;
  onRoleChange: (role: string) => void;
  counts: {
    all: number;
    admin: number;
    manager: number;
    customer: number;
  };
  children?: ReactNode;
}

const UsersFilter = ({
  searchQuery,
  onSearchChange,
  selectedRole,
  onRoleChange,
  counts,
  children,
}: UsersFilterProps) => {
  const roleTabs = [
    { id: "all", label: "All Roles", count: counts.all },
    { id: "admin", label: "Admins", count: counts.admin },
    { id: "manager", label: "Managers", count: counts.manager },
    { id: "customer", label: "Dealers", count: counts.customer },
  ];

  return (
    <div className="p-4 border-b border-border/80 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-muted/10">
      {/* Search Box */}
      <div className="relative flex-1 max-w-md">
        <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by name, email, or user ID..."
          className="w-full h-9 pl-9 pr-8 rounded-xl bg-white border border-border/80 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            title="Clear Search"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* Role Filter Tabs + Optional Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <span className="text-[11px] font-semibold text-muted-foreground mr-1 hidden sm:inline-flex items-center gap-1">
            <SlidersHorizontal className="size-3" />
            Role:
          </span>
          {roleTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onRoleChange(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex items-center gap-1.5 ${
                selectedRole === tab.id
                  ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                  : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  selectedRole === tab.id
                    ? "bg-white/20 text-white"
                    : "bg-border text-muted-foreground"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        {children}
      </div>
    </div>
  );
};

export default UsersFilter;
