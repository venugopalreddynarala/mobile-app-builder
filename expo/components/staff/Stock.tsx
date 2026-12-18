import { Image } from "expo-image";
import { FlatList, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Toggle } from "@/components/native";
import { useToast } from "@/components/ui/Toast";
import { getStaffMenu, setItemAvailability } from "@/lib/api.gen";
import { errorText, formatINR, useLive, type Restaurant } from "@/lib/staff";

import { Problem, Quiet, Skeletons } from "./parts";

export function StockSection({ restaurant }: { restaurant: Restaurant }) {
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { data, error, refresh, setData } = useLive(() => getStaffMenu({ restaurantId: restaurant.id }), restaurant.id, 20000);

  if (!data) return error ? <Problem text={errorText(error, "We couldn't load the menu.")} onRetry={() => void refresh()} /> : <Skeletons />;

  async function change(itemId: string, available: boolean) {
    setData((prev) => (prev ? { items: prev.items.map((i) => (i.id === itemId ? { ...i, isAvailable: available } : i)) } : prev));
    try {
      await setItemAvailability({ itemId, available });
    } catch (e) {
      toast.show({ message: errorText(e, "That didn't save. Try again.") });
      await refresh();
    }
  }

  return (
    <FlatList
      data={data.items}
      keyExtractor={(i) => i.id}
      contentContainerStyle={{ paddingTop: 8, paddingBottom: insets.bottom + 32 }}
      ListEmptyComponent={<Quiet text="The menu is empty. An owner or manager adds items on the website." />}
      renderItem={({ item }) => (
        <View className="min-h-[64px] flex-row items-center gap-item px-margin py-stack">
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} contentFit="cover" transition={200} style={{ width: 48, height: 48, borderRadius: 12 }} accessible={false} />
          ) : (
            <View className="h-[48px] w-[48px] rounded-control bg-muted" />
          )}
          <View className="flex-1">
            <Toggle label={item.name} detail={`${item.categoryName} · ${formatINR(item.pricePaise)} · ${item.isAvailable ? "In stock" : "Out of stock"}`} value={item.isAvailable} onChange={(value) => void change(item.id, value)} />
          </View>
        </View>
      )}
    />
  );
}
