"use client";

import { useRouter } from "next/navigation";

import {
  Search,
  List,
  Phone,
  CloudUpload,
  MoreHorizontal,
  Settings,
  Sparkles,
  Bell,
  CircleHelp,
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
    <aside className={`sidebar ${collapsed ? "sidebar-collapsed" : ""}`}>
      <div className="sidebar-brand">
        {!collapsed ? (
          <div className="brand-logo">
            ContactOut<span>👀</span>
          </div>
        ) : (
          <span className="brand-mini">C</span>
        )}
      </div>

      <nav className="sidebar-navigation">
        <SidebarItem
          icon={<Search />}
          label="Search"
          active={activeSection === "search"}
          collapsed={collapsed}
          onClick={() => onSectionChange("search")}
        />

        <SidebarItem
          icon={<List />}
          label="Lists"
          active={activeSection === "lists"}
          collapsed={collapsed}
          onClick={() => onSectionChange("lists")}
        />

        <SidebarItem
          icon={<Phone />}
          label="Dialer"
          badge="Beta"
          collapsed={collapsed}
        />

        <SidebarItem
          icon={<CloudUpload />}
          label="API"
          collapsed={collapsed}
        />

        <SidebarItem
          icon={<MoreHorizontal />}
          label="More Tools"
          collapsed={collapsed}
        />
      </nav>

      <div className="sidebar-bottom">
        <SidebarItem
          icon={<Settings />}
          label="Settings"
          collapsed={collapsed}
          onClick={() => router.push("/account")}
        />

        <div className="sidebar-divider" />

        <SidebarItem
          icon={<Sparkles />}
          label="Upgrade"
          collapsed={collapsed}
        />

        <SidebarItem
          icon={<Bell />}
          label="Product Updates"
          collapsed={collapsed}
        />

        <SidebarItem
          icon={<CircleHelp />}
          label="Help & Support"
          collapsed={collapsed}
        />

        <LogoutButton />
      </div>

      <button
        className="collapse-toggle sidebar-toggle"
        onClick={onToggle}
        aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
      >
        {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
      </button>
    </aside>
  );
}