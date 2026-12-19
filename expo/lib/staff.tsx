import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { ApiError, getMe, type GetMeOutput } from "@/lib/api.gen";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { useSession } from "@/lib/supabase-auth";

export type Restaurant = GetMeOutput["restaurants"][number];
export type Role = "owner" | "manager" | "cashier" | "kitchen" | "waiter";
export type Section = "today" | "kitchen" | "floor" | "bills" | "stock";

export const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  manager: "Manager",
  cashier: "Cashier",
  kitchen: "Kitchen",
  waiter: "Waiter",
};

// The sections each role works in, their own job first.
const SECTIONS: Record<Role, Section[]> = {
  owner: ["today", "kitchen", "floor", "bills", "stock"],
  manager: ["today", "kitchen", "floor", "bills", "stock"],
  kitchen: ["kitchen", "stock"],
  waiter: ["floor", "kitchen"],
  cashier: ["bills", "floor"],
};
export const SECTION_LABEL: Record<Section, string> = { today: "Today", kitchen: "Orders", floor: "Floor", bills: "Bills", stock: "Stock" };

export function sectionsFor(role: string): Section[] {
  return SECTIONS[role as Role] ?? [];
}

export function can(role: string, action: "kitchen" | "serve" | "pay" | "order" | "floor" | "stock"): boolean {
  const manage = role === "owner" || role === "manager";
  if (manage) return true;
  if (action === "kitchen" || action === "stock") return role === "kitchen";
  if (action === "serve" || action === "order") return role === "waiter";
  if (action === "pay") return role === "cashier";
  return role === "waiter" || role === "cashier";
}

export function formatINR(paise: number): string {
  const rupees = paise / 100;
  const text = Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
  const [whole = "0", fraction] = text.split(".");
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `₹${rest ? `${rest},${last3}` : last3}${fraction ? `.${fraction}` : ""}`;
}

export function errorText(error: unknown, fallback: string): string {
  if (error instanceof BackendUnavailableError) return "The restaurant's data can't be reached from here right now.";
  // The backend answers a broken rule with a full sentence written for staff; anything else gets the screen's own wording.
  if (error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 401) {
    const sentence = (error.body as { error?: unknown } | null)?.error;
    if (typeof sentence === "string" && sentence.trim().endsWith(".")) return sentence;
  }
  return fallback;
}

interface StaffState {
  loading: boolean;
  signedIn: boolean;
  failed: boolean;
  name: string;
  restaurants: Restaurant[];
  restaurant: Restaurant | null;
  choose: (id: string) => void;
  reload: () => void;
}

const StaffContext = createContext<StaffState | null>(null);
const KEY = "smartqr.restaurant";

export function StaffProvider({ children }: { children: ReactNode }) {
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const [me, setMe] = useState<GetMeOutput | null>(null);
  const [failed, setFailed] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    void AsyncStorage.getItem(KEY).then(setChosen);
  }, []);

  useEffect(() => {
    let active = true;
    setMe(null);
    setFailed(false);
    if (!userId) return;
    getMe()
      .then((data) => active && setMe(data))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [userId, tick]);

  const value = useMemo<StaffState>(() => {
    const restaurants = me?.restaurants ?? [];
    return {
      loading: sessionLoading || (userId !== null && me === null && !failed),
      signedIn: userId !== null,
      failed,
      name: me?.name ?? "",
      restaurants,
      restaurant: restaurants.find((r) => r.id === chosen) ?? restaurants[0] ?? null,
      choose: (id) => {
        setChosen(id);
        void AsyncStorage.setItem(KEY, id);
      },
      reload: () => setTick((t) => t + 1),
    };
  }, [me, failed, chosen, sessionLoading, userId]);

  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}

export function useStaff(): StaffState {
  const value = useContext(StaffContext);
  if (!value) throw new Error("useStaff needs StaffProvider");
  return value;
}

// Keeps a list fresh while its screen is open: on focus, when the app returns, and every few seconds.
export function useLive<T>(load: () => Promise<T>, key: string, everyMs = 5000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  const refresh = useCallback(async () => {
    try {
      setData(await loadRef.current());
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    setData(null);
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
      const timer = setInterval(() => void refresh(), everyMs);
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void refresh();
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [refresh, everyMs, key]),
  );

  return { data, error, refresh, setData };
}
