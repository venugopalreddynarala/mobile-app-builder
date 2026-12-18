import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, ChefHat, QrCode, ReceiptIndianRupee, ScanLine, Smartphone } from "lucide-react";

import brownie from "@/assets/menu/brownie.jpg.asset.json";
import cappuccino from "@/assets/menu/cappuccino.jpg.asset.json";
import pizza from "@/assets/menu/pizza.jpg.asset.json";
import { Brand, VegMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SmartQR – QR ordering and restaurant management" },
      { name: "description", content: "Guests scan the table QR code, order and track their food. Your kitchen, waiters and cashier work from one live system. Built for cafés and restaurants in India." },
      { property: "og:title", content: "SmartQR – QR ordering and restaurant management" },
      { property: "og:description", content: "Scan, order, track and pay at the table. One live system for guests, kitchen, waiters and cashier." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const STEPS = [
  { icon: ScanLine, title: "Guest scans the table", text: "The menu opens in their phone browser. No app, no sign-up, just the table PIN from your waiter." },
  { icon: ChefHat, title: "Kitchen sees it instantly", text: "Orders land on the kitchen screen with items, options and notes. Staff accept, prepare and mark ready." },
  { icon: BellRing, title: "Waiters stay in the loop", text: "Calls for a waiter, water or the bill show up on the waiter's phone, along with orders ready to serve." },
  { icon: ReceiptIndianRupee, title: "One bill per visit", text: "Every order joins the table's bill with tax worked out. The cashier records cash or card and the guest gets a receipt." },
];

const SAMPLE = [
  { name: "Cappuccino", price: "₹180", image: cappuccino.url },
  { name: "Margherita Pizza", price: "₹299", image: pizza.url },
  { name: "Chocolate Brownie", price: "₹160", image: brownie.url },
];

function Landing() {
  const { session } = useSession();
  return (
    <div className="bg-background">
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
          <Brand className="text-ink-foreground" />
          <Button asChild variant="secondary" size="sm">
            {session ? <Link to="/app">Open dashboard</Link> : <Link to="/auth">Sign in</Link>}
          </Button>
        </div>
      </header>

      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-32 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-ink-foreground/10 px-3 py-1 text-sm">
              <QrCode className="size-4 text-primary" /> For cafés, restaurants, food courts and canteens
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.05] sm:text-6xl">
              From the table&apos;s QR code to the kitchen pass, <span className="text-primary">in one tap.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-foreground/75">
              SmartQR runs the whole visit: menu, order, kitchen, service, bill and payment. Guests use their browser. Your team uses one app that shows each person the screens for their role.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-6 text-base">
                <Link to="/auth">Set up your restaurant</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-ink-foreground/30 bg-transparent px-6 text-base text-ink-foreground hover:bg-ink-foreground/10 hover:text-ink-foreground">
                <a href="#how">See how it works</a>
              </Button>
            </div>
          </div>

          <div className="mx-auto w-full max-w-xs rounded-[2.25rem] border-8 border-ink-foreground/15 bg-background p-4 text-foreground shadow-lift" aria-label="Preview of the guest menu">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-lg font-bold">Chai &amp; Crumb Café</p>
                <p className="text-sm text-muted-foreground">Table T3</p>
              </div>
              <Smartphone className="size-5 text-muted-foreground" />
            </div>
            <ul className="mt-3 divide-y">
              {SAMPLE.map((item, index) => (
                <li key={item.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <div>
                    <VegMark veg />
                    <p className="mt-1 font-semibold">{item.name}</p>
                    <p className="text-sm tabular-nums">{item.price}</p>
                  </div>
                  <img src={item.image} alt={item.name} width={72} height={72} fetchPriority={index === 0 ? "high" : "auto"} className="size-[72px] rounded-xl object-cover" />
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-center justify-between rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground">
              <span>2 items</span>
              <span>View cart · ₹479</span>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">Four steps, no paper tickets</h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="rounded-2xl border bg-card p-6">
              <span className="flex size-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <step.icon className="size-5" />
              </span>
              <h3 className="mt-4 text-lg font-bold">
                {index + 1}. {step.title}
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y bg-secondary/50">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 lg:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Safe by design</h2>
            <p className="mt-4 text-muted-foreground">Things that go wrong in a busy service are blocked before they reach the kitchen.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              ["Table PIN", "Only people at the table can order. The PIN changes after every visit."],
              ["Prices from your menu", "Totals and tax are worked out on our side, never taken from the guest's phone."],
              ["No double orders", "A flaky connection can't send the same order twice."],
              ["Out of stock means off", "Switch an item off and guests can't order it until it's back."],
            ].map(([title, text]) => (
              <li key={title} className="rounded-2xl border bg-card p-5">
                <h3 className="font-sans text-base font-bold tracking-normal">{title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 text-center">
        <h2 className="text-3xl font-bold sm:text-4xl">Ready for tonight&apos;s service?</h2>
        <p className="mx-auto mt-3 max-w-lg text-muted-foreground">Create your restaurant, add your menu and tables, print the QR codes.</p>
        <Button asChild size="lg" className="mt-8 h-12 px-8 text-base">
          <Link to="/auth">Set up your restaurant</Link>
        </Button>
      </section>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted-foreground">
          <Brand className="text-foreground" />
          <p>QR ordering and restaurant management.</p>
        </div>
      </footer>
    </div>
  );
}
