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

const BACKEND_API_URL =
  import.meta.env.VITE_BACKEND_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:8000";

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

let hasAttemptedSocketRefresh = false;

socket.on("connect", () => {
  hasAttemptedSocketRefresh = false;
  socket.emit("join", { roomId: ADMIN_ORDERS_ROOM });
});

socket.on("connect_error", async (err) => {
  if (err.message !== "Unauthorized" || hasAttemptedSocketRefresh) {
    return;
  }
  hasAttemptedSocketRefresh = true;
  try {
    const res = await fetch(`${BACKEND_API_URL}/api/auth/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (res.ok && !socket.connected) {
      socket.connect();
    }
  } catch {
    // Wait for next explicit connect or API reauth
  }
});

export function connectAdminSocket(): void {
  hasAttemptedSocketRefresh = false;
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
