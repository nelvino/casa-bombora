"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        await fetch("/api/admin/auth", { method: "DELETE" });
        router.push("/admin/login");
        router.refresh();
      }}
      className="rounded-lg border border-gunmetal/15 px-3 py-1.5 text-xs font-medium text-gunmetal transition-colors hover:border-gunmetal/40"
    >
      Log out
    </button>
  );
}
