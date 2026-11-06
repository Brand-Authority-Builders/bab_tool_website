
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  UserRound,
  Mail,
  LockKeyhole,
  CreditCard,
  Send,
  Phone,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";

type Notice = {
  type: "success" | "error";
  message: string;
};

export default function AccountPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    async function loadAccount() {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (!error && data.user) {
          setEmail(data.user.email ?? "");
        }
      } catch (error) {
        console.error("Error loading account:", error);
      } finally {
        setLoading(false);
      }
    }

    loadAccount();
  }, []);

  async function handlePasswordChange(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setNotice(null);

    if (newPassword.length < 8) {
      setNotice({
        type: "error",
        message: "Password must contain at least 8 characters.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setNotice({
        type: "error",
        message: "The passwords do not match.",
      });
      return;
    }

    setChangingPassword(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        setNotice({
          type: "error",
          message: error.message,
        });
        return;
      }

      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);

      setNotice({
        type: "success",
        message: "Your password has been updated successfully.",
      });
    } catch {
      setNotice({
        type: "error",
        message: "Something went wrong. Please try again.",
      });
    } finally {
      setChangingPassword(false);
    }
  }

  function closePasswordForm() {
    setShowPasswordForm(false);
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  return (
    <main className="account-page" tabIndex={0}>
  <div className="account-container">


     <button
      type="button"
      className="account-back-button"
      onClick={() => router.push("/")}
    >
      <ArrowLeft size={19} />
      <span>Back to Home</span>
    </button>


        {/* Header */}
        <header className="account-header">
          <div>
            <p className="account-eyebrow">SETTINGS</p>
            <h1>Account</h1>
            <p className="account-subtitle">
              Manage your account information, security and credits.
            </p>
          </div>
        </header>

        {/* Notifications */}
        {notice && (
          <div
            className={`account-notice ${
              notice.type === "success"
                ? "account-success-notice"
                : "account-error-notice"
            }`}
            role="alert"
          >
            {notice.type === "success" ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertCircle size={18} />
            )}

            <span>{notice.message}</span>

            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {/* My Account */}
        <section className="account-section">
          <div className="account-section-heading">
            <div className="account-section-icon">
              <UserRound size={19} />
            </div>

            <div>
              <h2>My Account</h2>
              <p>Your personal account information.</p>
            </div>
          </div>

          <div className="account-details-card">

            {/* Email */}
            <div className="account-detail-row">
              <div className="account-detail-label">
                <Mail size={17} />
                <span>Email address</span>
              </div>

              <div className="account-detail-value">
                {loading ? "Loading..." : email || "Not available"}
              </div>
            </div>

            <div className="account-detail-divider" />

            {/* Password */}
            <div className="account-detail-row">
              <div className="account-detail-label">
                <LockKeyhole size={17} />
                <span>Password</span>
              </div>

              <div className="account-password-value">
                <span>••••••••••••</span>

                <button
                  type="button"
                  className="account-secondary-button"
                  onClick={() => {
                    setShowPasswordForm((current) => !current);
                    setNotice(null);

                    if (showPasswordForm) {
                      closePasswordForm();
                    }
                  }}
                >
                  {showPasswordForm ? "Cancel" : "Change password"}
                </button>
              </div>
            </div>

            {/* Change Password Form */}
            {showPasswordForm && (
              <>
                <div className="account-detail-divider" />

                <form
                  className="account-password-form"
                  onSubmit={handlePasswordChange}
                >
                  <div className="account-form-heading">
                    <h3>Set a new password</h3>
                    <p>
                      Choose a strong password with at least 8 characters.
                    </p>
                  </div>

                  <label htmlFor="new-password">
                    New password
                  </label>

                  <div className="account-password-input">
                    <input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(event) =>
                        setNewPassword(event.target.value)
                      }
                      placeholder="Enter new password"
                      minLength={8}
                      required
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((value) => !value)
                      }
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={17} />
                      ) : (
                        <Eye size={17} />
                      )}
                    </button>
                  </div>

                  <label htmlFor="confirm-password">
                    Confirm new password
                  </label>

                  <input
                    id="confirm-password"
                    className="account-input"
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    placeholder="Re-enter new password"
                    minLength={8}
                    required
                  />

                  <div className="account-form-actions">
                    <button
                      type="button"
                      className="account-cancel-button"
                      onClick={closePasswordForm}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="account-primary-button"
                      disabled={changingPassword}
                    >
                      {changingPassword
                        ? "Updating..."
                        : "Update password"}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </section>

        {/* Subscription */}
        <section className="account-section">
          <div className="account-section-heading">
            <div className="account-section-icon">
              <ShieldCheck size={19} />
            </div>

            <div>
              <h2>Subscription</h2>
              <p>Your current plan and account access.</p>
            </div>
          </div>

          <div className="account-plan-card">
            <div>
              <span className="account-card-label">
                CURRENT PLAN
              </span>

              <h3>Account type</h3>

              <p>
                Connect your subscription data to display the actual plan here.
              </p>
            </div>

            <span className="account-plan-badge">
              Not connected
            </span>
          </div>
        </section>

        {/* Credits */}
        <section className="account-section">
          <div className="account-section-heading">
            <div className="account-section-icon">
              <CreditCard size={19} />
            </div>

            <div>
              <h2>Credits</h2>
              <p>Keep track of your available credits.</p>
            </div>
          </div>

          <div className="account-credit-grid">

            {/* Email Credits */}
            <div className="account-credit-card">
              <div className="account-credit-top">
                <div className="account-credit-icon">
                  <Send size={18} />
                </div>

                <span>Email credits</span>
              </div>

              <strong>—</strong>

              <p>Available email credits</p>
            </div>

            {/* Phone Credits */}
            <div className="account-credit-card">
              <div className="account-credit-top">
                <div className="account-credit-icon">
                  <Phone size={18} />
                </div>

                <span>Phone credits</span>
              </div>

              <strong>—</strong>

              <p>Available phone credits</p>
            </div>

          </div>
        </section>

      </div>
    </main>
  );
}
