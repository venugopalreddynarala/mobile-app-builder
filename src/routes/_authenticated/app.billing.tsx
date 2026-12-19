import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Banknote, CreditCard, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, PageHeader, RouteError, RouteNotFound, RoutePending } from "@/components/app/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRestaurant } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatINR, onlineChannelLabel, paidHow } from "@/lib/rules";
import { billsQuery, type BillWithDetails } from "@/lib/staff-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/billing")({
  loader: ({ context }) => context.queryClient.ensureQueryData(billsQuery(context.membership.restaurant.id)),
  component: BillingPage,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

export function BillBreakdown({ bill }: { bill: Pick<BillWithDetails, "items" | "subtotal_paise" | "tax_rate" | "tax_paise" | "total_paise"> }) {
  return (
    <>
      <ul className="divide-y text-sm">
        {bill.items.map((item) => (
          <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2">
            <span className="min-w-0">
              {item.quantity} × {item.name}
            </span>
            <span className="tabular-nums">{formatINR(item.line_total_paise)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular-nums">{formatINR(bill.subtotal_paise)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Tax ({Number(bill.tax_rate)}%)</dt>
          <dd className="tabular-nums">{formatINR(bill.tax_paise)}</dd>
        </div>
        <div className="flex justify-between pt-1 text-lg font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatINR(bill.total_paise)}</dd>
        </div>
      </dl>
    </>
  );
}

function BillingPage() {
  const { restaurant, role } = useRestaurant();
  const queryClient = useQueryClient();
  const { data: bills } = useSuspenseQuery(billsQuery(restaurant.id));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"cash" | "card" | null>(null);
  const canTakePayment = role === "owner" || role === "manager" || role === "cashier";

  const open = bills.filter((b) => b.status === "open" && b.total_paise > 0);
  const paid = bills.filter((b) => b.status === "paid");
  const selected = bills.find((b) => b.id === selectedId) ?? open[0] ?? paid[0] ?? null;

  const pay = useMutation({
    mutationFn: async (input: { billId: string; method: "cash" | "card" }) => {
      const { error } = await supabase.rpc("staff_record_payment", { p_bill: input.billId, p_method: input.method });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Payment recorded. The table is free and the receipt is ready on the diner's phone."),
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: () => {
      setConfirm(null);
      void queryClient.invalidateQueries({ queryKey: ["r", restaurant.id] });
    },
  });

  const [code, setCode] = useState("");
  const verify = useMutation({
    mutationFn: async (input: { billId: string; code: string }) => {
      const { error } = await supabase.rpc("staff_verify_online_payment", { p_bill: input.billId, p_code: input.code });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      setCode("");
      toast.success("Online payment verified. The table is free and the receipt is ready on the diner's phone.");
    },
    onError: (error) => toast.error(friendlyError(error)),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["r", restaurant.id] }),
  });

  const row = (bill: BillWithDetails) => (
    <li key={bill.id}>
      <button
        type="button"
        onClick={() => setSelectedId(bill.id)}
        className={cn(
          "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent",
          selected?.id === bill.id && "bg-accent",
        )}
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">Table {bill.table?.label ?? "?"}</span>
          <span className="text-xs text-muted-foreground">
            Bill #{bill.bill_number}
            {bill.status === "open" && bill.online_paid_at ? " · Paid online, needs code" : ""}
          </span>
        </span>
        <span className="text-right font-display font-bold tabular-nums">{formatINR(bill.total_paise)}</span>
      </button>
    </li>
  );

  return (
    <div>
      <PageHeader title="Billing" description="One bill per table visit. Every order placed during the visit is added to it." />
      {bills.length === 0 ? (
        <EmptyState title="No bills yet" description="A bill appears here as soon as a table places its first order." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className="space-y-6">
            <section className="overflow-hidden rounded-xl border bg-card" aria-label="Unpaid bills">
              <h2 className="border-b px-4 py-3 text-sm font-bold uppercase tracking-wide">Unpaid ({open.length})</h2>
              {open.length === 0 ? <p className="px-4 py-6 text-sm text-muted-foreground">Every bill is settled.</p> : <ul className="divide-y">{open.map(row)}</ul>}
            </section>
            {paid.length > 0 ? (
              <section className="overflow-hidden rounded-xl border bg-card" aria-label="Paid bills">
                <h2 className="border-b px-4 py-3 text-sm font-bold uppercase tracking-wide">Paid in the last 24 hours ({paid.length})</h2>
                <ul className="divide-y">{paid.map(row)}</ul>
              </section>
            ) : null}
          </div>

          {selected ? (
            <section className="h-fit rounded-xl border bg-card p-6" aria-label="Bill details">
              <header className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold">Table {selected.table?.label ?? "?"}</h2>
                  <p className="text-sm text-muted-foreground">
                    Bill #{selected.bill_number}
                    {restaurant.gstin ? ` · GSTIN ${restaurant.gstin}` : ""}
                  </p>
                </div>
                <Badge variant={selected.status === "paid" ? "secondary" : "default"}>{selected.status === "paid" ? "Paid" : "Unpaid"}</Badge>
              </header>
              <BillBreakdown bill={selected} />
              {selected.status === "paid" ? (
                <p className="mt-4 rounded-lg bg-secondary px-4 py-3 text-sm">
                  Paid {paidHow(selected.payments[0]?.method, selected.online_channel)}
                  {selected.paid_at ? ` on ${new Date(selected.paid_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}.
                </p>
              ) : selected.online_paid_at ? (
                <div className="mt-6 rounded-lg border border-success/40 bg-success/10 p-4">
                  <p className="flex items-center gap-2 font-semibold">
                    <ShieldCheck className="size-5 text-success" /> Diner paid online by {onlineChannelLabel(selected.online_channel)}
                  </p>
                  {canTakePayment ? (
                    <form
                      className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,12rem)_auto] sm:items-end"
                      onSubmit={(event) => {
                        event.preventDefault();
                        verify.mutate({ billId: selected.id, code });
                      }}
                    >
                      <div className="space-y-1.5">
                        <Label htmlFor="online-code">Diner&apos;s 4-digit code</Label>
                        <Input
                          id="online-code"
                          inputMode="numeric"
                          autoComplete="off"
                          maxLength={4}
                          value={code}
                          onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                          className="h-12 text-center text-xl font-bold tracking-[0.3em] tabular-nums"
                        />
                      </div>
                      <Button type="submit" size="lg" disabled={code.length !== 4 || verify.isPending}>
                        Verify and close bill
                      </Button>
                    </form>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Only a cashier, manager or owner can verify the diner&apos;s code.</p>
                  )}
                </div>
              ) : canTakePayment ? (
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  <Button size="lg" onClick={() => setConfirm("cash")}>
                    <Banknote /> Paid in cash
                  </Button>
                  <Button size="lg" variant="outline" onClick={() => setConfirm("card")}>
                    <CreditCard /> Paid by card
                  </Button>
                </div>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">Only a cashier, manager or owner can record a payment.</p>
              )}
            </section>
          ) : null}
        </div>
      )}

      <AlertDialog open={confirm !== null} onOpenChange={(isOpen) => !isOpen && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Record {selected ? formatINR(selected.total_paise) : ""} paid {confirm === "card" ? "by card" : "in cash"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This closes the bill for table {selected?.table?.label ?? ""} and frees the table. It can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Not yet</AlertDialogCancel>
            <AlertDialogAction disabled={pay.isPending} onClick={() => selected && confirm && pay.mutate({ billId: selected.id, method: confirm })}>
              Record payment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
