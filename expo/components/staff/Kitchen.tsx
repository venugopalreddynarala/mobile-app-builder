import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl, useNow } from "@/components/native";
import { Text } from "@/components/ui/Text";
import { setOrderItemReady, updateOrderStatus, type ListOrdersOutput, listOrders } from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { can, errorText, useLive, type Restaurant } from "@/lib/staff";
import { cn } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";

import { ActionButton, Problem, Quiet, Skeletons, Ticket } from "./parts";

type Order = ListOrdersOutput["orders"][number];
type Station = "all" | "kitchen" | "beverage" | "dessert";

const STATUS_LABEL: Record<string, string> = { placed: "New", accepted: "Accepted", preparing: "Preparing", ready: "Ready to serve" };
const NEXT: Record<string, { to: "accepted" | "preparing" | "ready" | "served"; label: string; by: "kitchen" | "serve" }> = {
  placed: { to: "accepted", label: "Accept", by: "kitchen" },
  accepted: { to: "preparing", label: "Start preparing", by: "kitchen" },
  preparing: { to: "ready", label: "Mark ready", by: "kitchen" },
  ready: { to: "served", label: "Mark served", by: "serve" },
};
const RANK: Record<string, number> = { placed: 0, accepted: 1, preparing: 2, ready: 3 };
const DELAY_MINUTES = 15;

export function KitchenSection({ restaurant }: { restaurant: Restaurant }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const now = useNow("minute");
  const [station, setStation] = useState<Station>("all");
  const { data, error, refresh } = useLive(() => listOrders({ restaurantId: restaurant.id }), restaurant.id);
  const [busy, setBusy] = useState<string | null>(null);

  async function act(id: string, work: () => Promise<unknown>) {
    setBusy(id);
    try {
      await work();
      success();
    } catch (e) {
      toast.show({ message: errorText(e, "That didn't go through. Try again.") });
    } finally {
      setBusy(null);
      await refresh();
    }
  }

  if (!data) return error ? <Problem text={errorText(error, "We couldn't load the orders.")} onRetry={() => void refresh()} /> : <Skeletons />;

  const orders = data.orders
    .filter((o) => station === "all" || o.items.some((i) => i.station === station))
    .sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || a.createdAt.localeCompare(b.createdAt));

  const renderOrder = ({ item: order }: { item: Order }) => {
    const minutes = Math.max(0, Math.floor((now.getTime() - new Date(order.createdAt).getTime()) / 60000));
    const delayed = order.status !== "ready" && minutes >= DELAY_MINUTES;
    const next = NEXT[order.status];
    const canNext = next ? can(restaurant.role, next.by) : false;
    const canTick = can(restaurant.role, "kitchen") && (order.status === "accepted" || order.status === "preparing");
    return (
      <Ticket alert={delayed}>
        <View className="flex-row items-start gap-item">
          <View className="flex-1">
            <Text className="text-[28px] font-extrabold leading-[34px] text-foreground">Table {order.tableLabel}</Text>
            <Text className="text-[13px] text-muted-foreground">
              #{order.orderNumber} · {STATUS_LABEL[order.status] ?? "Order"}
            </Text>
          </View>
          <View className={cn("rounded-control px-item py-inline", delayed ? "bg-destructive" : order.status === "ready" ? "bg-primary" : "bg-secondary")}>
            <Text
              className={cn("text-[15px] font-bold", delayed ? "text-destructive-foreground" : order.status === "ready" ? "text-primary-foreground" : "text-foreground")}
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {minutes} min
            </Text>
          </View>
        </View>
        <View className="mt-item gap-stack">
          {order.items.map((line) => {
            const dim = station !== "all" && line.station !== station;
            const body = (
              <View className={cn("flex-1", dim && "opacity-40")}>
                <Text className={cn("text-[17px] font-medium text-foreground", line.isReady && order.status !== "ready" && "text-muted-foreground")} style={line.isReady && order.status !== "ready" ? { textDecorationLine: "line-through" } : undefined}>
                  {line.quantity} × {line.name}
                  {line.variantName ? ` (${line.variantName})` : ""}
                </Text>
                {line.addons.length > 0 ? <Text className="text-[13px] text-muted-foreground">+ {line.addons.join(", ")}</Text> : null}
                {line.instructions ? <Text className="text-[13px] font-semibold text-foreground">“{line.instructions}”</Text> : null}
              </View>
            );
            if (!canTick) {
              return (
                <View key={line.id} className="flex-row">
                  {body}
                </View>
              );
            }
            return (
              <Pressable
                key={line.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: line.isReady }}
                accessibilityLabel={`${line.name} ready`}
                className="min-h-[44px] flex-row items-center gap-item active:opacity-60"
                onPress={() => {
                  tick();
                  void act(order.id, () => setOrderItemReady({ itemId: line.id, ready: !line.isReady }));
                }}
              >
                <View className={cn("h-[24px] w-[24px] items-center justify-center rounded-full border-2", line.isReady ? "border-primary bg-primary" : "border-muted-foreground")}>
                  {line.isReady ? <View className="h-[10px] w-[10px] rounded-full bg-primary-foreground" /> : null}
                </View>
                {body}
              </Pressable>
            );
          })}
        </View>
        {order.note ? <Text className="mt-item rounded-control bg-secondary p-item text-[15px] text-foreground">Note: {order.note}</Text> : null}
        {canNext && next ? (
          <ActionButton className="mt-inset" label={next.label} disabled={busy === order.id} onPress={() => void act(order.id, () => updateOrderStatus({ orderId: order.id, status: next.to }))} />
        ) : null}
      </Ticket>
    );
  };

  return (
    <FlatList
      data={orders}
      keyExtractor={(o) => o.id}
      renderItem={renderOrder}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
      ListHeaderComponent={
        <View className="px-margin pb-inset pt-stack">
          <SegmentedControl
            options={[
              { value: "all", label: "All" },
              { value: "kitchen", label: "Kitchen" },
              { value: "beverage", label: "Drinks" },
              { value: "dessert", label: "Desserts" },
            ]}
            value={station}
            onChange={setStation}
          />
        </View>
      }
      ListEmptyComponent={<Quiet text="No orders in progress. New ones appear here on their own." />}
    />
  );
}
