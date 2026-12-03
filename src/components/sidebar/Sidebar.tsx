
"use client";

import { useRouter } from "next/navigation";

import {
  Search,
  List,
  Upload,
  Settings,
} from "lucide-react";

import LogoutButton from "@/components/auth/LogoutButton";
import SidebarItem from "./SidebarItem";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onCollapse: () => void;
  activeSection: "search" | "lists" | "csv";
  onSectionChange: (section: "search" | "lists") => void;
}

export default function Sidebar({
  collapsed,
  onToggle,
  onCollapse,
  activeSection,
  onSectionChange,
}: SidebarProps) {
  const router = useRouter();

  return (
    <aside
      className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}
      onMouseEnter={() => {
        if (collapsed) onToggle();
      }}
      onMouseLeave={onCollapse}
    >
      {/* BRAND */}
      <div className="sidebar-brand">
        {!collapsed ? (
          <div className="brand-logo">
            <span className="brand-name">BAB</span>
          </div>
        ) : (
          <span className="brand-mini">BAB</span>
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

        <SidebarItem
  icon={<Upload size={17} strokeWidth={1.9} />}
  label="CSV Upload"
  active={activeSection === "csv"}
  collapsed={collapsed}
  onClick={() => router.push("/csv-upload")}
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

    </aside>
  );
}
