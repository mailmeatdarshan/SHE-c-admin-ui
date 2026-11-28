

//Auth service

import { api } from "./client";
import type {
  Credentials,
  AuthResponse,
  User,
  CreateUserData,
  PaginatedUsersResponse,
  ListUsersParams,
} from "@/types";

export const AUTH_SERVICE = '/api/auth';
export const CATALOG_SERVICE = '/api/catalog';


export const login = (Credential: Credentials) =>
  api.post<AuthResponse>(`${AUTH_SERVICE}/auth/login`, Credential);

export const self = () =>
  api.get<User>(`${AUTH_SERVICE}/auth/self`);

export const logout = () =>
  api.post<{ message: string }>(`${AUTH_SERVICE}/auth/logout`);

export const getUsers = (params?: ListUsersParams) =>
  api.get<PaginatedUsersResponse>(`${AUTH_SERVICE}/users`, { params });

export const createUser = (userData: CreateUserData) =>
  api.post<{ id: number }>(`${AUTH_SERVICE}/users`, userData);


export const loginRequest = login;