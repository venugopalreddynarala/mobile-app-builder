import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { membershipsQuery } from "@/lib/staff-data";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Set up your restaurant – SmartQR" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context }) => {
    await supabase.rpc("accept_invites");
    const memberships = await context.queryClient.fetchQuery(membershipsQuery(context.userId));
    if (memberships.length > 0) throw redirect({ to: "/app" });
  },
  component: OnboardingPage,
});

function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ name: "", address: "", phone: "", gstin: "", taxRate: "5" });

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("create_restaurant", {
        p_name: form.name,
        p_address: form.address,
        p_phone: form.phone,
        p_gstin: form.gstin,
        p_tax_rate: Number(form.taxRate),
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["memberships"] });
      toast.success("Your restaurant is ready. Add your menu and tables next.");
      void navigate({ to: "/app" });
    },
    onError: (error) => toast.error(friendlyError(error)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate();
  }

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-lg">
        <Brand />
        <h1 className="mt-8 text-3xl font-bold">Tell us about your restaurant</h1>
        <p className="mt-2 text-muted-foreground">
          You&apos;ll be its owner. If a restaurant invited you as staff, sign in with the email they invited instead.
        </p>
        <form onSubmit={submit} className="mt-8 grid gap-4 rounded-xl border bg-card p-6 shadow-lift sm:grid-cols-2">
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
            <Label htmlFor="gstin">GST number (optional)</Label>
            <Input id="gstin" maxLength={20} value={form.gstin} onChange={set("gstin")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tax">Tax on bills (%)</Label>
            <Input id="tax" type="number" required min={0} max={100} step="0.01" value={form.taxRate} onChange={set("taxRate")} />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full" disabled={create.isPending}>
              {create.isPending ? "Creating…" : "Create restaurant"}
            </Button>
          </div>
        </form>
        <Button
          variant="link"
          className="mt-4 px-0 text-foreground"
          onClick={() => void supabase.auth.signOut().then(() => navigate({ to: "/auth" }))}
        >
          Sign out
        </Button>
      </div>
    </main>
  );
}
