import * as Crypto from "expo-crypto";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton, Problem, Quiet, Skeletons } from "@/components/staff/parts";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getStaffMenu, placeStaffOrder } from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { errorText, formatINR, useLive, useStaff } from "@/lib/staff";

interface Line {
  key: string;
  menuItemId: string;
  variantId: string | null;
  name: string;
  pricePaise: number;
  available: boolean;
}

export default function TakeOrderScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const { restaurant } = useStaff();
  const params = useLocalSearchParams<{ tableId: string; label?: string }>();
  const restaurantId = restaurant?.id ?? "";
  const { data, error, refresh } = useLive(() => getStaffMenu({ restaurantId }), restaurantId, 30000);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [orderKey, setOrderKey] = useState(() => Crypto.randomUUID());
  const [busy, setBusy] = useState(false);

  const lines = useMemo<Line[]>(
    () =>
      (data?.items ?? []).flatMap((item): Line[] =>
        item.variants.length > 0
          ? item.variants.map((v) => ({ key: `${item.id}:${v.id}`, menuItemId: item.id, variantId: v.id, name: `${item.name} · ${v.name}`, pricePaise: v.pricePaise, available: item.isAvailable }))
          : [{ key: item.id, menuItemId: item.id, variantId: null, name: item.name, pricePaise: item.pricePaise, available: item.isAvailable }],
      ),
    [data],
  );

  if (!restaurant) return <Redirect href="/" />;

  const chosen = lines.filter((l) => (quantities[l.key] ?? 0) > 0);
  const count = chosen.reduce((sum, l) => sum + (quantities[l.key] ?? 0), 0);
  const subtotal = chosen.reduce((sum, l) => sum + l.pricePaise * (quantities[l.key] ?? 0), 0);
  const change = (key: string, delta: number) => {
    tick();
    setQuantities((prev) => ({ ...prev, [key]: Math.min(50, Math.max(0, (prev[key] ?? 0) + delta)) }));
  };

  async function send() {
    setBusy(true);
    try {
      await placeStaffOrder({
        tableId: params.tableId,
        key: orderKey,
        note: "",
        lines: chosen.map((l) => ({ menuItemId: l.menuItemId, variantId: l.variantId, quantity: quantities[l.key] ?? 1 })),
      });
      success();
      setOrderKey(Crypto.randomUUID());
      toast.show({ message: `Order sent for table ${params.label ?? ""}`.trim() });
      router.back();
    } catch (e) {
      toast.show({ message: errorText(e, "The order wasn't sent. Try again.") });
      setBusy(false);
    }
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-item px-margin pb-item pt-stack">
        <Pressable accessibilityRole="button" accessibilityLabel="Back" className="min-h-[44px] min-w-[44px] justify-center active:opacity-60" onPress={() => router.back()}>
          <Text className="text-[17px] font-semibold text-foreground">Back</Text>
        </Pressable>
        <Text className="flex-1 text-[22px] font-bold leading-[28px] text-foreground">Order for table {params.label ?? ""}</Text>
      </View>
      {!data ? (
        error ? (
          <Problem text={errorText(error, "We couldn't load the menu.")} onRetry={() => void refresh()} />
        ) : (
          <Skeletons />
        )
      ) : (
        <FlatList
          data={lines}
          keyExtractor={(l) => l.key}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={<Quiet text="The menu is empty. An owner or manager adds items on the website." />}
          renderItem={({ item: line }) => {
            const quantity = quantities[line.key] ?? 0;
            return (
              <View className="min-h-[60px] flex-row items-center gap-item px-margin py-stack">
                <View className="flex-1">
                  <Text className={line.available ? "text-[17px] text-foreground" : "text-[17px] text-muted-foreground"}>{line.name}</Text>
                  <Text className="text-[13px] text-muted-foreground">{line.available ? formatINR(line.pricePaise) : "Out of stock"}</Text>
                </View>
                {line.available ? (
                  <View className="flex-row items-center rounded-control bg-secondary">
                    <Pressable accessibilityRole="button" accessibilityLabel={`One less ${line.name}`} disabled={quantity === 0} className="h-[44px] w-[44px] items-center justify-center active:opacity-60" onPress={() => change(line.key, -1)}>
                      <Text className={quantity === 0 ? "text-[22px] text-muted-foreground" : "text-[22px] text-foreground"}>−</Text>
                    </Pressable>
                    <Text className="w-[28px] text-center text-[17px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                      {quantity}
                    </Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`One more ${line.name}`} className="h-[44px] w-[44px] items-center justify-center active:opacity-60" onPress={() => change(line.key, 1)}>
                      <Text className="text-[22px] text-foreground">+</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          }}
        />
      )}
      <View className="border-t-hairline border-border bg-background px-margin pt-item" style={{ paddingBottom: insets.bottom + 12 }}>
        <ActionButton label={busy ? "Sending…" : count > 0 ? `Send ${count} to kitchen · ${formatINR(subtotal)}` : "Add items to send"} disabled={busy || count === 0} onPress={() => void send()} />
      </View>
    </View>
  );
}
