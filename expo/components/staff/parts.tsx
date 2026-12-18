import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { cn } from "@/lib/utils";

export function ActionButton(props: { label: string; onPress: () => void; kind?: "primary" | "quiet" | "danger"; disabled?: boolean; className?: string }) {
  const kind = props.kind ?? "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: props.disabled === true }}
      disabled={props.disabled}
      onPress={props.onPress}
      className={cn(
        "min-h-[48px] items-center justify-center rounded-control px-4",
        kind === "primary" && "bg-primary active:opacity-80",
        kind === "quiet" && "bg-secondary active:opacity-70",
        kind === "danger" && "bg-destructive/10 active:opacity-70",
        props.disabled && "opacity-50",
        props.className,
      )}
    >
      <Text
        className={cn(
          "text-[15px] font-semibold",
          kind === "primary" && "text-primary-foreground",
          kind === "quiet" && "text-foreground",
          kind === "danger" && "text-destructive",
        )}
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

export function SectionTitle({ children, count }: { children: string; count?: number }) {
  return (
    <View className="flex-row items-baseline gap-stack px-margin pb-item pt-group">
      <Text className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">{children}</Text>
      {count !== undefined ? <Text className="text-[13px] font-semibold text-muted-foreground">{count}</Text> : null}
    </View>
  );
}

export function Ticket({ children, alert }: { children: ReactNode; alert?: boolean }) {
  return (
    <View className={cn("mx-margin mb-item rounded-card border-hairline bg-card p-inset", alert ? "border-destructive" : "border-border")}>
      {children}
    </View>
  );
}

export function Skeletons() {
  return (
    <View className="gap-item px-margin pt-group" accessibilityLabel="Loading">
      {[0, 1, 2].map((i) => (
        <View key={i} className="h-[112px] rounded-card bg-muted" />
      ))}
    </View>
  );
}

export function Problem({ text, onRetry }: { text: string; onRetry: () => void }) {
  return (
    <View className="gap-inset px-margin pt-pause">
      <Text className="text-center text-muted-foreground">{text}</Text>
      <ActionButton label="Try again" kind="quiet" onPress={onRetry} />
    </View>
  );
}

export function Quiet({ text }: { text: string }) {
  return <Text className="px-margin py-item text-[15px] text-muted-foreground">{text}</Text>;
}
