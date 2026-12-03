
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
  e.preventDefault();

  if (loading) return;

  setLoading(true);
  setError("");

  try {
    const supabase = createClient();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      return;
    }

    router.replace("/");
    router.refresh();
  } catch (err) {
    console.error("Login error:", err);
    setError("Something went wrong. Please try again.");
  } finally {
    setLoading(false);
  }
}

  return (
    <main
  className="auth-container"
  style={{
    height: "100dvh",
    minHeight: 0,
    overflowY: "auto",
    overflowX: "hidden",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start",
    padding: "28px 20px",
    WebkitOverflowScrolling: "touch",
  }}
>
  <div
    className="auth-card"
    style={{
      flexShrink: 0,
      margin: "auto 0",
    }}
  >
        <div className="auth-logo">BAB</div>

        <h1>Welcome back</h1>
        <p>Sign in to your Brand Authority Builders account.</p>

        <form onSubmit={handleLogin}>
          <label htmlFor="login-email">Email address</label>
          <input
            id="login-email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div className="auth-label-row">
            <label htmlFor="login-password">Password</label>
            <Link href="/forgot-password">Forgot password?</Link>
          </div>
          <input
            id="login-password"
            type="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? <BlueCircleLoader size={14} label="Signing in" /> : "Sign in"}
          </button>
        </form>

        <div className="auth-footer">
          Don&apos;t have an account?{" "}
          <Link href="/signup">Create an account</Link>
        </div>
      </div>
    </main>
  );
}
