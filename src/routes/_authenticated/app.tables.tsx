import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { BellRing, Download, Plus, QrCode, RefreshCw, Trash2 } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useRestaurant } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { dataUrlToBlob, downloadBlob, menuUrl } from "@/lib/download";
import { friendlyError } from "@/lib/errors";
import { requestsQuery, tablesQuery, type TableWithState } from "@/lib/staff-data";

export const Route = createFileRoute("/_authenticated/app/tables")({
  loader: async ({ context }) => {
    const id = context.membership.restaurant.id;
    await Promise.all([
      context.queryClient.ensureQueryData(tablesQuery(id)),
      context.queryClient.ensureQueryData(requestsQuery(id)),
    ]);
  },
  component: TablesPage,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const REQUEST_LABEL = { waiter: "Waiter called", water: "Water requested", bill: "Bill requested" } as const;

function qrDataUrl(url: string) {
  return QRCode.toDataURL(url, { width: 720, margin: 2, errorCorrectionLevel: "M", color: { dark: "#211c33", light: "#ffffff" } });
}

function TablesPage() {
  const { restaurant, canManage } = useRestaurant();
  const queryClient = useQueryClient();
  const { data: tables } = useSuspenseQuery(tablesQuery(restaurant.id));
  const { data: requests } = useSuspenseQuery(requestsQuery(restaurant.id));
  const [adding, setAdding] = useState(false);
  const [qrTable, setQrTable] = useState<TableWithState | null>(null);
  const [deleting, setDeleting] = useState<TableWithState | null>(null);
  const [regenerating, setRegenerating] = useState<TableWithState | null>(null);
  const [form, setForm] = useState({ label: "", seats: "4" });
  const [exporting, setExporting] = useState(false);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["r", restaurant.id] });
  const onError = (error: unknown) => toast.error(friendlyError(error));

  const addTable = useMutation({
    mutationFn: async () => {
      const branch = await supabase.from("branches").select("id").eq("restaurant_id", restaurant.id).eq("is_default", true).maybeSingle();
      const { error } = await supabase.from("dining_tables").insert({
        restaurant_id: restaurant.id,
        branch_id: branch.data?.id ?? null,
        label: form.label.trim(),
        seats: Number(form.seats),
      });
      if (error) throw new Error(error.code === "23505" ? "A table with that name already exists." : error.message);
    },
    onSuccess: () => {
      toast.success("Table added with its own QR code.");
      setAdding(false);
      setForm({ label: "", seats: "4" });
    },
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  });

  const setOrdering = useMutation({
    mutationFn: async (input: { id: string; enabled: boolean }) => {
      const { error } = await supabase.from("dining_tables").update({ ordering_enabled: input.enabled }).eq("id", input.id);
      if (error) throw new Error(error.message);
    },
    onError,
    onSettled: refresh,
  });

  const removeTable = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("dining_tables").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Table removed."),
    onError,
    onSettled: () => {
      setDeleting(null);
      void refresh();
    },
  });

  const openTable = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("staff_open_table", { p_table: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Table opened. Diners can order from the QR code without a PIN."),
    onError,
    onSettled: refresh,
  });

  const closeSession = useMutation({
    mutationFn: async (sessionId: string) => {
      const { error } = await supabase.rpc("staff_close_session", { p_session: sessionId });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("Table is free again."),
    onError,
    onSettled: refresh,
  });

  const regenerate = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("staff_regenerate_qr", { p_table: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => toast.success("New QR code created. The old one no longer works; print the new one."),
    onError,
    onSettled: () => {
      setRegenerating(null);
      setQrTable(null);
      void refresh();
    },
  });

  const updateRequest = useMutation({
    mutationFn: async (input: { id: string; status: "acknowledged" | "completed" }) => {
      const { error } = await supabase.rpc("staff_update_request", { p_request: input.id, p_status: input.status });
      if (error) throw new Error(error.message);
    },
    onError,
    onSettled: refresh,
  });

  async function downloadAll() {
    setExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const withQr = tables.filter((t) => t.qr);
      for (const [index, table] of withQr.entries()) {
        if (index > 0 && index % 4 === 0) doc.addPage();
        const slot = index % 4;
        const x = 15 + (slot % 2) * 92;
        const y = 15 + Math.floor(slot / 2) * 136;
        doc.setDrawColor(200);
        doc.roundedRect(x, y, 88, 128, 4, 4);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.text(restaurant.name, x + 44, y + 12, { align: "center", maxWidth: 80 });
        doc.addImage(await qrDataUrl(menuUrl(restaurant.slug, table.qr?.token ?? "")), "PNG", x + 12, y + 20, 64, 64);
        doc.setFontSize(22);
        doc.text(`Table ${table.label}`, x + 44, y + 98, { align: "center" });
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.text("Scan with your phone camera to see the menu and order", x + 44, y + 108, { align: "center", maxWidth: 76 });
      }
      downloadBlob(doc.output("blob"), `${restaurant.slug}-table-qr-codes.pdf`);
    } catch {
      toast.error("We couldn't create the PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  function submitAdd(event: FormEvent) {
    event.preventDefault();
    addTable.mutate();
  }

  return (
    <div>
      <PageHeader
        title="Tables & QR codes"
        description="Each table has its own QR code and a PIN that changes after every visit."
        actions={
          canManage ? (
            <>
              <Button variant="outline" onClick={() => void downloadAll()} disabled={exporting || tables.length === 0}>
                <Download /> {exporting ? "Preparing…" : "All QR codes (PDF)"}
              </Button>
              <Button onClick={() => setAdding(true)}>
                <Plus /> Add table
              </Button>
            </>
          ) : undefined
        }
      />

      {requests.length > 0 ? (
        <section className="mb-6 rounded-xl border border-warning/40 bg-accent p-4" aria-label="Service requests">
          <h2 className="flex items-center gap-2 font-bold text-accent-foreground">
            <BellRing className="size-4" /> Tables waiting ({requests.length})
          </h2>
          <ul className="mt-2 divide-y divide-accent-foreground/10">
            {requests.map((request) => (
              <li key={request.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2 text-sm text-accent-foreground">
                <span className="min-w-0 truncate">
                  <span className="font-semibold">Table {request.table?.label ?? "?"}</span> · {REQUEST_LABEL[request.type]}
                  {request.status === "acknowledged" ? " · on the way" : ""}
                </span>
                <span className="flex gap-2">
                  {request.status === "pending" ? (
                    <Button size="sm" variant="outline" onClick={() => updateRequest.mutate({ id: request.id, status: "acknowledged" })}>
                      On my way
                    </Button>
                  ) : null}
                  <Button size="sm" onClick={() => updateRequest.mutate({ id: request.id, status: "completed" })}>
                    Done
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tables.length === 0 ? (
        <EmptyState
          title="No tables yet"
          description="Add your dining tables. Each one gets a QR code your guests scan to order."
          action={canManage ? <Button onClick={() => setAdding(true)}>Add your first table</Button> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((table) => (
            <article key={table.id} className="rounded-xl border bg-card p-5" aria-label={`Table ${table.label}`}>
              <header className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold">Table {table.label}</h2>
                  <p className="text-sm text-muted-foreground">{table.seats} seats</p>
                </div>
                <Badge variant={table.session ? "default" : "secondary"}>{table.session ? "Occupied" : "Free"}</Badge>
              </header>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-secondary p-3">
                  <dt className="text-xs text-muted-foreground">Table PIN</dt>
                  <dd className="font-display text-2xl font-bold tabular-nums tracking-widest">{table.pin}</dd>
                </div>
                <div className="rounded-lg bg-secondary p-3">
                  <dt className="text-xs text-muted-foreground">QR ordering</dt>
                  <dd className="mt-1 flex items-center gap-2">
                    <Switch
                      checked={table.ordering_enabled}
                      disabled={!canManage}
                      aria-label={`QR ordering for table ${table.label}`}
                      onCheckedChange={(enabled) => setOrdering.mutate({ id: table.id, enabled })}
                    />
                    {table.ordering_enabled ? "On" : "Off"}
                  </dd>
                </div>
              </dl>
              <footer className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setQrTable(table)} disabled={!table.qr}>
                  <QrCode /> QR code
                </Button>
                {table.session ? (
                  <Button variant="outline" size="sm" onClick={() => closeSession.mutate(table.session?.id ?? "")}>
                    Free table
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => openTable.mutate(table.id)}>
                    Open table
                  </Button>
                )}
                {canManage ? (
                  <Button variant="ghost" size="icon" className="ml-auto" aria-label={`Remove table ${table.label}`} onClick={() => setDeleting(table)}>
                    <Trash2 />
                  </Button>
                ) : null}
              </footer>
            </article>
          ))}
        </div>
      )}

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a table</DialogTitle>
            <DialogDescription>A QR code and PIN are created for it straight away.</DialogDescription>
          </DialogHeader>
          <form onSubmit={submitAdd} className="grid gap-4">
            <div className="space-y-2">
              <Label htmlFor="table-label">Table name or number</Label>
              <Input id="table-label" required maxLength={20} placeholder="T7" value={form.label} onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="table-seats">Seats</Label>
              <Input id="table-seats" type="number" required min={1} max={50} value={form.seats} onChange={(e) => setForm((p) => ({ ...p, seats: e.target.value }))} />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={addTable.isPending}>
                {addTable.isPending ? "Adding…" : "Add table"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <QrDialog
        table={qrTable}
        slug={restaurant.slug}
        canManage={canManage}
        onClose={() => setQrTable(null)}
        onRegenerate={() => setRegenerating(qrTable)}
      />

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove table {deleting?.label}?</AlertDialogTitle>
            <AlertDialogDescription>Its QR code stops working and its past orders and bills are deleted. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep table</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && removeTable.mutate(deleting.id)}>Remove table</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={regenerating !== null} onOpenChange={(open) => !open && setRegenerating(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Create a new QR code for table {regenerating?.label}?</AlertDialogTitle>
            <AlertDialogDescription>The printed code on the table stops working immediately. You&apos;ll need to print and place the new one.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep current code</AlertDialogCancel>
            <AlertDialogAction onClick={() => regenerating && regenerate.mutate(regenerating.id)}>Create new code</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function QrDialog(props: { table: TableWithState | null; slug: string; canManage: boolean; onClose: () => void; onRegenerate: () => void }) {
  const { table, slug } = props;
  const [image, setImage] = useState<string | null>(null);
  const token = table?.qr?.token;
  const url = token ? menuUrl(slug, token) : "";

  useEffect(() => {
    setImage(null);
    if (!url) return;
    let active = true;
    void qrDataUrl(url).then((data) => active && setImage(data));
    return () => {
      active = false;
    };
  }, [url]);

  return (
    <Dialog open={table !== null} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>QR code for table {table?.label}</DialogTitle>
          <DialogDescription>Print it and place it on the table. Guests scan it with their phone camera.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-center">
          {image ? (
            <img src={image} alt={`QR code for table ${table?.label ?? ""}`} className="size-56 rounded-lg border" />
          ) : (
            <div className="size-56 animate-pulse rounded-lg bg-muted" />
          )}
        </div>
        <a href={url} target="_blank" rel="noreferrer" className="break-all text-center text-xs text-muted-foreground underline">
          {url}
        </a>
        <DialogFooter className="gap-2 sm:justify-between">
          {props.canManage ? (
            <Button variant="outline" onClick={props.onRegenerate}>
              <RefreshCw /> New code
            </Button>
          ) : (
            <span />
          )}
          <Button disabled={!image} onClick={() => image && downloadBlob(dataUrlToBlob(image), `table-${table?.label ?? "qr"}.png`)}>
            <Download /> Download PNG
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
