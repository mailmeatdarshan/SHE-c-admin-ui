import { io, type Socket } from "socket.io-client";
import type { Order } from "@/types";

export type OrderEventType =
  | "ORDER_CREATE"
  | "PAYMENT_STATUS_UPDATE"
  | "ORDER_STATUS_UPDATE";

export interface OrderKafkaEvent {
  event_type: OrderEventType;
  data: Partial<Order> & { _id?: string; userId?: string };
}

interface ServerToClientEvents {
  "order-update": (event: OrderKafkaEvent) => void;
  join: (payload: { roomId: string }) => void;
  "auth-error": (payload: { message: string }) => void;
}

interface ClientToServerEvents {
  join: (payload?: { roomId?: string; id?: string }) => void;
}

const SOCKET_SERVICE_URL =
  import.meta.env.VITE_SOCKET_SERVICE_URL || "http://localhost:5004";

export const ADMIN_ORDERS_ROOM = "admin-orders";

export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  SOCKET_SERVICE_URL,
  {
    withCredentials: true,
    autoConnect: false,
  }
);

socket.on("connect", () => {
  socket.emit("join", { roomId: ADMIN_ORDERS_ROOM });
});

export function connectAdminSocket(): void {
  if (!socket.connected) {
    socket.connect();
  } else {
    socket.emit("join", { roomId: ADMIN_ORDERS_ROOM });
  }
}

export function disconnectAdminSocket(): void {
  if (socket.connected) {
    socket.disconnect();
  }
}

export default socket;
