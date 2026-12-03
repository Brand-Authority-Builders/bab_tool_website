"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";
import { LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton() {
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        console.error("Logout failed:", error.message);
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isLoggingOut}
    >
      <LogOut size={17} aria-hidden="true" />
      {isLoggingOut ? <BlueCircleLoader size={13} label="Signing out" /> : <span>Logout</span>}
    </button>
  );
}
