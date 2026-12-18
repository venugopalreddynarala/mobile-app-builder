import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getFloor, listOrders, setTableOpen, updateOrderStatus, updateServiceRequest, type GetFloorOutput, type ListOrdersOutput } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { can, errorText, useLive, type Restaurant } from "@/lib/staff";

import { ActionButton, Problem, Quiet, SectionTitle, Skeletons, Ticket } from "./parts";

type Row =
  | { kind: "title"; key: string; title: string; count?: number }
  | { kind: "empty"; key: string; text: string }
  | { kind: "request"; key: string; request: GetFloorOutput["requests"][number] }
  | { kind: "ready"; key: string; order: ListOrdersOutput["orders"][number] }
  | { kind: "table"; key: string; table: GetFloorOutput["tables"][number] };

const REQUEST_LABEL: Record<string, string> = { waiter: "Wants a waiter", water: "Asked for water", bill: "Asked for the bill" };

export function FloorSection({ restaurant }: { restaurant: Restaurant }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const { data, error, refresh } = useLive(async () => {
    const [floor, orders] = await Promise.all([getFloor({ restaurantId: restaurant.id }), listOrders({ restaurantId: restaurant.id })]);
    return { floor, ready: orders.orders.filter((o) => o.status === "ready") };
  }, restaurant.id);

  async function act(id: string, work: () => Promise<unknown>, done?: string) {
    setBusy(id);
    try {
      await work();
      success();
      if (done) toast.show({ message: done });
    } catch (e) {
      toast.show({ message: errorText(e, "That didn't go through. Try again.") });
    } finally {
      setBusy(null);
      await refresh();
    }
  }

  if (!data) return error ? <Problem text={errorText(error, "We couldn't load the floor.")} onRetry={() => void refresh()} /> : <Skeletons />;

  const canServe = can(restaurant.role, "serve");
  const canOrder = can(restaurant.role, "order");
  const rows: Row[] = [
    { kind: "title", key: "t-waiting", title: "Waiting for you", count: data.floor.requests.length + data.ready.length },
    ...(data.floor.requests.length + data.ready.length === 0 ? [{ kind: "empty" as const, key: "e-waiting", text: "No table is waiting. Calls and ready orders appear here." }] : []),
    ...data.floor.requests.map((request) => ({ kind: "request" as const, key: `r-${request.id}`, request })),
    ...data.ready.map((order) => ({ kind: "ready" as const, key: `o-${order.id}`, order })),
    { kind: "title", key: "t-tables", title: "Tables" },
    ...(data.floor.tables.length === 0 ? [{ kind: "empty" as const, key: "e-tables", text: "No tables yet. An owner or manager adds them on the website." }] : []),
    ...data.floor.tables.map((table) => ({ kind: "table" as const, key: `t-${table.id}`, table })),
  ];

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      renderItem={({ item: row }) => {
        if (row.kind === "title") return <SectionTitle count={row.count}>{row.title}</SectionTitle>;
        if (row.kind === "empty") return <Quiet text={row.text} />;
        if (row.kind === "request") {
          const { request } = row;
          return (
            <Ticket>
              <Text className="text-[22px] font-extrabold leading-[28px] text-foreground">Table {request.tableLabel}</Text>
              <Text className="text-[17px] text-foreground">
                {REQUEST_LABEL[request.type] ?? "Needs help"}
                {request.status === "acknowledged" ? " · on the way" : ""}
              </Text>
              <View className="mt-item flex-row gap-stack">
                {request.status === "pending" ? (
                  <ActionButton className="flex-1" kind="quiet" label="On my way" disabled={busy === request.id} onPress={() => void act(request.id, () => updateServiceRequest({ requestId: request.id, status: "acknowledged" }))} />
                ) : null}
                <ActionButton className="flex-1" label="Done" disabled={busy === request.id} onPress={() => void act(request.id, () => updateServiceRequest({ requestId: request.id, status: "completed" }))} />
              </View>
            </Ticket>
          );
        }
        if (row.kind === "ready") {
          const { order } = row;
          return (
            <Ticket>
              <Text className="text-[22px] font-extrabold leading-[28px] text-foreground">Table {order.tableLabel}</Text>
              <Text className="text-[17px] text-foreground">Order #{order.orderNumber} is ready</Text>
              <Text className="mt-inline text-[15px] text-muted-foreground">{order.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}</Text>
              {canServe ? (
                <ActionButton className="mt-item" label="Mark served" disabled={busy === order.id} onPress={() => void act(order.id, () => updateOrderStatus({ orderId: order.id, status: "served" }))} />
              ) : null}
            </Ticket>
          );
        }
        const { table } = row;
        const occupied = table.sessionId !== null;
        return (
          <Ticket>
            <View className="flex-row items-center gap-item">
              <View className="flex-1">
                <Text className="text-[22px] font-extrabold leading-[28px] text-foreground">Table {table.label}</Text>
                <Text className="text-[15px] text-muted-foreground">
                  {table.seats} seats · {occupied ? "Occupied" : "Free"}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-[13px] text-muted-foreground">PIN</Text>
                <Text className="text-[22px] font-bold leading-[28px] text-foreground" style={{ fontVariant: ["tabular-nums"], letterSpacing: 2 }}>
                  {table.pin}
                </Text>
              </View>
            </View>
            <View className="mt-item flex-row gap-stack">
              {occupied ? (
                <ActionButton className="flex-1" kind="quiet" label="Free table" disabled={busy === table.id} onPress={() => void act(table.id, () => setTableOpen({ tableId: table.id, open: false, ...(table.sessionId ? { sessionId: table.sessionId } : {}) }), `Table ${table.label} is free`)} />
              ) : (
                <ActionButton className="flex-1" kind="quiet" label="Open table" disabled={busy === table.id} onPress={() => void act(table.id, () => setTableOpen({ tableId: table.id, open: true }), `Table ${table.label} opened`)} />
              )}
              {canOrder ? <ActionButton className="flex-1" label="Take order" onPress={() => router.push({ pathname: "/order/[tableId]", params: { tableId: table.id, label: table.label } })} /> : null}
            </View>
          </Ticket>
        );
      }}
    />
  );
}
