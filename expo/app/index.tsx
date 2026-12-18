import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { BillsSection } from "@/components/staff/Bills";
import { FloorSection } from "@/components/staff/Floor";
import { KitchenSection } from "@/components/staff/Kitchen";
import { ActionButton, Problem, Skeletons } from "@/components/staff/parts";
import { StockSection } from "@/components/staff/Stock";
import { TodaySection } from "@/components/staff/Today";
import { Text } from "@/components/ui/Text";
import { ROLE_LABEL, SECTION_LABEL, sectionsFor, useStaff, type Section } from "@/lib/staff";
import { signOut } from "@/lib/supabase-auth";

export default function WorkScreen() {
  const insets = useSafeAreaInsets();
  const staff = useStaff();
  const sections = staff.restaurant ? sectionsFor(staff.restaurant.role) : [];
  const [section, setSection] = useState<Section | null>(null);
  const first = sections[0] ?? null;

  useEffect(() => {
    setSection(first);
  }, [first, staff.restaurant?.id]);

  if (!staff.loading && !staff.signedIn) return <Redirect href="/sign-in" />;

  if (staff.loading) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 20 }}>
        <Skeletons />
      </View>
    );
  }

  if (staff.failed) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 20 }}>
        <Problem text="We couldn't load your restaurant. Check your connection." onRetry={staff.reload} />
        <View className="px-margin pt-item">
          <ActionButton label="Sign out" kind="quiet" onPress={() => void signOut()} />
        </View>
      </View>
    );
  }

  const restaurant = staff.restaurant;
  if (!restaurant) {
    return (
      <View className="flex-1 justify-center gap-inset bg-background px-margin" style={{ paddingTop: insets.top }}>
        <Text className="text-[28px] font-bold leading-[34px] text-foreground">You&apos;re not on a team yet</Text>
        <Text className="text-[17px] text-muted-foreground">
          Ask your owner or manager to invite the email you signed in with. Owners set up their restaurant on the SmartQR website.
        </Text>
        <ActionButton label="Check again" onPress={staff.reload} />
        <ActionButton label="Sign out" kind="quiet" onPress={() => void signOut()} />
      </View>
    );
  }

  const current = section && sections.includes(section) ? section : first;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-item px-margin pb-item pt-stack">
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[22px] font-bold leading-[28px] text-foreground">
            {restaurant.name}
          </Text>
          <Text className="text-[13px] text-muted-foreground">
            {ROLE_LABEL[restaurant.role] ?? "Staff"}
            {staff.name ? ` · ${staff.name}` : ""}
          </Text>
        </View>
        {staff.restaurants.length > 1 ? (
          <ActionButton
            kind="quiet"
            label="Switch"
            onPress={() => {
              const others = staff.restaurants;
              const next = others[(others.findIndex((r) => r.id === restaurant.id) + 1) % others.length];
              if (next) staff.choose(next.id);
            }}
          />
        ) : null}
        <ActionButton kind="quiet" label="Sign out" onPress={() => void signOut()} />
      </View>
      {sections.length > 1 && current ? (
        <View className="px-margin pb-stack">
          <SegmentedControl options={sections.map((s) => ({ value: s, label: SECTION_LABEL[s] }))} value={current} onChange={setSection} />
        </View>
      ) : null}
      <View className="flex-1">
        {current === "today" ? <TodaySection restaurant={restaurant} /> : null}
        {current === "kitchen" ? <KitchenSection restaurant={restaurant} /> : null}
        {current === "floor" ? <FloorSection restaurant={restaurant} /> : null}
        {current === "bills" ? <BillsSection restaurant={restaurant} /> : null}
        {current === "stock" ? <StockSection restaurant={restaurant} /> : null}
      </View>
    </View>
  );
}
