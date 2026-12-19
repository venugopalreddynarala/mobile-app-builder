import { z } from "zod/v4";

export const Role = z.enum(["owner", "manager", "cashier", "kitchen", "waiter"]);
export const OrderStatus = z.enum(["placed", "accepted", "preparing", "ready", "served", "completed", "cancelled"]);
export const Station = z.enum(["kitchen", "beverage", "dessert"]);
export const RequestType = z.enum(["waiter", "water", "bill"]);
export const RequestStatus = z.enum(["pending", "acknowledged", "completed"]);
export const Timestamp = z.iso.datetime({ offset: true });
export const RestaurantInput = z.object({ restaurantId: z.uuid() });
export const Ok = z.object({ ok: z.literal(true) });

export const OrderItem = z.object({
  id: z.uuid(),
  name: z.string(),
  variantName: z.string().nullable(),
  addons: z.array(z.string()),
  quantity: z.number(),
  instructions: z.string(),
  station: Station,
  isReady: z.boolean(),
});

export const Order = z.object({
  id: z.uuid(),
  orderNumber: z.number(),
  tableLabel: z.string(),
  status: OrderStatus,
  source: z.string(),
  note: z.string(),
  createdAt: Timestamp,
  items: z.array(OrderItem),
});

export const FloorTable = z.object({
  id: z.uuid(),
  label: z.string(),
  seats: z.number(),
  pin: z.string(),
  orderingEnabled: z.boolean(),
  sessionId: z.uuid().nullable(),
});

export const FloorRequest = z.object({
  id: z.uuid(),
  tableLabel: z.string(),
  type: RequestType,
  status: RequestStatus,
  createdAt: Timestamp,
});

export const MenuItem = z.object({
  id: z.uuid(),
  categoryName: z.string(),
  name: z.string(),
  pricePaise: z.number(),
  imageUrl: z.string().nullable(),
  isVeg: z.boolean(),
  isAvailable: z.boolean(),
  variants: z.array(z.object({ id: z.uuid(), name: z.string(), pricePaise: z.number() })),
});

export const Bill = z.object({
  id: z.uuid(),
  billNumber: z.number(),
  tableLabel: z.string(),
  status: z.enum(["open", "paid"]),
  subtotalPaise: z.number(),
  taxRate: z.number(),
  taxPaise: z.number(),
  totalPaise: z.number(),
  paidAt: Timestamp.nullable(),
  paymentMethod: z.enum(["cash", "card", "online"]).nullable(),
  // Set once the diner has paid online; the bill stays open until staff enter the diner's code.
  onlinePaidAt: Timestamp.nullable(),
  onlineChannel: z.string().nullable(),
  items: z.array(z.object({ id: z.uuid(), name: z.string(), quantity: z.number(), lineTotalPaise: z.number() })),
});

// Postgres returns "+00:00" offsets with microseconds; normalise to an ISO string the phone can parse.
export const iso = (value: string): string => new Date(value).toISOString();
