"use client";

import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "../actions";

export default function LoginPage() {
  const [signInState, signInAction, signingIn] = useActionState<
    AuthState,
    FormData
  >(signIn, null);
  const [signUpState, signUpAction, signingUp] = useActionState<
    AuthState,
    FormData
  >(signUp, null);

  const error = signInState?.error ?? signUpState?.error;
  const busy = signingIn || signingUp;

  return (
    <main className="flex flex-1 items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold tracking-tight">mymind</h1>
        <p className="mt-1 text-sm text-muted">
          Save anything. Find it again. Without organizing a thing.
        </p>

        <form className="mt-8 space-y-3">
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="Email"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />
          <input
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="Password"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
          />

          {error && <p className="text-sm text-red-500">{error}</p>}

          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              formAction={signInAction}
              disabled={busy}
              className="flex-1 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {signingIn ? "Signing in…" : "Sign in"}
            </button>
            <button
              type="submit"
              formAction={signUpAction}
              disabled={busy}
              className="flex-1 rounded-lg border border-line px-3 py-2 text-sm font-medium transition-colors hover:border-accent disabled:opacity-50"
            >
              {signingUp ? "Creating…" : "Sign up"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
