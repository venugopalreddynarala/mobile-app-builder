import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { PageHeader, RouteError, RouteNotFound, RoutePending } from "@/components/app/route-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRestaurant } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL, type StaffRole } from "@/lib/rules";
import { staffQuery } from "@/lib/staff-data";

export const Route = createFileRoute("/_authenticated/app/staff")({
  loader: ({ context }) => {
    const { restaurant, role } = context.membership;
    return context.queryClient.ensureQueryData(staffQuery(restaurant.id, role === "owner" || role === "manager"));
  },
  component: StaffPage,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const INVITABLE: StaffRole[] = ["manager", "cashier", "kitchen", "waiter"];

function StaffPage() {
  const { restaurant, role, userId, canManage } = useRestaurant();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(staffQuery(restaurant.id, canManage));
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<StaffRole>("waiter");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["r", restaurant.id, "staff"] });

  const invite = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("staff_invites").insert({
        restaurant_id: restaurant.id,
        email: email.trim().toLowerCase(),
        role: inviteRole,
        invited_by: userId,
      });
      if (error) throw new Error(error.code === "23505" ? "That email has already been invited." : error.message);
    },
    onSuccess: () => {
      toast.success("Invitation saved. They join when they create an account with this email.");
      setEmail("");
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const cancelInvite = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("staff_invites").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const changeRole = useMutation({
    mutationFn: async (input: { id: string; role: StaffRole }) => {
      const { error } = await supabase.from("restaurant_memberships").update({ role: input.role }).eq("id", input.id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Role updated."),
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("restaurant_memberships").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Removed from your team."),
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    invite.mutate();
  }

  return (
    <div>
      <PageHeader title="Staff" description="Each person sees only the screens for their role, on the website and in the phone app." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="rounded-xl border bg-card">
          <h2 className="border-b px-5 py-4 text-lg font-bold">Team ({data.members.length})</h2>
          <ul className="divide-y">
            {data.members.map((member) => (
              <li key={member.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {member.name}
                    {member.user_id === userId ? " (you)" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {role === "owner" && member.role !== "owner" ? (
                    <Select value={member.role} onValueChange={(value) => changeRole.mutate({ id: member.id, role: value as StaffRole })}>
                      <SelectTrigger className="w-36" aria-label={`Role for ${member.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {INVITABLE.map((r) => (
                          <SelectItem key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge variant="secondary">{ROLE_LABEL[member.role]}</Badge>
                  )}
                  {canManage && member.role !== "owner" && member.user_id !== userId ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${member.name}`}
                      onClick={() => {
                        if (window.confirm(`Remove ${member.name} from ${restaurant.name}? They lose access straight away.`)) remove.mutate(member.id);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          {data.invites.length > 0 ? (
            <>
              <h3 className="border-y bg-secondary/50 px-5 py-2 text-sm font-semibold">Invited, not joined yet</h3>
              <ul className="divide-y">
                {data.invites.map((item) => (
                  <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
                    <p className="min-w-0 truncate text-sm">{item.email}</p>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{ROLE_LABEL[item.role]}</Badge>
                      <Button variant="ghost" size="icon" aria-label={`Cancel invitation for ${item.email}`} onClick={() => cancelInvite.mutate(item.id)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </section>

        {canManage ? (
          <form onSubmit={submit} className="h-fit space-y-4 rounded-xl border bg-card p-5">
            <h2 className="text-lg font-bold">Invite someone</h2>
            <p className="text-sm text-muted-foreground">
              Tell them to create a SmartQR account with this exact email. They&apos;re added to your team the first time they sign in.
            </p>
            <div className="space-y-2">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="invite-role">Role</Label>
              <Select value={inviteRole} onValueChange={(value) => setInviteRole(value as StaffRole)}>
                <SelectTrigger id="invite-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {INVITABLE.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full" disabled={invite.isPending}>
              {invite.isPending ? "Saving…" : "Invite"}
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
