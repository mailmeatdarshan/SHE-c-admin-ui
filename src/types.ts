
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

export type CategoryAttributeWidgetType =
  | "switch"
  | "dropdown"
  | "text_input"
  | "number_input"
  | "radio_group"
  | "checkbox_group";

export interface CategoryAttribute {
  name: string;
  widgetType: CategoryAttributeWidgetType;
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

export interface CreateCategoryData {
  name: string;
  description?: string;
  priceConfiguration: Record<string, CategoryPriceConfigItem>;
  attributes: CategoryAttribute[];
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

export type OrderStatus =
  | "received"
  | "confirmed"
  | "prepared"
  | "out_for_delivery"
  | "delivered"
  | "cancelled";

export type PaymentStatus = "pending" | "paid" | "failed";

export type PaymentMode =
  | "card"
  | "shop_pay"
  | "apple_pay"
  | "paypal"
  | "afterpay"
  | "cod";

export type ShippingMethod = "standard" | "express";

export interface OrderCartItem {
  productId: string;
  name: string;
  packSize?: string;
  image?: string;
  price: number;
  quantity: number;
}

export interface OrderCustomer {
  _id: string;
  firstName: string;
  lastName: string;
  email?: string;
  addresses?: Array<{ text: string; isDefault: boolean }>;
}

export interface Order {
  _id: string;
  customerId: OrderCustomer | string | null;
  userId: string;
  cart: OrderCartItem[];
  address: string;
  comment?: string;
  paymentMode: PaymentMode;
  shippingMethod: ShippingMethod;
  couponCode?: string;
  subtotal: number;
  discountTotal: number;
  deliveryCharges: number;
  taxes: number;
  total: number;
  paymentStatus: PaymentStatus;
  paymentId?: string | null;
  paymentTransactionId?: string | null;
  orderStatus: OrderStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface ListOrdersParams {
  page?: number;
  limit?: number;
  orderStatus?: OrderStatus;
  paymentStatus?: PaymentStatus;
}

export interface PaginatedOrdersResponse {
  success: boolean;
  orders: Order[];
  total: number;
  page: number;
  limit: number;
}

export interface GetSingleOrderResponse {
  success: boolean;
  order: Order;
}

export interface ChangeOrderStatusResponse {
  success: boolean;
  order: Order;
}

export type CouponType = "percentage" | "free_shipping";

export interface Coupon {
  _id: string;
  title: string;
  code: string;
  type: CouponType;
  discount: number;
  minOrderValue: number;
  isActive: boolean;
  showOnStorefront: boolean;
  validUpto: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCouponData {
  title: string;
  code: string;
  type: CouponType;
  discount: number;
  minOrderValue: number;
  isActive: boolean;
  showOnStorefront: boolean;
  validUpto: string;
}

export type UpdateCouponData = Partial<CreateCouponData>;
