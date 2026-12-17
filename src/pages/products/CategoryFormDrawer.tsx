import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  FolderPlus,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { createCategory } from "@/http/api";
import { extractApiErrorMessage } from "@/lib/utils";
import type {
  CategoryAttribute,
  CategoryAttributeWidgetType,
  CategoryPriceConfigItem,
  CreateCategoryData,
} from "@/types";

export interface CategoryFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PriceGroupDraft {
  id: number;
  key: string;
  priceType: "base" | "additional";
  optionsText: string;
}

interface AttributeDraft {
  id: number;
  name: string;
  widgetType: CategoryAttributeWidgetType;
  optionsText: string;
  defaultValueText: string;
  defaultBool: boolean;
  unit: string;
}

const WIDGET_TYPES: ReadonlyArray<{
  value: CategoryAttributeWidgetType;
  label: string;
}> = [
  { value: "dropdown", label: "Dropdown" },
  { value: "radio_group", label: "Radio Group" },
  { value: "checkbox_group", label: "Checkbox Group" },
  { value: "switch", label: "Toggle Switch" },
  { value: "text_input", label: "Text Input" },
  { value: "number_input", label: "Number Input" },
];

const OPTIONS_WIDGET_TYPES = new Set<CategoryAttributeWidgetType>([
  "dropdown",
  "radio_group",
  "checkbox_group",
]);

