import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/app/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRestaurant } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { uploadRestaurantImage } from "@/lib/staff-data";

export const Route = createFileRoute("/_authenticated/app/settings")({
  component: SettingsPage,
});

function SettingsPage() {
  const { restaurant, canManage } = useRestaurant();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    name: restaurant.name,
    address: restaurant.address,
    phone: restaurant.phone,
    email: restaurant.email,
    gstin: restaurant.gstin,
    taxRate: String(restaurant.tax_rate),
    hours: restaurant.business_hours,
  });
  const [logo, setLogo] = useState<string | null>(restaurant.logo_url);
  const [uploading, setUploading] = useState(false);

  const save = useMutation({
    mutationFn: async () => {
      const taxRate = Number(form.taxRate);
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) throw new Error("Tax rate must be between 0 and 100.");
      const { error } = await supabase
        .from("restaurants")
        .update({
          name: form.name.trim(),
          address: form.address.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          gstin: form.gstin.trim(),
          tax_rate: taxRate,
          business_hours: form.hours.trim(),
          logo_url: logo,
        })
        .eq("id", restaurant.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["memberships"] });
      await router.invalidate();
      toast.success("Settings saved. New bills use the updated tax rate.");
    },
    onError: (error) => toast.error(error.message),
  });

  async function pickLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      setLogo(await uploadRestaurantImage(restaurant.id, file));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The logo couldn't be uploaded.");
    } finally {
      setUploading(false);
    }
  }

  const set = (key: keyof typeof form) => (event: ChangeEvent<HTMLInputElement>) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Restaurant settings" description="These details appear on the diner menu and on receipts." />
      <form onSubmit={submit} className="grid gap-4 rounded-xl border bg-card p-6 sm:grid-cols-2">
        <fieldset disabled={!canManage} className="contents">
          <div className="flex items-center gap-4 sm:col-span-2">
            {logo ? (
              <img src={logo} alt="Restaurant logo" className="size-16 rounded-xl border object-cover" />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-xl bg-secondary text-xs text-muted-foreground">No logo</div>
            )}
            <div className="space-y-2">
              <Label htmlFor="logo">Logo</Label>
              <Input id="logo" type="file" accept="image/*" onChange={(e) => void pickLogo(e)} disabled={uploading} />
            </div>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="name">Restaurant name</Label>
            <Input id="name" required minLength={2} maxLength={120} value={form.name} onChange={set("name")} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="address">Address</Label>
            <Input id="address" maxLength={300} value={form.address} onChange={set("address")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" type="tel" maxLength={30} value={form.phone} onChange={set("phone")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Contact email</Label>
            <Input id="email" type="email" maxLength={254} value={form.email} onChange={set("email")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hours">Opening hours</Label>
            <Input id="hours" maxLength={120} placeholder="Daily 8 am – 11 pm" value={form.hours} onChange={set("hours")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="gstin">GST number</Label>
            <Input id="gstin" maxLength={20} value={form.gstin} onChange={set("gstin")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tax">Tax on bills (%)</Label>
            <Input id="tax" type="number" required min={0} max={100} step="0.01" value={form.taxRate} onChange={set("taxRate")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="currency">Currency</Label>
            <Input id="currency" value="Indian Rupee (₹)" readOnly disabled />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={save.isPending || uploading}>
              {save.isPending ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </fieldset>
      </form>
    </div>
  );
}
