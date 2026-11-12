
import type { ReactNode } from "react";

interface SidebarItemProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  collapsed: boolean;
  onClick?: () => void;
}

export default function SidebarItem({
  icon,
  label,
  active = false,
  collapsed,
  onClick,
}: SidebarItemProps) {
  return (
    <button
      type="button"
      className={`sidebar-item ${active ? "active" : ""}`}
      title={collapsed ? label : undefined}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
    >
      <span className="sidebar-icon">{icon}</span>

      {!collapsed && (
        <span className="sidebar-label">{label}</span>
      )}
    </button>
  );
}
