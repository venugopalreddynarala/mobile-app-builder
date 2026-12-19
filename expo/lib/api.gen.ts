// lovable-skill: expo-backend-api@14. Generated from src/routes/api/public/ by `bun run gen:api`; do not edit.
import { api, setTokenProvider } from "./lovable-api";
import { getAccessToken } from "./api-auth";

export { ApiError } from "./lovable-api";

setTokenProvider(getAccessToken);

// An enum value in a response that this build was not generated with reaches screens as this literal.
export const UNKNOWN_ENUM_VALUE = "__unknown__";

interface EnumShape {
  enum?: unknown[];
  props?: Record<string, EnumShape>;
  items?: EnumShape;
  anyOf?: Record<string, EnumShape>;
}

function _knownEnums(value: unknown, shape: EnumShape): unknown {
  if (shape.enum) return shape.enum.includes(value) ? value : UNKNOWN_ENUM_VALUE;
  if (shape.anyOf) {
    const branch = shape.anyOf[value === null ? "null" : Array.isArray(value) ? "array" : typeof value];
    return branch ? _knownEnums(value, branch) : value;
  }
  if (Array.isArray(value)) {
    const items = shape.items;
    return items ? value.map((item) => _knownEnums(item, items)) : value;
  }
  if (value !== null && typeof value === "object" && shape.props) {
    const record = value as Record<string, unknown>;
    for (const [key, prop] of Object.entries(shape.props)) {
      if (Object.prototype.hasOwnProperty.call(record, key)) record[key] = _knownEnums(record[key], prop);
    }
  }
  return value;
}

export interface GetFloorInput {
  restaurantId: string;
}
export interface GetFloorOutput {
  tables: {
    id: string;
    label: string;
    seats: number;
    pin: string;
    orderingEnabled: boolean;
    sessionId: string | null;
  }[];
  requests: {
    id: string;
    tableLabel: string;
    type: "waiter" | "water" | "bill" | "__unknown__";
    status: "pending" | "acknowledged" | "completed" | "__unknown__";
    createdAt: string;
  }[];
}
export function getFloor(input: GetFloorInput): Promise<GetFloorOutput> {
  return api.get<GetFloorOutput>(`/api/public/staff/floor` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"requests":{"items":{"props":{"type":{"enum":["waiter","water","bill"]},"status":{"enum":["pending","acknowledged","completed"]}}}}}}) as GetFloorOutput);
}

export interface GetMeOutput {
  name: string;
  restaurants: {
    id: string;
    name: string;
    role: "owner" | "manager" | "cashier" | "kitchen" | "waiter" | "__unknown__";
    taxRate: number;
  }[];
}
export function getMe(): Promise<GetMeOutput> {
  return api.get<GetMeOutput>(`/api/public/staff/me`).then((data) => _knownEnums(data, {"props":{"restaurants":{"items":{"props":{"role":{"enum":["owner","manager","cashier","kitchen","waiter"]}}}}}}) as GetMeOutput);
}

export interface GetOverviewInput {
  restaurantId: string;
}
export interface GetOverviewOutput {
  revenuePaise: number;
  ordersToday: number;
  activeOrders: number;
  occupiedTables: number;
  totalTables: number;
  pendingBills: number;
  pendingPaise: number;
  avgOrderPaise: number;
}
export function getOverview(input: GetOverviewInput): Promise<GetOverviewOutput> {
  return api.get<GetOverviewOutput>(`/api/public/staff/overview` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface GetStaffMenuInput {
  restaurantId: string;
}
export interface GetStaffMenuOutput {
  items: {
    id: string;
    categoryName: string;
    name: string;
    pricePaise: number;
    imageUrl: string | null;
    isVeg: boolean;
    isAvailable: boolean;
    variants: {
      id: string;
      name: string;
      pricePaise: number;
    }[];
  }[];
}
export function getStaffMenu(input: GetStaffMenuInput): Promise<GetStaffMenuOutput> {
  return api.get<GetStaffMenuOutput>(`/api/public/staff/menu` + "?input=" + encodeURIComponent(JSON.stringify(input)));
}

export interface ListBillsInput {
  restaurantId: string;
}
export interface ListBillsOutput {
  bills: {
    id: string;
    billNumber: number;
    tableLabel: string;
    status: "open" | "paid" | "__unknown__";
    subtotalPaise: number;
    taxRate: number;
    taxPaise: number;
    totalPaise: number;
    paidAt: string | null;
    paymentMethod: ("cash" | "card" | "online" | "__unknown__") | null;
    onlinePaidAt: string | null;
    onlineChannel: string | null;
    items: {
      id: string;
      name: string;
      quantity: number;
      lineTotalPaise: number;
    }[];
  }[];
}
export function listBills(input: ListBillsInput): Promise<ListBillsOutput> {
  return api.get<ListBillsOutput>(`/api/public/staff/bills` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"bills":{"items":{"props":{"status":{"enum":["open","paid"]},"paymentMethod":{"anyOf":{"string":{"enum":["cash","card","online"]}}}}}}}}) as ListBillsOutput);
}

