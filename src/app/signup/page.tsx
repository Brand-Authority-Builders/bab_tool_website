
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

export default function SignupPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
const [emailError, setEmailError] = useState("");
const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
setEmailError("");
setMessage("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    const supabase = createClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
        },
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
      },
    });

    if (error) {
  const errorMessage = error.message.toLowerCase();

  if (
    errorMessage.includes("already registered") ||
    errorMessage.includes("already exists") ||
    errorMessage.includes("user already")
  ) {
    setEmailError("Email already exists.");
  } else {
    setError(error.message);
  }

  setLoading(false);
  return;
}

// Supabase may return an obfuscated successful response
// when email confirmation is enabled for an existing account.
if (data.user && data.user.identities?.length === 0) {
  setEmailError("Email already exists.");
  setLoading(false);
  return;
}

    if (data.session) {
      router.replace("/");
      router.refresh();
      return;
    }

    setMessage(
      "Account created! Please check your email to verify your account before signing in."
    );

    setLoading(false);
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

        <h1>Create your account</h1>
        <p>Join Brand Authority Builders and access your portal.</p>

        <form onSubmit={handleSignup}>
          <label htmlFor="signup-name">Full name</label>
          <input
            id="signup-name"
            type="text"
            placeholder="Enter your full name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <label htmlFor="signup-email">Email address</label>
          <input
  id="signup-email"
  type="email"
  placeholder="Enter your email"
  autoComplete="email"
  value={email}
  onChange={(e) => {
    setEmail(e.target.value);
    setEmailError("");
  }}
  required
/>

{emailError && (
  <div
    style={{
      color: "#dc2626",
      fontSize: "12px",
      marginTop: "-4px",
      marginBottom: "4px",
    }}
    role="alert"
  >
    {emailError}
  </div>
)}

          <label htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            type="password"
            placeholder="Create a password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <label htmlFor="signup-confirm-password">Confirm password</label>
          <input
            id="signup-confirm-password"
            type="password"
            placeholder="Confirm your password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          {error && <div className="auth-error">{error}</div>}

          {message && <div className="auth-success">{message}</div>}

          <button type="submit" disabled={loading}>
            {loading ? <BlueCircleLoader size={14} label="Creating account" /> : "Create account"}
          </button>
        </form>

        <div className="auth-footer">
          Already have an account?{" "}
          <Link href="/login">Sign in</Link>
        </div>
      </div>
    </main>
  );
}
