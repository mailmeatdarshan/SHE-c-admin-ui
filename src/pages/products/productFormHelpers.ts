import type {
  Category,
  Product,
  ProductAttributeValue,
  ProductPriceConfigItem,
} from "@/types";

export type { Category, Product, ProductAttributeValue };

export type ProductPriceConfigurationMap = Record<
  string,
  ProductPriceConfigItem
>;

export const buildInitialPriceConfig = (
  category: Category | null,
  existing?: ProductPriceConfigurationMap
): ProductPriceConfigurationMap => {
  if (!category) return existing ?? {};
  const result: ProductPriceConfigurationMap = {};
  for (const [key, item] of Object.entries(category.priceConfiguration)) {
    const options: Record<string, number> = {};
    for (const opt of item.availableOptions) {
      options[opt] = existing?.[key]?.availableOptions?.[opt] ?? 0;
    }
    result[key] = { priceType: item.priceType, availableOptions: options };
  }
  return result;
};

export const buildInitialAttributes = (
  category: Category | null,
  existing?: ProductAttributeValue[]
): ProductAttributeValue[] => {
  if (!category) return existing ?? [];
  return category.attributes.map((attr) => {
    const found = existing?.find((a) => a.name === attr.name);
    return {
      name: attr.name,
      value: found ? found.value : attr.defaultValue,
    };
  });
};

export const extractApiErrorMessage = (err: unknown, fallback: string) => {
  const axiosErr = err as {
    response?: { data?: { errors?: Array<{ msg: string }>; message?: string } };
    message?: string;
  };
  return (
    axiosErr.response?.data?.errors?.[0]?.msg ||
    axiosErr.response?.data?.message ||
    axiosErr.message ||
    fallback
  );
};
