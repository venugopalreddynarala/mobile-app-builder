import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Check, Download, ShieldCheck, Smartphone, GlassWater, Minus, Plus, ReceiptText, Search, ShoppingBag } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BrandMark, VegMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getDinerState, getTableInfo, joinTable, payDinerOnline, placeDinerOrder, requestService } from "@/lib/diner.functions";
import { downloadBlob } from "@/lib/download";
import { friendlyError } from "@/lib/errors";
import { ACTIVE_ORDER_STATUSES, ONLINE_CHANNELS, ORDER_STATUS_LABEL, computeTotals, formatINR, onlineChannelLabel, paidHow, type OnlineChannel, type OrderStatus } from "@/lib/rules";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/menu/$slug/$token")({
  loader: ({ params }) => getTableInfo({ data: { slug: params.slug, token: params.token } }),
  head: ({ loaderData }) => {
    const name = loaderData?.ok ? loaderData.data.restaurantName : "Menu";
    return {
      meta: [
        { title: `${name} – order from your table` },
        { name: "description", content: `Browse the menu, order and track your food at ${name}.` },
        { property: "og:title", content: `${name} – order from your table` },
        { property: "og:description", content: "Browse the menu, order and track your food from your phone." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: DinerPage,
  errorComponent: () => <Problem title="We couldn't open the menu" text="Check your connection and scan the QR code again." />,
  notFoundComponent: () => <Problem title="Menu not found" text="Scan the QR code on your table again." />,
});

interface Saved {
  sessionId: string;
  dinerToken: string;
}
interface CartLine {
  key: string;
  itemId: string;
  name: string;
  variantId: string | null;
  variantName: string | null;
  addonIds: string[];
  addonNames: string[];
  unitPricePaise: number;
  quantity: number;
  instructions: string;
}
type State = Extract<Awaited<ReturnType<typeof getDinerState>>, { ok: true }>["data"];
type Item = State["items"][number];

function Problem({ title, text }: { title: string; text: string }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
      <div className="max-w-xs">
        <BrandMark className="mx-auto size-12" />
        <h1 className="mt-4 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-muted-foreground">{text}</p>
      </div>
    </main>
  );
}

const newKey = () => crypto.randomUUID();
const TIMELINE: OrderStatus[] = ["placed", "accepted", "preparing", "ready", "served"];

function DinerPage() {
  const info = Route.useLoaderData();
  const { slug, token } = Route.useParams();
  const storageKey = `smartqr.diner.${token}`;
  const [saved, setSaved] = useState<Saved | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [pin, setPin] = useState("");
  const join = useServerFn(joinTable);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) setSaved(JSON.parse(raw) as Saved);
    } catch {
      // Ignore unreadable saved visits.
    }
    setHydrated(true);
  }, [storageKey]);

  const joinMutation = useMutation({
    mutationFn: async (value: string) => {
      const result = await join({ data: { slug, token, pin: value } });
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    onSuccess: (data) => {
      window.localStorage.setItem(storageKey, JSON.stringify(data));
      setSaved(data);
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  if (!info.ok) {
    return <Problem title="This QR code isn't valid" text="It may have been replaced. Ask your waiter for the current code for this table." />;
  }
  if (!info.data.orderingEnabled) {
    return <Problem title="Ordering is paused for this table" text="Please ask your waiter to take your order." />;
  }
  if (!hydrated) {
    return (
      <main className="mx-auto max-w-md space-y-4 p-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </main>
    );
  }

  if (!saved) {
    const submit = (event: FormEvent) => {
      event.preventDefault();
      joinMutation.mutate(pin);
    };
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <form onSubmit={submit} className="w-full max-w-xs text-center">
          {info.data.logoUrl ? <img src={info.data.logoUrl} alt="" className="mx-auto size-16 rounded-2xl object-cover" /> : <BrandMark className="mx-auto size-14" />}
          <h1 className="mt-4 text-2xl font-bold">{info.data.restaurantName}</h1>
          <p className="mt-1 text-muted-foreground">Table {info.data.tableLabel}</p>
          {info.data.needsPin ? (
            <>
              <Label htmlFor="pin" className="mt-8 block text-base">
                Enter the table PIN
              </Label>
              <p className="mt-1 text-sm text-muted-foreground">Your waiter will tell you the 4-digit PIN. It keeps orders to people at this table.</p>
              <Input
                id="pin"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{4}"
                maxLength={4}
                required
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                className="mt-4 h-14 text-center font-display text-3xl tracking-[0.5em]"
              />
            </>
          ) : (
            <p className="mt-8 text-sm text-muted-foreground">Your waiter has opened this table. You can start ordering.</p>
          )}
          <Button type="submit" size="lg" className="mt-6 h-12 w-full text-base" disabled={joinMutation.isPending}>
            {joinMutation.isPending ? "Opening…" : "See the menu"}
          </Button>
        </form>
      </main>
    );
  }

  return (
    <Ordering
      saved={saved}
      onEnded={() => {
        window.localStorage.removeItem(storageKey);
        setSaved(null);
        setPin("");
      }}
    />
  );
}

function Ordering({ saved, onEnded }: { saved: Saved; onEnded: () => void }) {
  const queryClient = useQueryClient();
  const fetchState = useServerFn(getDinerState);
  const place = useServerFn(placeDinerOrder);
  const request = useServerFn(requestService);
  const payOnline = useServerFn(payDinerOnline);
  const [payOpen, setPayOpen] = useState(false);
  const [channel, setChannel] = useState<OnlineChannel>("upi");
  const [tab, setTab] = useState<"menu" | "orders" | "bill">("menu");
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [note, setNote] = useState("");
  const [orderKey, setOrderKey] = useState(newKey);
  const [picking, setPicking] = useState<Item | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  const queryKey = ["diner", saved.sessionId];
  const state = useQuery({
    queryKey,
    queryFn: async () => {
      const result = await fetchState({ data: saved });
      if (!result.ok) throw new Error(result.code);
      return result.data;
    },
    refetchInterval: 5000,
    retry: (count, error) => error.message !== "SESSION_CLOSED" && count < 2,
  });

  const data = state.data;
  const ended = state.error?.message === "SESSION_CLOSED" || (data && !data.open && data.bill?.status !== "paid");
  useEffect(() => {
    if (ended) onEnded();
  }, [ended, onEnded]);

  const totals = useMemo(() => computeTotals(cart, data?.restaurant.taxRate ?? 0), [cart, data?.restaurant.taxRate]);
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);

  const placeMutation = useMutation({
    mutationFn: async () => {
      const result = await place({
        data: {
          ...saved,
          key: orderKey,
          note,
          lines: cart.map((line) => ({
            menu_item_id: line.itemId,
            variant_id: line.variantId,
            addon_ids: line.addonIds,
            quantity: line.quantity,
            instructions: line.instructions,
          })),
        },
      });
      if (!result.ok) throw new Error(result.code);
    },
    onSuccess: () => {
      setCart([]);
      setNote("");
      setOrderKey(newKey());
      setCartOpen(false);
      setTab("orders");
      toast.success("Order sent to the kitchen.");
    },
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const requestMutation = useMutation({
    mutationFn: async (type: "waiter" | "water" | "bill") => {
      const result = await request({ data: { ...saved, type } });
      if (!result.ok) throw new Error(result.code);
      return type;
    },
    onSuccess: (type) => toast.success(type === "bill" ? "We've asked for your bill." : type === "water" ? "Water is on its way." : "A waiter is on the way."),
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const payMutation = useMutation({
    mutationFn: async () => {
      const result = await payOnline({ data: { ...saved, channel } });
      if (!result.ok) throw new Error(result.code);
    },
    onSuccess: () => {
      setPayOpen(false);
      toast.success("Payment received. Show your code to the cashier.");
    },
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (!data) {
    if (state.isError && !ended) return <Problem title="We couldn't load the menu" text="Check your connection. We'll keep trying." />;
    return (
      <main className="mx-auto max-w-md space-y-4 p-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-10" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </main>
    );
  }

  if (!data.open && data.bill?.status === "paid") return <Receipt data={data} />;
  const canPayOnline = !data.orders.some((o) => ACTIVE_ORDER_STATUSES.includes(o.status));

  function addLine(item: Item, variantId: string | null, addonIds: string[], quantity: number, instructions: string) {
    const variant = item.variants.find((v) => v.id === variantId) ?? null;
    const addons = item.addons.filter((a) => addonIds.includes(a.id));
    const unit = (variant?.pricePaise ?? item.pricePaise) + addons.reduce((s, a) => s + a.pricePaise, 0);
    const key = [item.id, variantId ?? "", [...addonIds].sort().join("+"), instructions.trim()].join("|");
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) return prev.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + quantity) } : l));
      return [
        ...prev,
        {
          key,
          itemId: item.id,
          name: item.name,
          variantId,
          variantName: variant?.name ?? null,
          addonIds,
          addonNames: addons.map((a) => a.name),
          unitPricePaise: unit,
          quantity,
          instructions: instructions.trim(),
        },
      ];
    });
  }
  const changeQty = (key: string, delta: number) =>
    setCart((prev) => prev.flatMap((l) => (l.key !== key ? [l] : l.quantity + delta <= 0 ? [] : [{ ...l, quantity: Math.min(50, l.quantity + delta) }])));
  const inCart = (itemId: string) => cart.filter((l) => l.itemId === itemId).reduce((s, l) => s + l.quantity, 0);

  const term = search.trim().toLowerCase();
  const visible = data.items.filter(
    (i) =>
      (!vegOnly || i.isVeg) &&
      (!term || i.name.toLowerCase().includes(term) || i.description.toLowerCase().includes(term)) &&
      (category === "all" || (category === "popular" ? i.isPopular : category === "recommended" ? i.isRecommended : i.categoryId === category)),
  );
  const chips = [
    { id: "all", name: "All" },
    ...(data.items.some((i) => i.isPopular) ? [{ id: "popular", name: "Popular" }] : []),
    ...(data.items.some((i) => i.isRecommended) ? [{ id: "recommended", name: "Recommended" }] : []),
    ...data.categories,
  ];
  const pending = (type: string) => data.requests.some((r) => r.type === type);
  const activeOrders = data.orders.filter((o) => !["completed", "cancelled"].includes(o.status)).length;

  return (
    <div className="mx-auto min-h-screen max-w-md bg-background pb-40">
      <header className="sticky top-0 z-20 bg-ink px-4 pb-3 pt-4 text-ink-foreground">
        <div className="flex items-center gap-3">
          {data.restaurant.logoUrl ? <img src={data.restaurant.logoUrl} alt="" className="size-10 rounded-xl object-cover" /> : <BrandMark className="size-10" />}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold leading-tight">{data.restaurant.name}</h1>
            <p className="text-sm text-ink-foreground/70">Table {data.tableLabel}</p>
          </div>
        </div>
        <nav className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-ink-foreground/10 p-1" aria-label="Sections">
          {(
            [
              ["menu", "Menu"],
              ["orders", activeOrders > 0 ? `Orders (${activeOrders})` : "Orders"],
              ["bill", "Bill"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? "page" : undefined}
              className={cn("min-h-11 rounded-lg text-sm font-semibold", tab === id ? "bg-primary text-primary-foreground" : "text-ink-foreground/80")}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {!online ? <p className="bg-destructive px-4 py-2 text-center text-sm text-destructive-foreground">You&apos;re offline. Orders can&apos;t be sent until you reconnect.</p> : null}

      {tab === "menu" ? (
        <main className="px-4 pt-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-11 pl-9" placeholder="Search the menu" aria-label="Search the menu" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              aria-pressed={vegOnly}
              className={cn("flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium", vegOnly && "border-veg bg-veg/10")}
            >
              <VegMark veg /> Veg only
            </button>
            {chips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setCategory(chip.id)}
                aria-pressed={category === chip.id}
                className={cn("min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium", category === chip.id && "border-ink bg-ink text-ink-foreground")}
              >
                {chip.name}
              </button>
            ))}
          </div>
          {visible.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">Nothing matches. Try another search or category.</p>
          ) : (
            <ul className="mt-2 divide-y">
              {visible.map((item) => {
                const count = inCart(item.id);
                const simple = item.variants.length === 0 && item.addons.length === 0;
                return (
                  <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-4">
                    <div className="min-w-0">
                      <VegMark veg={item.isVeg} />
                      <h2 className="mt-1 font-sans text-base font-semibold tracking-normal">{item.name}</h2>
                      <p className="font-semibold tabular-nums">{formatINR(item.pricePaise)}</p>
                      <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
                    </div>
                    <div className="flex w-28 flex-col items-center">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} loading="lazy" className={cn("size-28 rounded-xl object-cover", !item.isAvailable && "opacity-40 grayscale")} />
                      ) : (
                        <div className="size-28 rounded-xl bg-secondary" />
                      )}
                      {!item.isAvailable ? (
                        <span className="-mt-4 rounded-md border bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground">Out of stock</span>
                      ) : count > 0 && simple ? (
                        <div className="-mt-5 flex h-10 items-center rounded-lg bg-primary text-primary-foreground shadow-lift">
                          <button type="button" className="flex size-10 items-center justify-center" aria-label={`Remove one ${item.name}`} onClick={() => changeQty(cart.find((l) => l.itemId === item.id)?.key ?? "", -1)}>
                            <Minus className="size-4" />
                          </button>
                          <span className="w-6 text-center font-bold tabular-nums">{count}</span>
                          <button type="button" className="flex size-10 items-center justify-center" aria-label={`Add one more ${item.name}`} onClick={() => addLine(item, null, [], 1, "")}>
                            <Plus className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="-mt-5 flex h-10 w-24 items-center justify-center gap-1 rounded-lg border bg-card text-sm font-bold shadow-lift"
                          aria-label={`Add ${item.name}`}
                          onClick={() => (simple ? addLine(item, null, [], 1, "") : setPicking(item))}
                        >
                          ADD{count > 0 ? ` · ${count}` : ""}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </main>
      ) : null}

      {tab === "orders" ? (
        <main className="space-y-4 px-4 pt-4">
          {data.orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground">Your orders for this visit will appear here.</p>
              <Button className="mt-4" onClick={() => setTab("menu")}>
                Browse the menu
              </Button>
            </div>
          ) : (
            data.orders.map((order) => {
              const step = TIMELINE.indexOf(order.status === "completed" ? "served" : order.status);
              return (
                <article key={order.id} className="rounded-xl border bg-card p-4" aria-label={`Order ${order.orderNumber}`}>
                  <header className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Order #{order.orderNumber}</h2>
                    <span className={cn("rounded-full px-3 py-1 text-xs font-bold", order.status === "cancelled" ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground")}>
                      {ORDER_STATUS_LABEL[order.status]}
                    </span>
                  </header>
                  {order.status !== "cancelled" ? (
                    <ol className="mt-4 grid grid-cols-5 gap-1" aria-label="Order progress">
                      {TIMELINE.map((status, index) => (
                        <li key={status} className="text-center" aria-current={index === step ? "step" : undefined}>
                          <span className={cn("mx-auto flex size-7 items-center justify-center rounded-full text-xs font-bold", index <= step ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground")}>
                            {index < step ? <Check className="size-4" /> : index + 1}
                          </span>
                          <span className={cn("mt-1 block text-[11px]", index === step ? "font-bold" : "text-muted-foreground")}>{ORDER_STATUS_LABEL[status]}</span>
                        </li>
                      ))}
                    </ol>
                  ) : null}
                  <ul className="mt-4 space-y-1 border-t pt-3 text-sm">
                    {order.items.map((item) => (
                      <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                        <span>
                          {item.quantity} × {item.name}
                          {item.variantName ? ` (${item.variantName})` : ""}
                          {item.addons.length > 0 ? <span className="block text-xs text-muted-foreground">+ {item.addons.join(", ")}</span> : null}
                        </span>
                        <span className="tabular-nums">{formatINR(item.lineTotalPaise)}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })
          )}
        </main>
      ) : null}

      {tab === "bill" ? (
        <main className="px-4 pt-4">
          {!data.bill || data.bill.items.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">Your bill starts when you place your first order.</p>
          ) : (
            <section className="rounded-xl border bg-card p-4">
              <h2 className="text-lg font-bold">Bill #{data.bill.billNumber}</h2>
              <BillLines bill={data.bill} />
              {data.bill.onlineCode ? (
                <div className="mt-4 rounded-xl border border-success/40 bg-success/10 p-4 text-center" role="status">
                  <ShieldCheck className="mx-auto size-7 text-success" />
                  <p className="mt-2 font-semibold">
                    Paid online by {onlineChannelLabel(data.bill.channel)} · {formatINR(data.bill.totalPaise)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">Show this code to the cashier to finish.</p>
                  <p className="mt-3 font-display text-5xl font-bold tracking-[0.3em] tabular-nums" aria-label={`Payment code ${data.bill.onlineCode.split("").join(" ")}`}>
                    {data.bill.onlineCode}
                  </p>
                  <p className="mt-3 text-xs text-muted-foreground">Demo payment: no money was taken.</p>
                </div>
              ) : (
                <>
                  <Button className="mt-4 h-12 w-full text-base" disabled={!canPayOnline} onClick={() => setPayOpen(true)}>
                    <Smartphone /> Pay online
                  </Button>
                  {!canPayOnline ? <p className="mt-2 text-center text-sm text-muted-foreground">You can pay online once all your orders are served.</p> : null}
                  <Button
                    variant="outline"
                    className="mt-3 h-12 w-full text-base"
                    disabled={pending("bill") || requestMutation.isPending}
                    onClick={() => requestMutation.mutate("bill")}
                  >
                    <ReceiptText /> {pending("bill") ? "Bill requested" : "Request the bill"}
                  </Button>
                  <p className="mt-3 text-center text-sm text-muted-foreground">Or pay by cash or card at the counter. Your receipt appears here once you&apos;ve paid.</p>
                </>
              )}
            </section>
          )}
          <Drawer open={payOpen} onOpenChange={setPayOpen}>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Pay {data.bill ? formatINR(data.bill.totalPaise) : ""} online</DrawerTitle>
                <DrawerDescription>Demo payment: no money is taken. You&apos;ll get a code to show the cashier.</DrawerDescription>
              </DrawerHeader>
              <RadioGroup value={channel} onValueChange={(value) => setChannel(value as OnlineChannel)} className="gap-2 px-4" aria-label="Payment method">
                {ONLINE_CHANNELS.map((option) => (
                  <Label key={option.id} htmlFor={`pay-${option.id}`} className="flex min-h-12 items-center gap-3 rounded-lg border px-4 text-base has-data-[state=checked]:border-primary has-data-[state=checked]:bg-accent">
                    <RadioGroupItem id={`pay-${option.id}`} value={option.id} />
                    {option.label}
                  </Label>
                ))}
              </RadioGroup>
              <DrawerFooter>
                <Button className="h-12 text-base" disabled={payMutation.isPending} onClick={() => payMutation.mutate()}>
                  {payMutation.isPending ? "Paying…" : `Pay ${data.bill ? formatINR(data.bill.totalPaise) : ""}`}
                </Button>
                <Button variant="outline" className="h-12 text-base" onClick={() => setPayOpen(false)}>
                  Not now
                </Button>
              </DrawerFooter>
            </DrawerContent>
          </Drawer>
        </main>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t bg-background/95 px-4 pb-4 pt-3 backdrop-blur">
        {cartCount > 0 ? (
          <Button className="mb-3 h-14 w-full justify-between rounded-xl px-5 text-base" onClick={() => setCartOpen(true)}>
            <span className="flex items-center gap-2">
              <ShoppingBag className="size-5" /> {cartCount} item{cartCount > 1 ? "s" : ""}
            </span>
            <span>View cart · {formatINR(totals.subtotalPaise)}</span>
          </Button>
        ) : null}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" className="h-11" disabled={pending("waiter") || requestMutation.isPending} onClick={() => requestMutation.mutate("waiter")}>
            <BellRing /> {pending("waiter") ? "Waiter called" : "Call waiter"}
          </Button>
          <Button variant="outline" className="h-11" disabled={pending("water") || requestMutation.isPending} onClick={() => requestMutation.mutate("water")}>
            <GlassWater /> {pending("water") ? "Water requested" : "Ask for water"}
          </Button>
        </div>
      </div>

      <Drawer open={cartOpen} onOpenChange={setCartOpen}>
        <DrawerContent className="mx-auto max-w-md">
          <DrawerHeader className="text-left">
            <DrawerTitle>Your cart</DrawerTitle>
            <DrawerDescription>Table {data.tableLabel}</DrawerDescription>
          </DrawerHeader>
          <div className="max-h-[50vh] overflow-y-auto px-4">
            <ul className="divide-y">
              {cart.map((line) => (
                <li key={line.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {line.name}
                      {line.variantName ? ` (${line.variantName})` : ""}
                    </p>
                    {line.addonNames.length > 0 ? <p className="text-xs text-muted-foreground">+ {line.addonNames.join(", ")}</p> : null}
                    {line.instructions ? <p className="text-xs text-muted-foreground">“{line.instructions}”</p> : null}
                    <p className="text-sm tabular-nums">{formatINR(line.unitPricePaise * line.quantity)}</p>
                  </div>
                  <div className="flex h-10 items-center rounded-lg border">
                    <button type="button" className="flex size-10 items-center justify-center" aria-label={`Remove one ${line.name}`} onClick={() => changeQty(line.key, -1)}>
                      <Minus className="size-4" />
                    </button>
                    <span className="w-6 text-center font-bold tabular-nums">{line.quantity}</span>
                    <button type="button" className="flex size-10 items-center justify-center" aria-label={`Add one more ${line.name}`} onClick={() => changeQty(line.key, 1)}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <Label htmlFor="note" className="mt-3 block">
              Note for the kitchen (optional)
            </Label>
            <Textarea id="note" rows={2} maxLength={500} className="mt-2" value={note} onChange={(e) => setNote(e.target.value)} />
            <dl className="mt-4 space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatINR(totals.subtotalPaise)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Tax ({data.restaurant.taxRate}%)</dt>
                <dd className="tabular-nums">{formatINR(totals.taxPaise)}</dd>
              </div>
              <div className="flex justify-between text-lg font-bold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatINR(totals.totalPaise)}</dd>
              </div>
            </dl>
          </div>
          <DrawerFooter>
            <Button className="h-14 text-base" disabled={cart.length === 0 || placeMutation.isPending || !online} onClick={() => placeMutation.mutate()}>
              {placeMutation.isPending ? "Sending…" : `Place order · ${formatINR(totals.totalPaise)}`}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <ItemPicker item={picking} onClose={() => setPicking(null)} onAdd={addLine} />
    </div>
  );
}

function BillLines({ bill }: { bill: NonNullable<State["bill"]> }) {
  return (
    <>
      <ul className="mt-3 divide-y text-sm">
        {bill.items.map((item) => (
          <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
            <span>
              {item.quantity} × {item.name}
            </span>
            <span className="tabular-nums">{formatINR(item.lineTotalPaise)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-2 space-y-1 border-t pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{formatINR(bill.subtotalPaise)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Tax ({bill.taxRate}%)</dt>
          <dd className="tabular-nums">{formatINR(bill.taxPaise)}</dd>
        </div>
        <div className="flex justify-between text-lg font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatINR(bill.totalPaise)}</dd>
        </div>
      </dl>
    </>
  );
}

function ItemPicker({ item, onClose, onAdd }: { item: Item | null; onClose: () => void; onAdd: (item: Item, variantId: string | null, addonIds: string[], quantity: number, instructions: string) => void }) {
  const [variantId, setVariantId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");

  useEffect(() => {
    setVariantId(item?.variants[0]?.id ?? null);
    setAddonIds([]);
    setQuantity(1);
    setInstructions("");
  }, [item]);

  const unit = item ? (item.variants.find((v) => v.id === variantId)?.pricePaise ?? item.pricePaise) + item.addons.filter((a) => addonIds.includes(a.id)).reduce((s, a) => s + a.pricePaise, 0) : 0;

  return (
    <Drawer open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="mx-auto max-w-md">
        {item ? (
          <>
            <DrawerHeader className="text-left">
              <DrawerTitle>{item.name}</DrawerTitle>
              <DrawerDescription>{item.description}</DrawerDescription>
            </DrawerHeader>
            <div className="max-h-[55vh] space-y-5 overflow-y-auto px-4">
              {item.variants.length > 0 ? (
                <fieldset>
                  <legend className="font-semibold">Size</legend>
                  <RadioGroup value={variantId ?? ""} onValueChange={setVariantId} className="mt-2">
                    {item.variants.map((v) => (
                      <label key={v.id} className="flex min-h-11 items-center gap-3">
                        <RadioGroupItem value={v.id} />
                        <span className="flex-1">{v.name}</span>
                        <span className="tabular-nums">{formatINR(v.pricePaise)}</span>
                      </label>
                    ))}
                  </RadioGroup>
                </fieldset>
              ) : null}
              {item.addons.length > 0 ? (
                <fieldset>
                  <legend className="font-semibold">Extras</legend>
                  <div className="mt-2">
                    {item.addons.map((a) => (
                      <label key={a.id} className="flex min-h-11 items-center gap-3">
                        <Checkbox checked={addonIds.includes(a.id)} onCheckedChange={(on) => setAddonIds((prev) => (on === true ? [...prev, a.id] : prev.filter((id) => id !== a.id)))} />
                        <span className="flex-1">{a.name}</span>
                        <span className="tabular-nums">+ {formatINR(a.pricePaise)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              <div>
                <Label htmlFor="instructions">Special instructions (optional)</Label>
                <Input id="instructions" maxLength={300} className="mt-2 h-11" placeholder="Less sugar, no onion…" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
              </div>
            </div>
            <DrawerFooter className="flex-row gap-3">
              <div className="flex h-14 items-center rounded-xl border">
                <button type="button" className="flex size-12 items-center justify-center" aria-label="Fewer" onClick={() => setQuantity((q) => Math.max(1, q - 1))}>
                  <Minus className="size-4" />
                </button>
                <span className="w-6 text-center font-bold tabular-nums">{quantity}</span>
                <button type="button" className="flex size-12 items-center justify-center" aria-label="More" onClick={() => setQuantity((q) => Math.min(50, q + 1))}>
                  <Plus className="size-4" />
                </button>
              </div>
              <Button
                className="h-14 flex-1 text-base"
                onClick={() => {
                  onAdd(item, variantId, addonIds, quantity, instructions);
                  onClose();
                }}
              >
                Add · {formatINR(unit * quantity)}
              </Button>
            </DrawerFooter>
          </>
        ) : null}
      </DrawerContent>
    </Drawer>
  );
}

function Receipt({ data }: { data: State }) {
  const bill = data.bill;
  if (!bill) return null;
  const paidAt = bill.paidAt ? new Date(bill.paidAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";

  async function download() {
    if (!bill) return;
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: [80, 90 + bill.items.length * 6] });
    const rs = (paise: number) => `Rs ${(paise / 100).toFixed(2)}`;
    let y = 10;
    doc.setFont("helvetica", "bold").setFontSize(12).text(data.restaurant.name, 40, y, { align: "center", maxWidth: 70 });
    doc.setFont("helvetica", "normal").setFontSize(8);
    y += 5;
    if (data.restaurant.address) {
      doc.text(data.restaurant.address, 40, y, { align: "center", maxWidth: 70 });
      y += 4;
    }
    if (data.restaurant.gstin) {
      doc.text(`GSTIN ${data.restaurant.gstin}`, 40, y, { align: "center" });
      y += 4;
    }
    y += 2;
    doc.text(`Receipt #${bill.billNumber}   Table ${data.tableLabel}`, 5, y);
    y += 4;
    doc.text(paidAt, 5, y);
    y += 5;
    for (const item of bill.items) {
      doc.text(`${item.quantity} x ${item.name}`.slice(0, 34), 5, y);
      doc.text(rs(item.lineTotalPaise), 75, y, { align: "right" });
      y += 5;
    }
    y += 2;
    doc.text("Subtotal", 5, y).text(rs(bill.subtotalPaise), 75, y, { align: "right" });
    y += 5;
    doc.text(`Tax (${bill.taxRate}%)`, 5, y).text(rs(bill.taxPaise), 75, y, { align: "right" });
    y += 6;
    doc.setFont("helvetica", "bold").setFontSize(10).text("Total paid", 5, y).text(rs(bill.totalPaise), 75, y, { align: "right" });
    y += 6;
    doc.setFont("helvetica", "normal").setFontSize(8).text(`Paid ${paidHow(bill.method, bill.channel)}`, 5, y);
    downloadBlob(doc.output("blob"), `receipt-${bill.billNumber}.pdf`);
  }

  return (
    <main className="mx-auto min-h-screen max-w-md bg-background p-4">
      <section className="rounded-xl border bg-card p-5">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success text-background">
          <Check className="size-6" />
        </span>
        <h1 className="mt-3 text-center text-2xl font-bold">Paid. Thank you!</h1>
        <p className="text-center text-sm text-muted-foreground">
          {data.restaurant.name} · Table {data.tableLabel}
        </p>
        <p className="mt-1 text-center text-sm text-muted-foreground">
          Receipt #{bill.billNumber} · {paidAt} · Paid {paidHow(bill.method, bill.channel)}
        </p>
        <BillLines bill={bill} />
        <Button className="mt-5 h-12 w-full text-base" onClick={() => void download()}>
          <Download /> Download receipt
        </Button>
      </section>
    </main>
  );
}
