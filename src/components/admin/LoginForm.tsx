"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { clientAuth, googleProvider } from "@/lib/firebase/client";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function exchange(body: object) {
    const res = await fetch("/api/admin/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const code = typeof data.error === "string" ? data.error : "unauthorized";
      throw new Error(data.detail ? `${code}|${data.detail}` : code);
    }
    router.push("/admin");
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await exchange({ email, password });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      setError(
        msg.toLowerCase().includes("too many") ? msg : "Invalid email or password",
      );
      setLoading(false);
    }
  }

  async function onGoogle() {
    setLoading(true);
    setError("");
    try {
      // Loaded on demand so the ~100KB firebase/auth chunk only ships when
      // someone actually clicks the Google button.
      const { signInWithPopup } = await import("firebase/auth");
      const result = await signInWithPopup(clientAuth(), googleProvider);
      const idToken = await result.user.getIdToken();
      await exchange({ idToken });
    } catch (e) {
      const code_ = (e as { code?: string })?.code;
      if (code_ === "auth/popup-closed-by-user" || code_ === "auth/cancelled-popup-request") {
        setLoading(false);
        return;
      }
      const messages: Record<string, string> = {
        unconfigured:
          "Google sign-in isn't configured on the server — check FIREBASE_SERVICE_ACCOUNT in the env settings.",
        invalid_token: "Google sign-in failed — please try again.",
        not_admin: "That Google account isn't an admin — ask to be added.",
        backend_error:
          "The server couldn't reach Firebase — check the function logs.",
      };
      const [code, detail] = e instanceof Error ? e.message.split("|") : ["", ""];
      setError(
        (messages[code] ?? "That Google account isn't an admin — ask to be added.") +
          (detail ? ` (${detail})` : ""),
      );
      setLoading(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-gunmetal/15 bg-white px-3 py-2.5 text-sm text-gunmetal outline-none transition-colors focus:border-blue-green";

  return (
    <div className="space-y-4">
      {googleEnabled && (
        <>
          <button
            type="button"
            onClick={onGoogle}
            disabled={loading}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-gunmetal/15 bg-white py-2.5 text-sm font-medium text-gunmetal transition-colors hover:bg-gunmetal/5 disabled:opacity-60"
          >
            <svg width="16" height="16" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l-.02.15 3.5 2.7.24.02c2.2-2 3.6-5 3.6-8.7z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.8-2.9c-1 .7-2.4 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5l-.14.01-3.6 2.8-.05.13C3.4 21.3 7.3 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.2-1.7.4-2.4l-.01-.16-3.7-2.8-.12.06C.5 8.6 0 10.2 0 12s.5 3.4 1.3 4.8l3.9-2.4z"
              />
              <path
                fill="#EA4335"
                d="M12 4.7c2.2 0 3.8 1 4.6 1.8l3.4-3.3C17.9 1.2 15.2 0 12 0 7.3 0 3.4 2.7 1.3 6.7l3.9 3c1-2.9 3.7-5 6.8-5z"
              />
            </svg>
            Sign in with Google
          </button>
          <div className="flex items-center gap-3 text-xs text-gunmetal/40">
            <span className="h-px flex-1 bg-gunmetal/10" />
            or
            <span className="h-px flex-1 bg-gunmetal/10" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gunmetal/60">
            Email
          </label>
          <input
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            placeholder="admin@casabombora.com"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-gunmetal/60">
            Password
          </label>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-gunmetal py-2.5 text-sm font-medium text-alabaster transition-colors hover:bg-gunmetal/90 disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
