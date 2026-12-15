
"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";

import Sidebar from "@/components/sidebar/Sidebar";
import { createClient } from "@/lib/supabase/client";
import BlueCircleLoader from "@/components/common/BlueCircleLoader";

interface CsvUploadLayoutProps {
  children: ReactNode;
}

export default function CsvUploadLayout({
  children,
}: CsvUploadLayoutProps) {
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [credits, setCredits] = useState<{
    emailCredits: number;
    phoneCredits: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadCredits() {
      try {
        let workspaceId = localStorage.getItem("bab_workspace_id");

if (!workspaceId) {
  workspaceId = crypto.randomUUID();
  localStorage.setItem("bab_workspace_id", workspaceId);
}

        const supabase = createClient();
        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError || !data.session?.access_token) {
          throw new Error("Your session has expired. Please sign in again.");
        }

        const backendUrl = (
          process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001"
        ).replace(/\/+$/, "");

        const response = await fetch(
          `${backendUrl}/api/enrichment/credits`,
          {
            headers: {
              "X-Workspace-Id": workspaceId,
              Authorization: `Bearer ${data.session.access_token}`,
            },
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok || result.success !== true || !result.data) {
          throw new Error(result.message || "Unable to load credits.");
        }

        if (!cancelled) {
          setCredits({
            emailCredits: result.data.emailCredits,
            phoneCredits: result.data.phoneCredits,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load credits."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadCredits();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="csv-dashboard">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(false)}
        onCollapse={() => setSidebarCollapsed(true)}
        activeSection="csv"
        onSectionChange={(section) =>
          router.push(section === "lists" ? "/?section=lists" : "/")
        }
      />

      <main className="csv-dashboard-main">
        <header className="csv-credits-header">
          <strong>Available Credits</strong>

          <div className="csv-credit-items">
            <div>
              <span>Email Credits</span>
              <strong>
                {loading ? <BlueCircleLoader size={12} label="Loading email credits" /> : credits?.emailCredits ?? "--"}
              </strong>
            </div>

            <div className="csv-credit-divider" />

            <div>
              <span>Phone Credits</span>
              <strong>
                {loading ? <BlueCircleLoader size={12} label="Loading phone credits" /> : credits?.phoneCredits ?? "--"}
              </strong>
            </div>
          </div>

          {error && <small className="csv-credit-error">{error}</small>}
        </header>

        <section className="csv-dashboard-content">
          {children}
        </section>
      </main>

      <style jsx>{`
        .csv-dashboard {
          display: flex;
          padding-left: 60px;
          width: 100%;
          height: 100vh;
          min-height: 0;
          overflow: hidden;
          background: #fff;
        }

        .csv-dashboard-main {
          display: flex;
          flex: 1;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
        }

        .csv-credits-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 14px 22px;
          background: #fff;
          border-bottom: 1px solid #e5e7eb;
          flex-shrink: 0;
        }

        .csv-credits-header > strong {
          font-size: 17px;
          color: #1f2937;
        }

        .csv-credit-items {
          display: flex;
          align-items: center;
          gap: 24px;
        }

        .csv-credit-items > div:not(.csv-credit-divider) {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .csv-credit-items span {
          font-size: 16px;
          color: #64748b;
        }

        .csv-credit-items strong {
          font-size: 18px;
          color: #111827;
        }

        .csv-credit-divider {
          height: 24px;
          width: 1px;
          background: #e5e7eb;
        }

        .csv-credit-error {
          color: #dc2626;
          font-size: 15px;
        }

        .csv-dashboard-content {
          flex: 1;
          min-height: 0;
          min-width: 0;
          overflow: auto;
        }

        @media (max-width: 640px) {
          .csv-credits-header {
            align-items: flex-start;
            flex-direction: column;
            gap: 12px;
          }

          .csv-credit-items {
            width: 100%;
            justify-content: space-between;
            gap: 12px;
          }
        }
      `}</style>

      <style jsx global>{`
        .csv-dashboard-content > .csv-upload-page {
          min-height: 100%;
          height: auto;
          width: 100%;
          box-sizing: border-box;
        }
      `}</style>
    </div>
  );
}
