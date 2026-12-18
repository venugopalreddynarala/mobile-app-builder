import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";
import { getOverview } from "@/lib/api.gen";
import { errorText, formatINR, useLive, type Restaurant } from "@/lib/staff";

import { Problem, Skeletons } from "./parts";

export function TodaySection({ restaurant }: { restaurant: Restaurant }) {
  const insets = useSafeAreaInsets();
  const { data, error, refresh } = useLive(() => getOverview({ restaurantId: restaurant.id }), restaurant.id, 15000);

  if (!data) return error ? <Problem text={errorText(error, "We couldn't load today's figures.")} onRetry={() => void refresh()} /> : <Skeletons />;

  const rows: [string, string][] = [
    ["Orders today", String(data.ordersToday)],
    ["In progress now", String(data.activeOrders)],
    ["Tables occupied", `${data.occupiedTables} of ${data.totalTables}`],
    ["Unpaid bills", data.pendingBills > 0 ? `${data.pendingBills} · ${formatINR(data.pendingPaise)}` : "None"],
    ["Average order", formatINR(data.avgOrderPaise)],
  ];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
      <View className="px-margin pb-group pt-group">
        <Text className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Taken today</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} className="mt-inline text-[56px] font-extrabold leading-[66px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {formatINR(data.revenuePaise)}
        </Text>
        <View className="mt-stack h-[6px] w-[72px] rounded-full bg-primary" />
      </View>
      <View className="mx-margin rounded-card bg-card px-inset">
        {rows.map(([label, value], index) => (
          <View key={label} className={index > 0 ? "min-h-[52px] flex-row items-center border-t-hairline border-border" : "min-h-[52px] flex-row items-center"}>
            <Text className="flex-1 text-[17px] text-foreground">{label}</Text>
            <Text className="text-[17px] font-semibold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {value}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
