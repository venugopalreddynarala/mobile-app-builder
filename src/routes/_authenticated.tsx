import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

// Everything under this layout needs a signed-in staff account. The session lives in the
// browser, so the gate runs there; the database checks every read and write again.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/auth" });
    return { userId: data.session.user.id, email: data.session.user.email ?? "" };
  },
  component: () => <Outlet />,
});
