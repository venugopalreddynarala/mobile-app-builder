import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import {
  ChefHat,
  LayoutDashboard,
  LogOut,
  Moon,
  QrCode,
  ReceiptIndianRupee,
  Settings,
  Sun,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { useEffect, useState } from "react";

import { RouteError, RouteNotFound, RoutePending } from "@/components/app/route-states";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRestaurantLive } from "@/hooks/use-restaurant";
import { supabase } from "@/integrations/supabase/client";
import { ROLE_LABEL, type StaffRole } from "@/lib/rules";
import { membershipsQuery } from "@/lib/staff-data";
import { cn } from "@/lib/utils";

const RESTAURANT_KEY = "smartqr.restaurant";
const THEME_KEY = "smartqr.theme";

export const Route = createFileRoute("/_authenticated/app")({
  head: () => ({ meta: [{ title: "Dashboard – SmartQR" }, { name: "robots", content: "noindex" }] }),
  beforeLoad: async ({ context }) => {
    const options = membershipsQuery(context.userId);
    if (context.queryClient.getQueryData(options.queryKey) === undefined) {
      // First load: pick up any invitations sent to this person's email.
      await supabase.rpc("accept_invites");
    }
    const memberships = await context.queryClient.ensureQueryData(options);
    if (memberships.length === 0) throw redirect({ to: "/onboarding" });
    const saved = window.localStorage.getItem(RESTAURANT_KEY);
    const membership = memberships.find((m) => m.restaurant.id === saved) ?? memberships[0];
    if (!membership) throw redirect({ to: "/onboarding" });
    return { memberships, membership };
  },
  component: AppLayout,
  pendingComponent: RoutePending,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
});

const NAV: { to: string; label: string; icon: typeof LayoutDashboard; roles: StaffRole[] }[] = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, roles: ["owner", "manager"] },
  { to: "/app/orders", label: "Live orders", icon: ChefHat, roles: ["owner", "manager", "kitchen", "waiter"] },
  { to: "/app/tables", label: "Tables & QR", icon: QrCode, roles: ["owner", "manager", "waiter", "cashier"] },
  { to: "/app/billing", label: "Billing", icon: ReceiptIndianRupee, roles: ["owner", "manager", "cashier"] },
  { to: "/app/menu", label: "Menu", icon: UtensilsCrossed, roles: ["owner", "manager", "kitchen"] },
  { to: "/app/staff", label: "Staff", icon: Users, roles: ["owner", "manager"] },
  { to: "/app/settings", label: "Settings", icon: Settings, roles: ["owner", "manager"] },
];

export function navForRole(role: StaffRole) {
  return NAV.filter((item) => item.roles.includes(role));
}

function AppLayout() {
  const { memberships, membership } = Route.useRouteContext();
  const router = useRouter();
  const navigate = useNavigate();
  const [dark, setDark] = useState(false);
  useRestaurantLive(membership.restaurant.id);

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_KEY) === "dark";
    setDark(saved);
    document.documentElement.classList.toggle("dark", saved);
    return () => document.documentElement.classList.remove("dark");
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") void navigate({ to: "/auth" });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
  }

  const items = navForRole(membership.role);

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="hidden flex-col bg-sidebar text-sidebar-foreground lg:flex">
        <div className="p-5">
          <Brand className="text-sidebar-foreground" />
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/app" }}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              activeProps={{ className: "bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary hover:text-sidebar-primary-foreground" }}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-sidebar-border p-4 text-sm">
          <p className="truncate font-semibold">{membership.restaurant.name}</p>
          <p className="text-sidebar-foreground/60">{ROLE_LABEL[membership.role]}</p>
        </div>
      </aside>
      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b bg-background/90 px-4 py-3 backdrop-blur">
          <Brand className="lg:hidden" />
          <div className="ml-auto flex items-center gap-2">
            {memberships.length > 1 ? (
              <Select
                value={membership.restaurant.id}
                onValueChange={(id) => {
                  window.localStorage.setItem(RESTAURANT_KEY, id);
                  void router.invalidate();
                }}
              >
                <SelectTrigger className="w-44" aria-label="Restaurant">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {memberships.map((m) => (
                    <SelectItem key={m.restaurant.id} value={m.restaurant.id}>
                      {m.restaurant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={dark ? "Use light mode" : "Use dark mode"}>
              {dark ? <Sun /> : <Moon />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => void supabase.auth.signOut()}>
              <LogOut /> Sign out
            </Button>
          </div>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b px-3 py-2 lg:hidden" aria-label="Main">
          {items.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/app" }}
              className={cn("shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground")}
              activeProps={{ className: "bg-primary text-primary-foreground" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
