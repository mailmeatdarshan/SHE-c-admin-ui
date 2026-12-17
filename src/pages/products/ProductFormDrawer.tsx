import { useEffect, useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  PackagePlus,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import { createProduct, updateProduct } from "@/http/api";
import type {
  Category,
  Product,
  ProductAttributeValue,
  ProductPriceConfigurationMap,
} from "./productFormHelpers";
import {
  buildInitialAttributes,
  buildInitialPriceConfig,
  extractApiErrorMessage,
} from "./productFormHelpers";

export interface ProductFormDrawerProps {
  isOpen: boolean;
  editingProduct: Product | null;
  categories: Category[];
  onClose: () => void;
}

interface ProductFormPanelProps {
  editingProduct: Product | null;
  categories: Category[];
  onClose: () => void;
}

const ProductFormPanel = ({
  editingProduct,
  categories,
  onClose,
}: ProductFormPanelProps) => {
  const queryClient = useQueryClient();
  const isEditing = Boolean(editingProduct);

  const initialCategory = useMemo(() => {
    if (editingProduct) {
      const catId =
        editingProduct.categoryId || editingProduct.category?._id || "";
      return categories.find((c) => c._id === catId) ?? null;
    }
    return categories[0] ?? null;
  }, [editingProduct, categories]);

  const [name, setName] = useState(editingProduct?.name ?? "");
  const [description, setDescription] = useState(
    editingProduct?.description ?? ""
  );
  const [categoryId, setCategoryId] = useState(initialCategory?._id ?? "");
  const [isPublish, setIsPublish] = useState(
    Boolean(editingProduct?.isPublish)
  );
  const [priceConfiguration, setPriceConfiguration] =
    useState<ProductPriceConfigurationMap>(() =>
      buildInitialPriceConfig(
        initialCategory,
        editingProduct?.priceConfiguration
      )
    );
  const [attributes, setAttributes] = useState<ProductAttributeValue[]>(() =>
    buildInitialAttributes(initialCategory, editingProduct?.attributes)
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(
    editingProduct?.image ?? null
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const selectedCategory = useMemo(
    () => categories.find((c) => c._id === categoryId) ?? null,
    [categories, categoryId]
  );

  // Revoke object URL on cleanup
  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith("blob:")) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // Close on Escape and lock body scroll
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

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId);
    const nextCat = categories.find((c) => c._id === nextCategoryId) ?? null;
    setPriceConfiguration(buildInitialPriceConfig(nextCat));
    setAttributes(buildInitialAttributes(nextCat));
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Product image must be less than 5MB.");
      return;
    }
    setFormError(null);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handlePriceOptionChange = (
    configKey: string,
    optionName: string,
    rawValue: string
  ) => {
    const numericValue = rawValue === "" ? 0 : Math.max(0, Number(rawValue));
    setPriceConfiguration((prev) => ({
      ...prev,
      [configKey]: {
        priceType: prev[configKey]?.priceType ?? "base",
        availableOptions: {
          ...(prev[configKey]?.availableOptions ?? {}),
          [optionName]: Number.isNaN(numericValue) ? 0 : numericValue,
        },
      },
    }));
  };

  const handleAttributeChange = (
    attrName: string,
    value: string | number | boolean | string[]
  ) => {
    setAttributes((prev) => {
      const idx = prev.findIndex((a) => a.name === attrName);
      if (idx === -1) return [...prev, { name: attrName, value }];
      const next = [...prev];
      next[idx] = { name: attrName, value };
      return next;
    });
  };

  const mutation = useMutation({
    mutationFn: (formData: FormData) =>
      editingProduct
        ? updateProduct(editingProduct._id, formData)
        : createProduct(formData),
    onSuccess: () => {
      setFormError(null);
      setFormSuccess(
        isEditing
          ? "Product updated successfully!"
          : "Product created successfully!"
      );
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setTimeout(() => {
        onClose();
      }, 900);
    },
    onError: (err: unknown) => {
      setFormSuccess(null);
      setFormError(
        extractApiErrorMessage(
          err,
          isEditing ? "Failed to update product" : "Failed to create product"
        )
      );
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError("Product name is required.");
      return;
    }
    if (!description.trim()) {
      setFormError("Description is required.");
      return;
    }
    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }
    if (!isEditing && !imageFile) {
      setFormError("Product image is required.");
      return;
    }

    const payload = new FormData();
    payload.append("name", name.trim());
    payload.append("description", description.trim());
    payload.append("categoryId", categoryId);
    payload.append("isPublish", String(isPublish));
    payload.append("priceConfiguration", JSON.stringify(priceConfiguration));
    payload.append("attributes", JSON.stringify(attributes));
    if (imageFile) {
      payload.append("image", imageFile);
    }

    mutation.mutate(payload);
  };

  return (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 28, stiffness: 280 }}
      className="w-screen max-w-lg bg-white border-l border-border/80 shadow-2xl flex flex-col pointer-events-auto h-full"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-drawer-title"
    >
      {/* Header */}
      <div className="px-6 py-5 border-b border-border/80 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PackagePlus className="size-5" />
          </div>
          <div>
            <h2
              id="product-drawer-title"
              className="text-base font-bold text-foreground"
            >
              {isEditing ? "Edit Product" : "Add New Product"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isEditing
                ? "Update catalog details, variant pricing, and image."
                : "Add paint, dye, or thinner item to the catalog."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
          aria-label="Close drawer"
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

          {/* Image Upload */}
          <div>
            <label className="block text-xs font-semibold text-foreground mb-1.5">
              Product Image{" "}
              {!isEditing && <span className="text-destructive">*</span>}
            </label>
            <label className="flex items-center gap-4 p-3 rounded-xl border border-dashed border-border hover:border-primary/50 bg-muted/15 cursor-pointer transition-colors">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Product preview"
                  className="size-16 rounded-xl object-cover border border-border/80 bg-white shrink-0"
                />
              ) : (
                <div className="size-16 rounded-xl bg-white border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
                  <ImagePlus className="size-6" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">
                  {imageFile
                    ? imageFile.name
                    : isEditing
                      ? "Click to replace existing image"
                      : "Click to upload product image"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  PNG, JPG, or WebP up to 5MB
                </p>
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="sr-only"
              />
            </label>
          </div>

          {/* Name & Category */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Product Name <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Royal Luxury Emulsion"
                className="w-full h-10 px-3 rounded-xl border border-border/80 bg-white text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Description <span className="text-destructive">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe finish, coverage, drying time, and surface suitability..."
                className="w-full p-3 rounded-xl border border-border/80 bg-white text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 resize-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Category <span className="text-destructive">*</span>
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-border/80 bg-white text-xs font-medium text-foreground focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/15 cursor-pointer"
              >
                <option value="" disabled>
                  Select a category
                </option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="text-[11px] text-amber-700 mt-1">
                  No categories found yet. Create a category first before adding products.
                </p>
              )}
            </div>
          </div>

          {/* Dynamic Price Configuration */}
          {selectedCategory && (
            <div className="space-y-3 pt-2 border-t border-border/70">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Price Configuration
              </h3>
              {Object.entries(selectedCategory.priceConfiguration).map(
                ([configKey, configItem]) => (
                  <div
                    key={configKey}
                    className="p-3.5 rounded-xl border border-border/80 bg-muted/10 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-foreground capitalize">
                        {configKey}
                      </span>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {configItem.priceType}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {configItem.availableOptions.map((option) => (
                        <div key={option}>
                          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                            {option} (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={
                              priceConfiguration[configKey]?.availableOptions?.[
                                option
                              ] ?? 0
                            }
                            onChange={(e) =>
                              handlePriceOptionChange(
                                configKey,
                                option,
                                e.target.value
                              )
                            }
                            className="w-full h-9 px-2.5 rounded-lg border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* Dynamic Category Attributes */}
          {selectedCategory && selectedCategory.attributes.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-border/70">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Product Attributes
              </h3>
              <div className="space-y-3">
                {selectedCategory.attributes.map((attr) => {
                  const currentVal =
                    attributes.find((a) => a.name === attr.name)?.value ??
                    attr.defaultValue;

                  if (attr.widgetType === "switch") {
                    const checked = Boolean(currentVal);
                    return (
                      <label
                        key={attr.name}
                        className="flex items-center justify-between p-3 rounded-xl border border-border/80 bg-muted/10 cursor-pointer"
                      >
                        <span className="text-xs font-medium text-foreground">
                          {attr.name}
                        </span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            handleAttributeChange(attr.name, e.target.checked)
                          }
                          className="size-4 accent-primary cursor-pointer"
                        />
                      </label>
                    );
                  }

                  if (attr.widgetType === "checkbox_group") {
                    const selectedList = Array.isArray(currentVal)
                      ? currentVal
                      : [];
                    return (
                      <div
                        key={attr.name}
                        className="p-3 rounded-xl border border-border/80 bg-muted/10 space-y-2"
                      >
                        <span className="block text-xs font-medium text-foreground">
                          {attr.name}
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {(attr.availableOptions ?? []).map((opt) => {
                            const isChecked = selectedList.includes(opt);
                            return (
                              <label
                                key={opt}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                                  isChecked
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border/80 bg-white text-muted-foreground"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    const next = e.target.checked
                                      ? [...selectedList, opt]
                                      : selectedList.filter((x) => x !== opt);
                                    handleAttributeChange(attr.name, next);
                                  }}
                                  className="sr-only"
                                />
                                {opt}
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  }

                  if (
                    attr.widgetType === "dropdown" ||
                    attr.widgetType === "radio_group"
                  ) {
                    return (
                      <div key={attr.name}>
                        <label className="block text-xs font-medium text-foreground mb-1">
                          {attr.name}
                        </label>
                        <select
                          value={String(currentVal ?? "")}
                          onChange={(e) =>
                            handleAttributeChange(attr.name, e.target.value)
                          }
                          className="w-full h-9 px-3 rounded-xl border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                        >
                          {(attr.availableOptions ?? []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }

                  return (
                    <div key={attr.name}>
                      <label className="block text-xs font-medium text-foreground mb-1">
                        {attr.name}{" "}
                        {attr.unit && (
                          <span className="text-muted-foreground">
                            ({attr.unit})
                          </span>
                        )}
                      </label>
                      <input
                        type={
                          attr.widgetType === "number_input" ? "number" : "text"
                        }
                        value={String(currentVal ?? "")}
                        onChange={(e) =>
                          handleAttributeChange(
                            attr.name,
                            attr.widgetType === "number_input"
                              ? Number(e.target.value)
                              : e.target.value
                          )
                        }
                        className="w-full h-9 px-3 rounded-xl border border-border/80 bg-white text-xs text-foreground focus:outline-none focus:border-primary/50"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Publish Toggle */}
          <div className="pt-2 border-t border-border/70">
            <label className="flex items-center justify-between p-3.5 rounded-xl border border-border/80 bg-muted/10 cursor-pointer">
              <div>
                <span className="block text-xs font-semibold text-foreground">
                  Publish Product
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  Make this product visible in the live storefront catalog.
                </span>
              </div>
              <input
                type="checkbox"
                checked={isPublish}
                onChange={(e) => setIsPublish(e.target.checked)}
                className="size-4 accent-primary cursor-pointer"
              />
            </label>
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="px-6 py-4 border-t border-border/80 bg-muted/10 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-border/80 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 transition-all shadow-sm shadow-primary/20 cursor-pointer disabled:opacity-60 flex items-center gap-2"
          >
            {mutation.isPending ? (
              <>
                <RefreshCw className="size-3.5 animate-spin" />
                <span>{isEditing ? "Saving..." : "Creating..."}</span>
              </>
            ) : (
              <>
                {isEditing ? (
                  <Save className="size-3.5" />
                ) : (
                  <PackagePlus className="size-3.5" />
                )}
                <span>{isEditing ? "Save Changes" : "Create Product"}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </motion.div>
  );
};

const ProductFormDrawer = ({
  isOpen,
  editingProduct,
  categories,
  onClose,
}: ProductFormDrawerProps) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm cursor-pointer"
            aria-hidden="true"
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10 pointer-events-none">
            <ProductFormPanel
              key={editingProduct?._id ?? "new"}
              editingProduct={editingProduct}
              categories={categories}
              onClose={onClose}
            />
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ProductFormDrawer;