export interface ListOrdersInput {
  restaurantId: string;
}
export interface ListOrdersOutput {
  orders: {
    id: string;
    orderNumber: number;
    tableLabel: string;
    status: "placed" | "accepted" | "preparing" | "ready" | "served" | "completed" | "cancelled" | "__unknown__";
    source: string;
    note: string;
    createdAt: string;
    items: {
      id: string;
      name: string;
      variantName: string | null;
      addons: string[];
      quantity: number;
      instructions: string;
      station: "kitchen" | "beverage" | "dessert" | "__unknown__";
      isReady: boolean;
    }[];
  }[];
}
export function listOrders(input: ListOrdersInput): Promise<ListOrdersOutput> {
  return api.get<ListOrdersOutput>(`/api/public/staff/orders` + "?input=" + encodeURIComponent(JSON.stringify(input))).then((data) => _knownEnums(data, {"props":{"orders":{"items":{"props":{"status":{"enum":["placed","accepted","preparing","ready","served","completed","cancelled"]},"items":{"items":{"props":{"station":{"enum":["kitchen","beverage","dessert"]}}}}}}}}}) as ListOrdersOutput);
}

export interface PlaceStaffOrderInput {
  tableId: string;
  key: string;
  note: string;
  /**
   * @minItems 1
   * @maxItems 50
   */
  lines: {
    menuItemId: string;
    variantId: string | null;
    quantity: number;
  }[];
}
export interface PlaceStaffOrderOutput {
  orderId: string;
}
export function placeStaffOrder(input: PlaceStaffOrderInput): Promise<PlaceStaffOrderOutput> {
  return api.post<PlaceStaffOrderOutput>(`/api/public/staff/manual-orders`, input);
}

export interface RecordPaymentInput {
  billId: string;
  method: "cash" | "card";
}
export interface RecordPaymentOutput {
  ok: true | "__unknown__";
}
export function recordPayment(input: RecordPaymentInput): Promise<RecordPaymentOutput> {
  return api.post<RecordPaymentOutput>(`/api/public/staff/bills`, input).then((data) => _knownEnums(data, {"props":{"ok":{"enum":[true]}}}) as RecordPaymentOutput);
}

export interface SetItemAvailabilityInput {
  itemId: string;
  available: boolean;
}
export interface SetItemAvailabilityOutput {
  ok: true | "__unknown__";
}
export function setItemAvailability(input: SetItemAvailabilityInput): Promise<SetItemAvailabilityOutput> {
  return api.post<SetItemAvailabilityOutput>(`/api/public/staff/menu`, input).then((data) => _knownEnums(data, {"props":{"ok":{"enum":[true]}}}) as SetItemAvailabilityOutput);
}

export interface SetOrderItemReadyInput {
  itemId: string;
  ready: boolean;
}
export interface SetOrderItemReadyOutput {
  ok: true | "__unknown__";
}
export function setOrderItemReady(input: SetOrderItemReadyInput): Promise<SetOrderItemReadyOutput> {
  return api.post<SetOrderItemReadyOutput>(`/api/public/staff/order-items`, input).then((data) => _knownEnums(data, {"props":{"ok":{"enum":[true]}}}) as SetOrderItemReadyOutput);
}

export interface SetTableOpenInput {
  tableId: string;
  open: boolean;
  sessionId?: string;
}
export interface SetTableOpenOutput {
  sessionId: string | null;
}
export function setTableOpen(input: SetTableOpenInput): Promise<SetTableOpenOutput> {
  return api.post<SetTableOpenOutput>(`/api/public/staff/tables`, input);
}

export interface UpdateOrderStatusInput {
  orderId: string;
  status: "placed" | "accepted" | "preparing" | "ready" | "served" | "completed" | "cancelled";
}
export interface UpdateOrderStatusOutput {
  ok: true | "__unknown__";
}
export function updateOrderStatus(input: UpdateOrderStatusInput): Promise<UpdateOrderStatusOutput> {
  return api.post<UpdateOrderStatusOutput>(`/api/public/staff/orders`, input).then((data) => _knownEnums(data, {"props":{"ok":{"enum":[true]}}}) as UpdateOrderStatusOutput);
}

export interface UpdateServiceRequestInput {
  requestId: string;
  status: "acknowledged" | "completed";
}
export interface UpdateServiceRequestOutput {
  ok: true | "__unknown__";
}
export function updateServiceRequest(input: UpdateServiceRequestInput): Promise<UpdateServiceRequestOutput> {
  return api.post<UpdateServiceRequestOutput>(`/api/public/staff/requests`, input).then((data) => _knownEnums(data, {"props":{"ok":{"enum":[true]}}}) as UpdateServiceRequestOutput);
}

export interface VerifyOnlinePaymentInput {
  billId: string;
  code: string;
}
export interface VerifyOnlinePaymentOutput {
  ok: true | "__unknown__";
}
export function verifyOnlinePayment(input: VerifyOnlinePaymentInput): Promise<VerifyOnlinePaymentOutput> {
  return api.post<VerifyOnlinePaymentOutput>(`/api/public/staff/online-payments`, input).then((data) => _knownEnums(data, {"props":{"ok":{"enum":[true]}}}) as VerifyOnlinePaymentOutput);
}
