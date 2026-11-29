
export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export type Credentials = LoginCredentials;

export interface User {
  id: number | string;
  firstname: string;
  lastname: string;
  email: string;
  role: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateUserData {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  role?: string;
}

export interface PaginatedResponse<T> {
  currentPage: number;
  perPage: number;
  total: number;
  data: T[];
}

export type PaginatedUsersResponse = PaginatedResponse<User>;

export interface ListUsersParams {
  currentPage?: number;
  perPage?: number;
}

export interface CategoryAttribute {
  name: string;
  widgetType: string;
  defaultValue: string | number | boolean | string[];
  availableOptions?: string[];
  unit?: string;
  isRequired?: boolean;
}

export interface CategoryPriceConfigItem {
  priceType: "base" | "additional";
  availableOptions: string[];
}

export interface Category {
  _id: string;
  name: string;
  description?: string;
  priceConfiguration: Record<string, CategoryPriceConfigItem>;
  attributes: CategoryAttribute[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductPriceConfigItem {
  priceType: "base" | "additional";
  availableOptions: Record<string, number>;
}

export interface ProductAttributeValue {
  name: string;
  value: string | number | boolean | string[];
}

export interface Product {
  _id: string;
  name: string;
  description: string;
  image: string;
  priceConfiguration: Record<string, ProductPriceConfigItem>;
  attributes: ProductAttributeValue[];
  categoryId: string;
  category?: Pick<
    Category,
    "_id" | "name" | "attributes" | "priceConfiguration"
  >;
  isPublish: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginatedProductsResponse {
  data: Product[];
  total: number;
  pageSize: number;
  currentPage: number;
}

export interface ListProductsParams {
  q?: string;
  categoryId?: string;
  isPublish?: boolean;
  page?: number;
  limit?: number;
}

export interface AuthResponse {
  accessToken: string;
  token: string;
  refreshToken?: string;
  user: User;
}

export interface ApiErrorResponse {
  message: string;
  statusCode?: number;
}