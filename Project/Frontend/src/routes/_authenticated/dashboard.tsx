import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardRedirect,
});

function DashboardRedirect() {
  const navigate = useNavigate();
  const [msg, setMsg] = useState("Loading...");

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) {
        navigate({ to: "/auth" });
        return;
      }
      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", data.user.id);
      const list = (roles ?? []).map((r) => r.role);
      if (list.includes("faculty")) navigate({ to: "/faculty" });
      else if (list.includes("admin")) navigate({ to: "/faculty" });
      else navigate({ to: "/student" });
      setMsg("Redirecting...");
    })();
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center text-muted-foreground">
      {msg}
    </div>
  );
}