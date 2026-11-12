"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email,
        {
          redirectTo: `${window.location.origin}/auth/confirm?next=/reset-password`,
        }
      );

      if (resetError) {
        setError(resetError.message);
        return;
      }

      setMessage(
        "If an account exists for that email, you’ll receive a password reset link shortly."
      );
    } catch {
      setError("We couldn’t send the reset link. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-container">
      <section className="auth-card" aria-labelledby="forgot-password-title">
        <div className="auth-logo" aria-hidden="true">BAB</div>
        <h1 id="forgot-password-title">Forgot your password?</h1>
        <p>Enter your account email and we’ll send you a link to reset your password.</p>

        <form onSubmit={handleSubmit}>
          <label htmlFor="recovery-email">Email address</label>
          <input
            id="recovery-email"
            type="email"
            placeholder="Enter your email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          {error && <div className="auth-error" role="alert">{error}</div>}
          {message && <div className="auth-success" role="status">{message}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Sending link..." : "Send reset link"}
          </button>
        </form>

        <div className="auth-footer">
          Remembered your password? <Link href="/login">Back to sign in</Link>
        </div>
      </section>
    </main>
  );
}
