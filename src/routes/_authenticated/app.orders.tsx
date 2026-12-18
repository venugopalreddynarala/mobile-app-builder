import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Bell, BellOff, Clock, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { EmptyState, PageHeader, RouteError, RouteNotFound, RoutePending } from "@/components/app/route-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useNow, useRestaurant } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import {
  DELAY_MINUTES,
  ORDER_STATUS_LABEL,
  canTransition,
  minutesSince,
  roleCanSetStatus,
  type OrderStatus,
} from "@/lib/rules";
import { boardOrdersQuery, type BoardOrder } from "@/lib/staff-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/orders")({
  loader: ({ context }) => context.queryClient.ensureQueryData(boardOrdersQuery(context.membership.restaurant.id)),
  component: OrdersPage,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Station = "all" | "kitchen" | "beverage" | "dessert";
const STATION_LABEL: Record<Station, string> = { all: "All stations", kitchen: "Kitchen", beverage: "Beverages", dessert: "Desserts" };
const SOUND_KEY = "smartqr.orderSound";

const NEXT_ACTION: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  placed: { to: "accepted", label: "Accept" },
  accepted: { to: "preparing", label: "Start preparing" },
  preparing: { to: "ready", label: "Mark ready" },
  ready: { to: "served", label: "Mark served" },
};

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Sound is optional; some browsers block it until the page is clicked.
  }
}

