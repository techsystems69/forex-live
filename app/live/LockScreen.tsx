"use client";

import { useState } from "react";

/** Shown on a password-protected screen until the provider types its password on this TV. */
export default function LockScreen({ token, onUnlocked }: { token: string; onUnlocked: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function unlock(e: React.FormEvent) {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/tv/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (res.ok) {
        setPassword("");
        onUnlocked(); // stays busy until the rates replace this screen
        return;
      }
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Could not unlock this TV. Try again.");
    } catch {
      setError("Could not reach the server. Check the internet connection.");
    }
    setBusy(false);
  }

  return (
    <main className="fixed inset-0 grid place-items-center overflow-auto bg-board p-6 text-white">
      <form onSubmit={unlock} className="w-full max-w-xl text-center">
        <h1 className="text-4xl font-extrabold">This screen is locked</h1>
        <p className="mt-4 text-xl text-white/80">
          Your provider must enter the screen password on this TV. The screen works on one TV at a time.
        </p>
        <label htmlFor="screen-password" className="sr-only">
          Screen password
        </label>
        <input
          id="screen-password"
          type="password"
          autoFocus
          autoComplete="off"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Screen password"
          className="mt-8 h-16 w-full rounded-lg border-2 border-white/60 bg-white px-5 text-center text-2xl text-ink outline-none focus-visible:ring-4 focus-visible:ring-led"
        />
        <p role="alert" className="mt-3 min-h-7 text-lg font-bold text-led">
          {error}
        </p>
        <button
          type="submit"
          disabled={busy || !password}
          className="mt-2 h-14 w-full rounded-lg bg-led text-xl font-extrabold text-board outline-none focus-visible:ring-4 focus-visible:ring-white disabled:opacity-50"
        >
          {busy ? "Checking…" : "Unlock this TV"}
        </button>
      </form>
    </main>
  );
}
