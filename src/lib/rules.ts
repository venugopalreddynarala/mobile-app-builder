// Business rules shared by screens. The database enforces the same rules; these keep the UI honest.

export const ORDER_STATUSES = [
  "placed",
  "accepted",
  "preparing",
  "ready",
  "served",
  "completed",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["accepted", "cancelled"],
  accepted: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served"],
  served: ["completed"],
  completed: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = ["placed", "accepted", "preparing", "ready"];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Placed",
  accepted: "Accepted",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  completed: "Completed",
  cancelled: "Cancelled",
};

export interface PricedLine {
  unitPricePaise: number;
  quantity: number;
}

export interface Totals {
  subtotalPaise: number;
  taxPaise: number;
  totalPaise: number;
}

// Tax is a percentage of the subtotal, rounded to the nearest paisa.
export function computeTotals(lines: readonly PricedLine[], taxRatePercent: number): Totals {
  const subtotalPaise = lines.reduce((sum, line) => sum + line.unitPricePaise * line.quantity, 0);
  const taxPaise = Math.round((subtotalPaise * taxRatePercent) / 100);
  return { subtotalPaise, taxPaise, totalPaise: subtotalPaise + taxPaise };
}

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export type StaffRole = "owner" | "manager" | "cashier" | "kitchen" | "waiter";

export const ROLE_LABEL: Record<StaffRole, string> = {
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
  kitchen: "Kitchen staff",
  waiter: "Waiter",
};

// Which staff roles may move an order to a status. Mirrors the database check.
const STATUS_ROLES: Record<OrderStatus, readonly StaffRole[]> = {
  placed: [],
  accepted: ["owner", "manager", "kitchen"],
  preparing: ["owner", "manager", "kitchen"],
  ready: ["owner", "manager", "kitchen"],
  cancelled: ["owner", "manager", "kitchen"],
  served: ["owner", "manager", "waiter"],
  completed: ["owner", "manager", "cashier"],
};

export function roleCanSetStatus(role: StaffRole, to: OrderStatus): boolean {
  return STATUS_ROLES[to].includes(role);
}

export function minutesSince(iso: string, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
}

// An order still in the kitchen after this many minutes is shown as delayed.
export const DELAY_MINUTES = 15;

// Ways a diner can pay online from the table page.
export const ONLINE_CHANNELS = [
  { id: "upi", label: "UPI" },
  { id: "card", label: "Card" },
  { id: "netbanking", label: "Net banking" },
  { id: "wallet", label: "Wallet" },
] as const;
export type OnlineChannel = (typeof ONLINE_CHANNELS)[number]["id"];

export function onlineChannelLabel(channel: string | null | undefined): string {
  return ONLINE_CHANNELS.find((c) => c.id === channel)?.label ?? "Online";
}

// "in cash at the counter", "by card at the counter", "online (UPI)"
export function paidHow(method: string | null | undefined, channel?: string | null): string {
  if (method === "online") return `online (${onlineChannelLabel(channel)})`;
  return method === "card" ? "by card at the counter" : "in cash at the counter";
}
