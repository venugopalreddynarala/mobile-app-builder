import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { EmptyState, PageHeader, RouteError, RouteNotFound, RoutePending } from "@/components/app/route-states";
import { VegMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useRestaurant } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatINR } from "@/lib/rules";
import { menuQuery, uploadRestaurantImage, type MenuCategory, type MenuData } from "@/lib/staff-data";

export const Route = createFileRoute("/_authenticated/app/menu")({
  loader: ({ context }) => context.queryClient.ensureQueryData(menuQuery(context.membership.restaurant.id)),
  component: MenuPage,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

type Item = MenuData["items"][number];
type Station = MenuCategory["station"];
interface Extra {
  name: string;
  price: string;
}
interface ItemForm {
  id: string | null;
  name: string;
  description: string;
  price: string;
  categoryId: string;
  isVeg: boolean;
  isPopular: boolean;
  isRecommended: boolean;
  imageUrl: string | null;
  variants: Extra[];
  addons: Extra[];
}

const STATIONS: Record<Station, string> = { kitchen: "Kitchen", beverage: "Beverage counter", dessert: "Dessert counter" };
const toPaise = (rupees: string) => Math.round(Number(rupees) * 100);
const toRupees = (paise: number) => String(paise / 100);

function MenuPage() {
  const { restaurant, canManage } = useRestaurant();
  const queryClient = useQueryClient();
  const { data: menu } = useSuspenseQuery(menuQuery(restaurant.id));
  const [itemForm, setItemForm] = useState<ItemForm | null>(null);
  const [categoryForm, setCategoryForm] = useState<{ id: string | null; name: string; station: Station } | null>(null);
  const [uploading, setUploading] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["r", restaurant.id, "menu"] });

  const setAvailable = useMutation({
    mutationFn: async (input: { id: string; available: boolean }) => {
      const { error } = await supabase.rpc("staff_set_item_availability", { p_item: input.id, p_available: input.available });
      if (error) throw new Error(error.message);
    },
    onMutate: async (input) => {
      const key = menuQuery(restaurant.id).queryKey;
      await queryClient.cancelQueries({ queryKey: key });
      queryClient.setQueryData(key, (prev) =>
        prev ? { ...prev, items: prev.items.map((i) => (i.id === input.id ? { ...i, is_available: input.available } : i)) } : prev,
      );
    },
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: refresh,
  });

  const saveCategory = useMutation({
    mutationFn: async () => {
      if (!categoryForm) return;
      const values = { name: categoryForm.name.trim(), station: categoryForm.station };
      const { error } = categoryForm.id
        ? await supabase.from("menu_categories").update(values).eq("id", categoryForm.id)
        : await supabase.from("menu_categories").insert({ ...values, restaurant_id: restaurant.id, sort_order: menu.categories.length + 1 });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      toast.success("Category saved.");
      setCategoryForm(null);
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const deleteCategory = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("menu_categories").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Category deleted."),
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const saveItem = useMutation({
    mutationFn: async () => {
      if (!itemForm) return;
      const price = toPaise(itemForm.price);
      if (!Number.isFinite(price) || price < 0) throw new Error("Enter a valid price.");
      const extras = (list: Extra[]) =>
        list
          .filter((e) => e.name.trim())
          .map((e, index) => ({ name: e.name.trim(), price_paise: toPaise(e.price), sort_order: index + 1 }));
      const variants = extras(itemForm.variants);
      const addons = extras(itemForm.addons);
      if ([...variants, ...addons].some((e) => !Number.isFinite(e.price_paise) || e.price_paise < 0)) {
        throw new Error("Enter a valid price for every size and extra.");
      }
      const values = {
        name: itemForm.name.trim(),
        description: itemForm.description.trim(),
        price_paise: price,
        category_id: itemForm.categoryId,
        is_veg: itemForm.isVeg,
        is_popular: itemForm.isPopular,
        is_recommended: itemForm.isRecommended,
        image_url: itemForm.imageUrl,
      };
      let id = itemForm.id;
      if (id) {
        const { error } = await supabase.from("menu_items").update(values).eq("id", id);
        if (error) throw new Error(error.message);
      } else {
        const { data, error } = await supabase
          .from("menu_items")
          .insert({ ...values, restaurant_id: restaurant.id, sort_order: menu.items.length + 1 })
          .select("id")
          .single();
        if (error) throw new Error(error.message);
        id = data.id;
      }
      const itemId = id;
      const clearVariants = await supabase.from("menu_item_variants").delete().eq("item_id", itemId);
      if (clearVariants.error) throw new Error(clearVariants.error.message);
      const clearAddons = await supabase.from("menu_item_addons").delete().eq("item_id", itemId);
      if (clearAddons.error) throw new Error(clearAddons.error.message);
      if (variants.length > 0) {
        const { error } = await supabase.from("menu_item_variants").insert(variants.map((v) => ({ ...v, item_id: itemId, restaurant_id: restaurant.id })));
        if (error) throw new Error(error.message);
      }
      if (addons.length > 0) {
        const { error } = await supabase.from("menu_item_addons").insert(addons.map((a) => ({ ...a, item_id: itemId, restaurant_id: restaurant.id })));
        if (error) throw new Error(error.message);
      }
    },
    onSuccess: () => {
      toast.success("Item saved. Diners see the change straight away.");
      setItemForm(null);
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const archiveItem = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("menu_items").update({ archived: true }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Item removed from the menu. Past orders keep its name and price."),
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  function openItem(item?: Item, categoryId?: string) {
    setItemForm(
      item
        ? {
            id: item.id,
            name: item.name,
            description: item.description,
            price: toRupees(item.price_paise),
            categoryId: item.category_id,
            isVeg: item.is_veg,
            isPopular: item.is_popular,
            isRecommended: item.is_recommended,
            imageUrl: item.image_url,
            variants: [...item.variants].sort((a, b) => a.sort_order - b.sort_order).map((v) => ({ name: v.name, price: toRupees(v.price_paise) })),
            addons: [...item.addons].sort((a, b) => a.sort_order - b.sort_order).map((a) => ({ name: a.name, price: toRupees(a.price_paise) })),
          }
        : {
            id: null,
            name: "",
            description: "",
            price: "",
            categoryId: categoryId ?? menu.categories[0]?.id ?? "",
            isVeg: true,
            isPopular: false,
            isRecommended: false,
            imageUrl: null,
            variants: [],
            addons: [],
          },
    );
  }

  async function pickImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadRestaurantImage(restaurant.id, file);
      setItemForm((prev) => (prev ? { ...prev, imageUrl: url } : prev));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The photo couldn't be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  function extrasEditor(kind: "variants" | "addons", title: string, hint: string) {
    if (!itemForm) return null;
    const list = itemForm[kind];
    const update = (next: Extra[]) => setItemForm((prev) => (prev ? { ...prev, [kind]: next } : prev));
    return (
      <fieldset className="space-y-2 sm:col-span-2">
        <legend className="text-sm font-medium">{title}</legend>
        <p className="text-xs text-muted-foreground">{hint}</p>
        {list.map((extra, index) => (
          <div key={index} className="grid grid-cols-[minmax(0,1fr)_7rem_auto] gap-2">
            <Input aria-label={`${title} name`} placeholder="Name" maxLength={60} value={extra.name} onChange={(e) => update(list.map((x, i) => (i === index ? { ...x, name: e.target.value } : x)))} />
            <Input aria-label={`${title} price in rupees`} type="number" min={0} step="0.01" placeholder="₹" value={extra.price} onChange={(e) => update(list.map((x, i) => (i === index ? { ...x, price: e.target.value } : x)))} />
            <Button type="button" variant="ghost" size="icon" aria-label="Remove" onClick={() => update(list.filter((_, i) => i !== index))}>
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => update([...list, { name: "", price: "" }])}>
          <Plus /> Add
        </Button>
      </fieldset>
    );
  }

  return (
    <div>
      <PageHeader
        title="Menu"
        description={canManage ? "Switch an item off when it runs out; diners can't order it until it's back." : "Switch an item off when it runs out."}
        actions={
          canManage ? (
            <>
              <Button variant="outline" onClick={() => setCategoryForm({ id: null, name: "", station: "kitchen" })}>
                <Plus /> Category
              </Button>
              <Button onClick={() => openItem()} disabled={menu.categories.length === 0}>
                <Plus /> Item
              </Button>
            </>
          ) : undefined
        }
      />

      {menu.categories.length === 0 ? (
        <EmptyState
          title="Your menu is empty"
          description="Start with a category such as Coffee or Main Course, then add items to it."
          action={canManage ? <Button onClick={() => setCategoryForm({ id: null, name: "", station: "kitchen" })}>Add a category</Button> : undefined}
        />
      ) : (
        <div className="space-y-6">
          {menu.categories.map((category) => {
            const items = menu.items.filter((i) => i.category_id === category.id);
            return (
              <section key={category.id} className="rounded-xl border bg-card" aria-label={category.name}>
                <header className="flex items-center gap-3 border-b px-5 py-3">
                  <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{category.name}</h2>
                  <span className="hidden text-xs text-muted-foreground sm:inline">{STATIONS[category.station]}</span>
                  {canManage ? (
                    <>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${category.name}`} onClick={() => setCategoryForm({ id: category.id, name: category.name, station: category.station })}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${category.name}`}
                        onClick={() => {
                          if (window.confirm(`Delete "${category.name}" and its ${items.length} item(s)? This can't be undone.`)) deleteCategory.mutate(category.id);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  ) : null}
                </header>
                {items.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-muted-foreground">
                    No items yet.{" "}
                    {canManage ? (
                      <button type="button" className="font-medium text-foreground underline" onClick={() => openItem(undefined, category.id)}>
                        Add one
                      </button>
                    ) : null}
                  </p>
                ) : (
                  <ul className="divide-y">
                    {items.map((item) => (
                      <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
                        {item.image_url ? (
                          <img src={item.image_url} alt="" loading="lazy" className="size-12 rounded-lg object-cover" />
                        ) : (
                          <div className="size-12 rounded-lg bg-secondary" />
                        )}
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 font-medium">
                            <VegMark veg={item.is_veg} />
                            <span className="truncate">{item.name}</span>
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {formatINR(item.price_paise)}
                            {item.variants.length > 0 ? ` · ${item.variants.length} sizes` : ""}
                            {item.addons.length > 0 ? ` · ${item.addons.length} extras` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="hidden text-xs text-muted-foreground sm:inline">{item.is_available ? "In stock" : "Out of stock"}</span>
                          <Switch checked={item.is_available} aria-label={`${item.name} in stock`} onCheckedChange={(available) => setAvailable.mutate({ id: item.id, available })} />
                          {canManage ? (
                            <>
                              <Button variant="ghost" size="icon" aria-label={`Edit ${item.name}`} onClick={() => openItem(item)}>
                                <Pencil />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`Remove ${item.name}`}
                                onClick={() => {
                                  if (window.confirm(`Remove "${item.name}" from the menu?`)) archiveItem.mutate(item.id);
                                }}
                              >
                                <Trash2 />
                              </Button>
                            </>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={categoryForm !== null} onOpenChange={(open) => !open && setCategoryForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{categoryForm?.id ? "Edit category" : "New category"}</DialogTitle>
            <DialogDescription>The station decides which kitchen screen filter its items appear under.</DialogDescription>
          </DialogHeader>
          <form
            className="grid gap-4"
            onSubmit={(event: FormEvent) => {
              event.preventDefault();
              saveCategory.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="category-name">Name</Label>
              <Input id="category-name" required maxLength={60} value={categoryForm?.name ?? ""} onChange={(e) => setCategoryForm((p) => (p ? { ...p, name: e.target.value } : p))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category-station">Prepared at</Label>
              <Select value={categoryForm?.station ?? "kitchen"} onValueChange={(value) => setCategoryForm((p) => (p ? { ...p, station: value as Station } : p))}>
                <SelectTrigger id="category-station">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(STATIONS) as Station[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {STATIONS[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saveCategory.isPending}>
                Save category
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={itemForm !== null} onOpenChange={(open) => !open && setItemForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{itemForm?.id ? "Edit item" : "New item"}</DialogTitle>
            <DialogDescription>Prices are in rupees and exclude tax.</DialogDescription>
          </DialogHeader>
          {itemForm ? (
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                saveItem.mutate();
              }}
            >
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="item-name">Name</Label>
                <Input id="item-name" required maxLength={80} value={itemForm.name} onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="item-description">Description</Label>
                <Textarea id="item-description" maxLength={300} rows={2} value={itemForm.description} onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="item-price">Price (₹)</Label>
                <Input id="item-price" type="number" required min={0} step="0.01" value={itemForm.price} onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="item-category">Category</Label>
                <Select value={itemForm.categoryId} onValueChange={(value) => setItemForm({ ...itemForm, categoryId: value })}>
                  <SelectTrigger id="item-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {menu.categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 sm:col-span-2">
                {itemForm.imageUrl ? <img src={itemForm.imageUrl} alt="" className="size-16 rounded-lg object-cover" /> : <div className="size-16 rounded-lg bg-secondary" />}
                <div className="min-w-0 flex-1 space-y-2">
                  <Label htmlFor="item-image">Photo</Label>
                  <Input id="item-image" type="file" accept="image/*" disabled={uploading} onChange={(e) => void pickImage(e)} />
                </div>
              </div>
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={itemForm.isVeg} onCheckedChange={(v) => setItemForm({ ...itemForm, isVeg: v })} /> Vegetarian
              </label>
              <label className="flex items-center gap-3 text-sm">
                <Switch checked={itemForm.isPopular} onCheckedChange={(v) => setItemForm({ ...itemForm, isPopular: v })} /> Show as popular
              </label>
              <label className="flex items-center gap-3 text-sm sm:col-span-2">
                <Switch checked={itemForm.isRecommended} onCheckedChange={(v) => setItemForm({ ...itemForm, isRecommended: v })} /> Show as recommended
              </label>
              {extrasEditor("variants", "Sizes", "Optional. Each size has its own full price, for example Regular ₹180 and Large ₹220.")}
              {extrasEditor("addons", "Extras", "Optional. Each extra adds to the price, for example Extra cheese ₹60.")}
              <DialogFooter className="sm:col-span-2">
                <Button type="submit" disabled={saveItem.isPending || uploading || !itemForm.categoryId}>
                  {saveItem.isPending ? "Saving…" : "Save item"}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
