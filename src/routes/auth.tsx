import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in – SmartQR" },
      { name: "description", content: "Sign in to your SmartQR restaurant account or create one to start taking QR orders." },
      { property: "og:title", content: "Sign in – SmartQR" },
      { property: "og:description", content: "Sign in to your SmartQR restaurant account or create one." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { session, ready } = useSession();
  const [mode, setMode] = useState<"signin" | "signup" | "forgot">("signin");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (ready && session) void navigate({ to: "/app" });
  }, [ready, session, navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin, data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) setSent("We sent a confirmation link to your email. Open it to finish creating your account.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("If that email has an account, a link to set a new password is on its way.");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "That didn't work. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1fr_1.1fr]">
      <section className="hidden flex-col justify-between bg-ink p-10 text-ink-foreground lg:flex">
        <Link to="/">
          <Brand className="text-ink-foreground" />
        </Link>
        <div>
          <p className="font-display text-4xl font-bold leading-tight">
            From the table&apos;s QR code to the kitchen pass, in one tap.
          </p>
          <p className="mt-4 max-w-md text-ink-foreground/70">
            Owners, managers, waiters, kitchen staff and cashiers all sign in here. You&apos;ll see the screens for
            your role.
          </p>
        </div>
        <p className="text-sm text-ink-foreground/50">Diners never need an account.</p>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Link to="/" className="lg:hidden">
            <Brand />
          </Link>
          {sent ? (
            <div className="mt-8 rounded-xl border bg-card p-6">
              <h1 className="text-xl font-bold">Check your email</h1>
              <p className="mt-2 text-sm text-muted-foreground">{sent}</p>
              <Button
                variant="outline"
                className="mt-6 w-full"
                onClick={() => {
                  setSent(null);
                  setMode("signin");
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : mode === "forgot" ? (
            <form onSubmit={submit} className="mt-8 space-y-4">
              <h1 className="text-2xl font-bold">Reset your password</h1>
              <p className="text-sm text-muted-foreground">Enter your email and we&apos;ll send you a link.</p>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? "Sending…" : "Send reset link"}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => setMode("signin")}>
                Back to sign in
              </Button>
            </form>
          ) : (
            <Tabs value={mode} onValueChange={(value) => setMode(value === "signup" ? "signup" : "signin")} className="mt-8">
              <h1 className="text-2xl font-bold">{mode === "signin" ? "Welcome back" : "Create your account"}</h1>
              <TabsList className="mt-4 grid w-full grid-cols-2">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="signup">Create account</TabsTrigger>
              </TabsList>
              <TabsContent value={mode} forceMount>
                <form onSubmit={submit} className="mt-4 space-y-4">
                  {mode === "signup" ? (
                    <div className="space-y-2">
                      <Label htmlFor="name">Your name</Label>
                      <Input id="name" required maxLength={80} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete={mode === "signin" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}>
                    {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
                  </Button>
                  {mode === "signin" ? (
                    <Button type="button" variant="link" className="w-full text-foreground" onClick={() => setMode("forgot")}>
                      Forgot your password?
                    </Button>
                  ) : (
                    <p className="text-center text-xs text-muted-foreground">
                      Invited by your restaurant? Use the email address your invitation was sent to.
                    </p>
                  )}
                </form>
              </TabsContent>
            </Tabs>
          )}
        </div>
      </section>
    </main>
  );
}
