import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listBills, recordPayment, type ListBillsOutput } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { can, errorText, formatINR, useLive, type Restaurant } from "@/lib/staff";

import { ActionButton, Problem, Quiet, Skeletons, Ticket } from "./parts";

type Bill = ListBillsOutput["bills"][number];

export function BillsSection({ restaurant }: { restaurant: Restaurant }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, error, refresh } = useLive(() => listBills({ restaurantId: restaurant.id }), restaurant.id);
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; method: "cash" | "card" } | null>(null);
  const [busy, setBusy] = useState(false);
  const canPay = can(restaurant.role, "pay");

  if (!data) return error ? <Problem text={errorText(error, "We couldn't load the bills.")} onRetry={() => void refresh()} /> : <Skeletons />;

  const bills = [...data.bills].sort((a, b) => Number(a.status === "paid") - Number(b.status === "paid"));

  async function pay(bill: Bill, method: "cash" | "card") {
    setBusy(true);
    try {
      await recordPayment({ billId: bill.id, method });
      success();
      toast.show({ message: `Table ${bill.tableLabel} paid ${formatINR(bill.totalPaise)}` });
    } catch (e) {
      toast.show({ message: errorText(e, "The payment wasn't recorded. Try again.") });
    } finally {
      setBusy(false);
      setConfirm(null);
      await refresh();
    }
  }

  return (
    <FlatList
      data={bills}
      keyExtractor={(b) => b.id}
      contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 32 }}
      ListEmptyComponent={<Quiet text="No bills yet. One starts when a table places its first order." />}
      renderItem={({ item: bill }) => {
        const open = openId === bill.id;
        const paid = bill.status === "paid";
        const asking = confirm?.id === bill.id ? confirm.method : null;
        return (
          <Ticket>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Table ${bill.tableLabel}, ${formatINR(bill.totalPaise)}, ${paid ? "paid" : "unpaid"}`}
              className="min-h-[52px] flex-row items-center gap-item active:opacity-60"
              onPress={() => setOpenId(open ? null : bill.id)}
            >
              <View className="flex-1">
                <Text className="text-[22px] font-extrabold leading-[28px] text-foreground">Table {bill.tableLabel}</Text>
                <Text className="text-[13px] text-muted-foreground">
                  Bill #{bill.billNumber} · {paid ? `Paid by ${bill.paymentMethod === "card" ? "card" : "cash"}` : "Unpaid"}
                </Text>
              </View>
              <Text className={paid ? "text-[22px] font-bold text-muted-foreground" : "text-[22px] font-bold text-foreground"} style={{ fontVariant: ["tabular-nums"] }}>
                {formatINR(bill.totalPaise)}
              </Text>
            </Pressable>
            {open ? (
              <View className="mt-item border-t-hairline border-border pt-item">
                {bill.items.map((line) => (
                  <View key={line.id} className="flex-row gap-item py-inline">
                    <Text className="flex-1 text-[15px] text-foreground">
                      {line.quantity} × {line.name}
                    </Text>
                    <Text className="text-[15px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                      {formatINR(line.lineTotalPaise)}
                    </Text>
                  </View>
                ))}
                <View className="mt-stack flex-row py-inline">
                  <Text className="flex-1 text-[15px] text-muted-foreground">Subtotal</Text>
                  <Text className="text-[15px] text-foreground">{formatINR(bill.subtotalPaise)}</Text>
                </View>
                <View className="flex-row py-inline">
                  <Text className="flex-1 text-[15px] text-muted-foreground">Tax ({bill.taxRate}%)</Text>
                  <Text className="text-[15px] text-foreground">{formatINR(bill.taxPaise)}</Text>
                </View>
                {paid ? null : !canPay ? (
                  <Text className="mt-item text-[13px] text-muted-foreground">Only a cashier, manager or owner can record a payment.</Text>
                ) : asking ? (
                  <View className="mt-item gap-stack">
                    <ActionButton label={busy ? "Recording…" : `Confirm ${formatINR(bill.totalPaise)} paid ${asking === "card" ? "by card" : "in cash"}`} disabled={busy} onPress={() => void pay(bill, asking)} />
                    <ActionButton kind="quiet" label="Not yet" disabled={busy} onPress={() => setConfirm(null)} />
                  </View>
                ) : (
                  <View className="mt-item flex-row gap-stack">
                    <ActionButton className="flex-1" label="Paid in cash" onPress={() => setConfirm({ id: bill.id, method: "cash" })} />
                    <ActionButton className="flex-1" kind="quiet" label="Paid by card" onPress={() => setConfirm({ id: bill.id, method: "card" })} />
                  </View>
                )}
              </View>
            ) : null}
          </Ticket>
        );
      }}
    />
  );
}
