// File: src/hooks/useAuthUser.ts

"use client";

import { useEffect, useState } from "react";
import type { AppUser } from "@/lib/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAppUser(value: unknown): value is AppUser {
  return isRecord(value) && typeof value.id === "number";
}

export function useAuthUser() {
  const [user, setUser] = useState<AppUser | null | undefined>(undefined);

  async function fetchUser() {
    try {
      const res = await fetch("/api/auth/me", {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) {
        setUser(null);
        return;
      }
      const data: unknown = await res.json();
      if (isRecord(data) && "user" in data) {
        setUser(isAppUser(data.user) ? data.user : null);
        return;
      }
      setUser(isAppUser(data) ? data : null);
    } catch {
      setUser(null);
    }
  }

  useEffect(() => {
    fetchUser();

    function onAuth() {
      fetchUser();
    }

    window.addEventListener("auth", onAuth);
    window.addEventListener("storage", (e) => {
      if (e.key === "auth") fetchUser();
    });

    return () => {
      window.removeEventListener("auth", onAuth);
    };
  }, []);

  return { user, loading: user === undefined };
}