function OrdersPage() {
  const { restaurant, role } = useRestaurant();
  const queryClient = useQueryClient();
  const { data: orders } = useSuspenseQuery(boardOrdersQuery(restaurant.id));
  const now = useNow();
  const [station, setStation] = useState<Station>("all");
  const [search, setSearch] = useState("");
  const [sound, setSound] = useState(false);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => setSound(window.localStorage.getItem(SOUND_KEY) === "on"), []);

  useEffect(() => {
    const placed = orders.filter((o) => o.status === "placed").map((o) => o.id);
    if (seen.current && sound && placed.some((id) => !seen.current?.has(id))) beep();
    seen.current = new Set(placed);
  }, [orders, sound]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["r", restaurant.id] });

  const setStatus = useMutation({
    mutationFn: async (input: { id: string; status: OrderStatus }) => {
      const { error } = await supabase.rpc("staff_update_order_status", { p_order: input.id, p_status: input.status });
      if (error) throw new Error(error.message);
    },
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: refresh,
  });

  const setItemReady = useMutation({
    mutationFn: async (input: { id: string; ready: boolean }) => {
      const { error } = await supabase.rpc("staff_set_item_ready", { p_item: input.id, p_ready: input.ready });
      if (error) throw new Error(error.message);
    },
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: refresh,
  });

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (station !== "all" && !order.items.some((item) => item.station === station)) return false;
      if (!term) return true;
      return (
        String(order.order_number).includes(term) ||
        (order.table?.label ?? "").toLowerCase().includes(term) ||
        order.items.some((item) => item.name.toLowerCase().includes(term))
      );
    });
  }, [orders, station, search]);

  const columns: { title: string; statuses: OrderStatus[] }[] = [
    { title: "New orders", statuses: ["placed", "accepted"] },
    { title: "Preparing", statuses: ["preparing"] },
    { title: "Ready", statuses: ["ready"] },
  ];
  const done = filtered.filter((o) => ["served", "completed", "cancelled"].includes(o.status)).reverse();

  function card(order: BoardOrder) {
    const minutes = minutesSince(order.created_at, now);
    const inKitchen = ["placed", "accepted", "preparing"].includes(order.status);
    const delayed = inKitchen && minutes >= DELAY_MINUTES;
    const next = NEXT_ACTION[order.status];
    const canNext = next ? roleCanSetStatus(role, next.to) && canTransition(order.status, next.to) : false;
    const canCancel = canTransition(order.status, "cancelled") && roleCanSetStatus(role, "cancelled");
    const canTick = (order.status === "accepted" || order.status === "preparing") && roleCanSetStatus(role, "ready");
    return (
      <article
        key={order.id}
        className={cn("rounded-xl border bg-card p-4", delayed && "border-destructive ring-1 ring-destructive")}
        aria-label={`Order ${order.order_number}, table ${order.table?.label ?? "?"}`}
      >
        <header className="flex items-start justify-between gap-2">
          <div>
            <p className="font-display text-xl font-bold">Table {order.table?.label ?? "?"}</p>
            <p className="text-xs text-muted-foreground">
              Order #{order.order_number} · {order.source === "staff" ? "Taken by staff" : "From QR"}
            </p>
          </div>
          <div className="text-right">
            <Badge variant={order.status === "ready" ? "default" : "secondary"}>{ORDER_STATUS_LABEL[order.status]}</Badge>
            <p className={cn("mt-1 flex items-center justify-end gap-1 text-xs tabular-nums", delayed ? "font-semibold text-destructive" : "text-muted-foreground")}>
              <Clock className="size-3" /> {minutes} min{delayed ? " · delayed" : ""}
            </p>
          </div>
        </header>
        <ul className="mt-3 space-y-2">
          {order.items.map((item) => {
            const addons = Array.isArray(item.addons) ? (item.addons as { name?: string }[]) : [];
            const dim = station !== "all" && item.station !== station;
            return (
              <li key={item.id} className={cn("flex items-start gap-2 text-sm", dim && "opacity-40")}>
                {canTick ? (
                  <Checkbox
                    className="mt-0.5"
                    checked={item.is_ready}
                    aria-label={`${item.name} ready`}
                    onCheckedChange={(value) => setItemReady.mutate({ id: item.id, ready: value === true })}
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className={cn("font-medium", item.is_ready && order.status !== "ready" && "text-muted-foreground line-through")}>
                    {item.quantity} × {item.name}
                    {item.variant_name ? ` (${item.variant_name})` : ""}
                  </p>
                  {addons.length > 0 ? (
                    <p className="text-xs text-muted-foreground">+ {addons.map((a) => a.name).join(", ")}</p>
                  ) : null}
                  {item.instructions ? <p className="text-xs font-medium text-warning">“{item.instructions}”</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
        {order.note ? <p className="mt-3 rounded-md bg-accent px-3 py-2 text-xs text-accent-foreground">Note: {order.note}</p> : null}
        {canNext || canCancel ? (
          <footer className="mt-4 flex gap-2">
            {canNext && next ? (
              <Button className="flex-1" disabled={setStatus.isPending} onClick={() => setStatus.mutate({ id: order.id, status: next.to })}>
                {next.label}
              </Button>
            ) : null}
            {canCancel ? (
              <Button
                variant="outline"
                disabled={setStatus.isPending}
                onClick={() => {
                  if (window.confirm(`Cancel order #${order.order_number}? It will be removed from the bill.`)) {
                    setStatus.mutate({ id: order.id, status: "cancelled" });
                  }
                }}
              >
                Cancel
              </Button>
            ) : null}
          </footer>
        ) : null}
      </article>
    );
  }

  return (
    <div>
      <PageHeader
        title="Live orders"
        description="New orders appear here on their own. Orders waiting 15 minutes or more are outlined in red."
        actions={
          <Button
            variant="outline"
            onClick={() => {
              const next = !sound;
              setSound(next);
              window.localStorage.setItem(SOUND_KEY, next ? "on" : "off");
              if (next) beep();
            }}
          >
            {sound ? <Bell /> : <BellOff />} Sound {sound ? "on" : "off"}
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <ToggleGroup type="single" value={station} onValueChange={(value) => setStation((value || "all") as Station)} variant="outline" aria-label="Station">
          {(Object.keys(STATION_LABEL) as Station[]).map((key) => (
            <ToggleGroupItem key={key} value={key}>
              {STATION_LABEL[key]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search order, table or item" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
        </div>
      </div>
      <Tabs defaultValue="board">
        <TabsList>
          <TabsTrigger value="board">In progress</TabsTrigger>
          <TabsTrigger value="done">Served and closed ({done.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="board">
          <div className="grid gap-4 lg:grid-cols-3">
            {columns.map((column) => {
              const list = filtered.filter((o) => column.statuses.includes(o.status));
              return (
                <section key={column.title} className="rounded-xl bg-secondary/60 p-3" aria-label={column.title}>
                  <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-bold uppercase tracking-wide">
                    {column.title}
                    <span className="rounded-full bg-background px-2 py-0.5 text-xs tabular-nums">{list.length}</span>
                  </h2>
                  <div className="space-y-3">
                    {list.length === 0 ? <p className="px-1 py-6 text-center text-sm text-muted-foreground">Nothing here.</p> : list.map(card)}
                  </div>
                </section>
              );
            })}
          </div>
        </TabsContent>
        <TabsContent value="done">
          {done.length === 0 ? (
            <EmptyState title="No finished orders yet" description="Served, completed and cancelled orders from the last 18 hours appear here." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{done.map(card)}</div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
