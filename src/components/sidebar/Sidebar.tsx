
"use client";

import { useRouter } from "next/navigation";

import {
  Search,
  List,
  Settings,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import LogoutButton from "@/components/auth/LogoutButton";
import SidebarItem from "./SidebarItem";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  activeSection: "search" | "lists";
  onSectionChange: (section: "search" | "lists") => void;
}

export default function Sidebar({
  collapsed,
  onToggle,
  activeSection,
  onSectionChange,
}: SidebarProps) {
  const router = useRouter();

  return (
    <aside
      className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}
    >
      {/* BRAND */}
      <div className="sidebar-brand">
        {!collapsed ? (
          <div className="brand-logo">
            <span className="brand-name">ContactOut</span>
            <span className="brand-emoji">👀</span>
          </div>
        ) : (
          <span className="brand-mini">C</span>
        )}
      </div>

      {/* NAVIGATION */}
      <nav id="primary-navigation" className="sidebar-navigation" aria-label="Primary navigation">
        <div className="sidebar-section-label">
          {!collapsed && "WORKSPACE"}
        </div>

        <SidebarItem
          icon={<Search size={17} strokeWidth={1.9} />}
          label="Search"
          active={activeSection === "search"}
          collapsed={collapsed}
          onClick={() => onSectionChange("search")}
        />

        <SidebarItem
          icon={<List size={17} strokeWidth={1.9} />}
          label="Lists"
          active={activeSection === "lists"}
          collapsed={collapsed}
          onClick={() => onSectionChange("lists")}
        />

        <div className="sidebar-section-label sidebar-settings-label">
          {!collapsed && "PREFERENCES"}
        </div>

        <SidebarItem
          icon={<Settings size={17} strokeWidth={1.9} />}
          label="Settings"
          collapsed={collapsed}
          onClick={() => router.push("/account")}
        />
      </nav>

      {/* BOTTOM */}
      <div className="sidebar-bottom">
        <div className="sidebar-bottom-divider" />
        <LogoutButton />
      </div>

      {/* COLLAPSE BUTTON */}
      <button
        type="button"
        className="collapse-toggle sidebar-toggle"
        onClick={onToggle}
        aria-controls="primary-navigation"
        aria-expanded={!collapsed}
        aria-label={
          collapsed ? "Expand navigation" : "Collapse navigation"
        }
      >
        {collapsed ? (
          <ChevronRight size={14} />
        ) : (
          <ChevronLeft size={14} />
        )}
      </button>
    </aside>
  );
}