const parseCommaOptions = (raw: string): string[] =>
  raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const CategoryFormPanel = ({ onClose }: { onClose: () => void }) => {
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priceGroups, setPriceGroups] = useState<PriceGroupDraft[]>([
    {
      id: 1,
      key: "Size",
      priceType: "base",
      optionsText: "1L, 4L, 10L, 20L",
    },
  ]);
  const [attributes, setAttributes] = useState<AttributeDraft[]>([]);
  const [nextRowId, setNextRowId] = useState(2);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: (payload: CreateCategoryData) => createCategory(payload),
    onSuccess: async () => {
      setFormError(null);
      setFormSuccess("Category created successfully!");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard-categories"] }),
      ]);
      setTimeout(() => {
        onClose();
      }, 900);
    },
    onError: (err: unknown) => {
      setFormSuccess(null);
      setFormError(
        extractApiErrorMessage(err, "Failed to create category. Please try again.")
      );
    },
  });

  const handleAddPriceGroup = () => {
    setPriceGroups((prev) => [
      ...prev,
      {
        id: nextRowId,
        key: "",
        priceType: "additional",
        optionsText: "",
      },
    ]);
    setNextRowId((id) => id + 1);
  };

  const handleRemovePriceGroup = (id: number) => {
    setPriceGroups((prev) => prev.filter((item) => item.id !== id));
  };

  const handlePriceGroupChange = <K extends keyof PriceGroupDraft>(
    id: number,
    field: K,
    value: PriceGroupDraft[K]
  ) => {
    setPriceGroups((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleAddAttribute = () => {
    setAttributes((prev) => [
      ...prev,
      {
        id: nextRowId,
        name: "",
        widgetType: "dropdown",
        optionsText: "",
        defaultValueText: "",
        defaultBool: false,
        unit: "",
      },
    ]);
    setNextRowId((id) => id + 1);
  };

  const handleRemoveAttribute = (id: number) => {
    setAttributes((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAttributeChange = <K extends keyof AttributeDraft>(
    id: number,
    field: K,
    value: AttributeDraft[K]
  ) => {
    setAttributes((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError("Category name is required.");
      return;
    }

    const builtPriceConfig: Record<string, CategoryPriceConfigItem> = {};
    for (const group of priceGroups) {
      const key = group.key.trim();
      const options = parseCommaOptions(group.optionsText);
      if (!key) {
        setFormError("Each price configuration group must have a name.");
        return;
      }
      if (builtPriceConfig[key]) {
        setFormError(`Duplicate price configuration group "${key}".`);
        return;
      }
      if (options.length === 0) {
        setFormError(
          `Price group "${key}" must have at least one option (comma-separated).`
        );
        return;
      }
      builtPriceConfig[key] = {
        priceType: group.priceType,
        availableOptions: options,
      };
    }

    if (Object.keys(builtPriceConfig).length === 0) {
      setFormError("At least one price configuration group is required.");
      return;
    }

    const builtAttributes: CategoryAttribute[] = [];
    for (const attr of attributes) {
      const attrName = attr.name.trim();
      if (!attrName) {
        setFormError("Each attribute must have a name.");
        return;
      }

      const needsOptions = OPTIONS_WIDGET_TYPES.has(attr.widgetType);
      const parsedOptions = needsOptions
        ? parseCommaOptions(attr.optionsText)
        : undefined;

      if (needsOptions && (!parsedOptions || parsedOptions.length === 0)) {
        setFormError(
          `Attribute "${attrName}" requires at least one comma-separated option.`
        );
        return;
      }

      let defaultValue: CategoryAttribute["defaultValue"];
      if (attr.widgetType === "switch") {
        defaultValue = attr.defaultBool;
      } else if (attr.widgetType === "number_input") {
        const numeric = Number(attr.defaultValueText);
        if (attr.defaultValueText.trim() === "" || Number.isNaN(numeric)) {
          setFormError(
            `Attribute "${attrName}" requires a valid numeric default value.`
          );
          return;
        }
        defaultValue = numeric;
      } else if (attr.widgetType === "checkbox_group") {
        const selected = parseCommaOptions(attr.defaultValueText);
        defaultValue = selected.length > 0 ? selected : [parsedOptions![0]];
      } else if (
        attr.widgetType === "dropdown" ||
        attr.widgetType === "radio_group"
      ) {
        const val = attr.defaultValueText.trim();
        defaultValue = val || parsedOptions![0];
      } else {
        const val = attr.defaultValueText.trim();
        if (!val) {
          setFormError(`Attribute "${attrName}" requires a default value.`);
          return;
        }
        defaultValue = val;
      }

      builtAttributes.push({
        name: attrName,
        widgetType: attr.widgetType,
        defaultValue,
        ...(parsedOptions ? { availableOptions: parsedOptions } : {}),
        ...(attr.unit.trim() ? { unit: attr.unit.trim() } : {}),
      });
    }

    const payload: CreateCategoryData = {
      name: trimmedName,
      ...(description.trim() ? { description: description.trim() } : {}),
      priceConfiguration: builtPriceConfig,
      attributes: builtAttributes,
    };

    mutation.mutate(payload);
  };

  return (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      className="relative w-full max-w-xl bg-white h-full shadow-2xl border-l border-border/80 flex flex-col"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-border/80 flex items-center justify-between bg-muted/15">
        <div className="flex items-center gap-3">
          <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <FolderPlus className="size-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              Create New Category
            </h2>
            <p className="text-[11px] text-muted-foreground">
              Define pricing options and product attributes for this line
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
          aria-label="Close category drawer"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="flex-1 flex flex-col justify-between overflow-hidden"
      >
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {formError && (
            <div className="p-3.5 rounded-xl border border-destructive/20 bg-destructive/10 text-destructive text-xs flex items-start gap-2.5">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">{formError}</div>
            </div>
          )}

          {formSuccess && (
            <div className="p-3.5 rounded-xl border border-emerald-500/20 bg-emerald-500/10 text-emerald-700 text-xs flex items-center gap-2.5">
              <CheckCircle2 className="size-4 shrink-0" />
              <span className="font-medium">{formSuccess}</span>
            </div>
          )}

          {/* Basic Info */}
          <div className="space-y-3">
            <div>
              <label
                htmlFor="category-name"
                className="block text-xs font-semibold text-foreground mb-1.5"
              >
                Category Name <span className="text-destructive">*</span>
              </label>
              <input
                id="category-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Industrial Paints"
                className="w-full h-10 px-3 rounded-xl border border-border/80 bg-white text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div>
              <label
                htmlFor="category-description"
                className="block text-xs font-semibold text-foreground mb-1.5"
              >
                Description
              </label>
              <textarea
                id="category-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Sedacryl Class A, epoxy, and PU coatings..."
                className="w-full p-3 rounded-xl border border-border/80 bg-white text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 resize-none"
              />
            </div>
          </div>

          {/* Price Configuration Groups */}
          <div className="space-y-3 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  Price Configuration <span className="text-destructive">*</span>
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Options (like pack sizes) used when pricing products
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddPriceGroup}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border/80 bg-white text-[11px] font-semibold text-foreground hover:bg-muted/50 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Add Group</span>
              </button>
            </div>

            <div className="space-y-3">
              {priceGroups.map((group, idx) => (
                <div
                  key={group.id}
                  className="p-3.5 rounded-xl border border-border/80 bg-muted/10 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Price Group #{idx + 1}
                    </span>
                    {priceGroups.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemovePriceGroup(group.id)}
                        className="p-1 rounded-md text-destructive/80 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        aria-label={`Remove price group ${idx + 1}`}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                        Group Name
                      </label>
                      <input
                        type="text"
                        value={group.key}
                        onChange={(e) =>
                          handlePriceGroupChange(group.id, "key", e.target.value)
                        }
                        placeholder="e.g. Size"
                        className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                        Price Type
                      </label>
                      <select
                        value={group.priceType}
                        onChange={(e) =>
                          handlePriceGroupChange(
                            group.id,
                            "priceType",
                            e.target.value as "base" | "additional"
                          )
                        }
                        className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
                      >
                        <option value="base">Base</option>
                        <option value="additional">Additional</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                      Available Options (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={group.optionsText}
                      onChange={(e) =>
                        handlePriceGroupChange(
                          group.id,
                          "optionsText",
                          e.target.value
                        )
                      }
                      placeholder="e.g. 1L, 4L, 10L, 20L"
                      className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Product Attributes */}
          <div className="space-y-3 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  Product Attributes
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Optional fields like Finish, VOC, or Drying Time
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddAttribute}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border/80 bg-white text-[11px] font-semibold text-foreground hover:bg-muted/50 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Add Attribute</span>
              </button>
            </div>

            {attributes.length === 0 ? (
              <p className="text-[11px] text-muted-foreground italic">
                No attributes configured yet. Click &ldquo;Add Attribute&rdquo; if products in this category need extra fields.
              </p>
            ) : (
              <div className="space-y-3">
                {attributes.map((attr, idx) => {
                  const needsOptions = OPTIONS_WIDGET_TYPES.has(attr.widgetType);
                  return (
                    <div
                      key={attr.id}
                      className="p-3.5 rounded-xl border border-border/80 bg-muted/10 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          Attribute #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveAttribute(attr.id)}
                          className="p-1 rounded-md text-destructive/80 hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                          aria-label={`Remove attribute ${idx + 1}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                            Attribute Name
                          </label>
                          <input
                            type="text"
                            value={attr.name}
                            onChange={(e) =>
                              handleAttributeChange(attr.id, "name", e.target.value)
                            }
                            placeholder="e.g. Finish"
                            className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                            Widget Type
                          </label>
                          <select
                            value={attr.widgetType}
                            onChange={(e) =>
                              handleAttributeChange(
                                attr.id,
                                "widgetType",
                                e.target.value as CategoryAttributeWidgetType
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50 cursor-pointer"
                          >
                            {WIDGET_TYPES.map((w) => (
                              <option key={w.value} value={w.value}>
                                {w.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {needsOptions && (
                        <div>
                          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                            Available Options (comma-separated)
                          </label>
                          <input
                            type="text"
                            value={attr.optionsText}
                            onChange={(e) =>
                              handleAttributeChange(
                                attr.id,
                                "optionsText",
                                e.target.value
                              )
                            }
                            placeholder="e.g. Matte, Satin, Gloss"
                            className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
                        <div>
                          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                            Default Value
                          </label>
                          {attr.widgetType === "switch" ? (
                            <label className="flex items-center gap-2 h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground cursor-pointer">
                              <input
                                type="checkbox"
                                checked={attr.defaultBool}
                                onChange={(e) =>
                                  handleAttributeChange(
                                    attr.id,
                                    "defaultBool",
                                    e.target.checked
                                  )
                                }
                                className="size-4 accent-primary cursor-pointer"
                              />
                              <span>Enabled by default</span>
                            </label>
                          ) : (
                            <input
                              type={
                                attr.widgetType === "number_input"
                                  ? "number"
                                  : "text"
                              }
                              value={attr.defaultValueText}
                              onChange={(e) =>
                                handleAttributeChange(
                                  attr.id,
                                  "defaultValueText",
                                  e.target.value
                                )
                              }
                              placeholder={
                                needsOptions
                                  ? "Defaults to first option if empty"
                                  : "e.g. Smooth"
                              }
                              className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                            />
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                            Unit (optional)
                          </label>
                          <input
                            type="text"
                            value={attr.unit}
                            onChange={(e) =>
                              handleAttributeChange(attr.id, "unit", e.target.value)
                            }
                            placeholder="e.g. hours, sq.ft/L"
                            className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border/80 bg-muted/15 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-border/80 bg-white text-xs font-semibold text-foreground hover:bg-muted/50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all shadow-sm shadow-primary/20 cursor-pointer disabled:opacity-60"
          >
            {mutation.isPending ? (
              <>
                <RefreshCw className="size-3.5 animate-spin" />
                <span>Creating...</span>
              </>
            ) : (
              <>
                <Save className="size-3.5" />
                <span>Create Category</span>
              </>
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
};

const CategoryFormDrawer = ({ isOpen, onClose }: CategoryFormDrawerProps) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
          />
          <CategoryFormPanel onClose={onClose} />
        </div>
      )}
    </AnimatePresence>
  );
};

export default CategoryFormDrawer;
