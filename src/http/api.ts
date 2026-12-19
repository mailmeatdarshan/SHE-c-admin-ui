// Auth & Catalog service endpoints

import { api } from "./client";
import type {
  Credentials,
  AuthResponse,
  User,
  CreateUserData,
  PaginatedUsersResponse,
  ListUsersParams,
  Category,
  CreateCategoryData,
  Product,
  PaginatedProductsResponse,
  ListProductsParams,
  ListOrdersParams,
  PaginatedOrdersResponse,
  GetSingleOrderResponse,
  ChangeOrderStatusResponse,
  OrderStatus,
  Coupon,
  CreateCouponData,
  UpdateCouponData,
} from "@/types";

export const AUTH_SERVICE = "/api/auth";
export const CATALOG_SERVICE = "/api/catalog";
export const ORDER_SERVICE = "/api/order";

export const login = (Credential: Credentials) =>
  api.post<AuthResponse>(`${AUTH_SERVICE}/auth/login`, Credential);

export const self = () => api.get<User>(`${AUTH_SERVICE}/auth/self`);

export const logout = () =>
  api.post<{ message: string }>(`${AUTH_SERVICE}/auth/logout`);

export const getUsers = (params?: ListUsersParams) =>
  api.get<PaginatedUsersResponse>(`${AUTH_SERVICE}/users`, { params });

export const createUser = (userData: CreateUserData) =>
  api.post<{ id: number }>(`${AUTH_SERVICE}/users`, userData);

export const getCategories = () =>
  api.get<Category[]>(`${CATALOG_SERVICE}/categories`);

export const createCategory = (categoryData: CreateCategoryData) =>
  api.post<{ id: string }>(`${CATALOG_SERVICE}/categories`, categoryData);

export const getProducts = (params?: ListProductsParams) =>
  api.get<PaginatedProductsResponse>(`${CATALOG_SERVICE}/products`, {
    params,
  });

export const getProduct = (productId: string) =>
  api.get<Product>(`${CATALOG_SERVICE}/products/${productId}`);

export const createProduct = (formData: FormData) =>
  api.post<{ id: string }>(`${CATALOG_SERVICE}/products`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const updateProduct = (productId: string, formData: FormData) =>
  api.put<{ id: string }>(
    `${CATALOG_SERVICE}/products/${productId}`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
    }
  );

export const deleteProduct = (productId: string) =>
  api.delete<{ id: string }>(`${CATALOG_SERVICE}/products/${productId}`);

// Order service
export const getOrders = (params?: ListOrdersParams) =>
  api.get<PaginatedOrdersResponse>(`${ORDER_SERVICE}/orders`, { params });

export const getSingleOrder = (orderId: string, fields?: string) =>
  api.get<GetSingleOrderResponse>(
    `${ORDER_SERVICE}/orders/${encodeURIComponent(orderId)}`,
    {
      params: fields ? { fields } : undefined,
    }
  );

export const changeOrderStatus = (
  orderId: string,
  data: { status: OrderStatus }
) =>
  api.patch<ChangeOrderStatusResponse>(
    `${ORDER_SERVICE}/orders/change-status/${encodeURIComponent(orderId)}`,
    data
  );

// Coupons & Promos (Admin only)
export const getCoupons = () =>
  api.get<{ success: boolean; coupons: Coupon[] }>(`${ORDER_SERVICE}/coupons`);

export const createCoupon = (data: CreateCouponData) =>
  api.post<{ success: boolean; coupon: Coupon }>(
    `${ORDER_SERVICE}/coupons`,
    data
  );

export const updateCoupon = (couponId: string, data: UpdateCouponData) =>
  api.patch<{ success: boolean; coupon: Coupon }>(
    `${ORDER_SERVICE}/coupons/${encodeURIComponent(couponId)}`,
    data
  );

export const deleteCoupon = (couponId: string) =>
  api.delete<{ success: boolean; message: string; coupon: Coupon }>(
    `${ORDER_SERVICE}/coupons/${encodeURIComponent(couponId)}`
  );

export const seedDefaultCoupons = () =>
  api.post<{ success: boolean; seeded: number; coupons: Coupon[] }>(
    `${ORDER_SERVICE}/coupons/seed-defaults`
  );

export const loginRequest = login;
