"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    setError("");

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setUpdated(true);
    } catch {
      setError("We couldn’t update your password. Please try again.");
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
  <section
    className="auth-card"
    aria-labelledby="reset-password-title"
    style={{
      flexShrink: 0,
      margin: "auto 0",
    }}
  >
        <div className="auth-logo" aria-hidden="true">BAB</div>
        <h1 id="reset-password-title">
          {updated ? "Password updated" : "Create a new password"}
        </h1>
        <p>
          {updated
            ? "Your password has been changed successfully."
            : "Choose a new password for your account."}
        </p>

        {updated ? (
          <button type="button" onClick={() => router.replace("/login")}>
  Continue to login
</button>
        ) : (
          <form onSubmit={handleSubmit}>
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={8}
              required
            />

            <label htmlFor="confirm-new-password">Confirm new password</label>
            <input
              id="confirm-new-password"
              type="password"
              placeholder="Re-enter your new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              minLength={8}
              required
            />

            {error && <div className="auth-error" role="alert">{error}</div>}

            <button type="submit" disabled={loading}>
              {loading ? <BlueCircleLoader size={14} label="Updating password" /> : "Update password"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
