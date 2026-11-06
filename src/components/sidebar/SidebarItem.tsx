
import { ReactNode } from "react";

interface SidebarItemProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  collapsed: boolean;
  badge?: string;
  onClick?: () => void;
}

export default function SidebarItem({
  icon,
  label,
  active = false,
  collapsed,
  badge,
  onClick,
}: SidebarItemProps) {
  return (
    <button
      type="button"
      className={`sidebar-item ${active ? "active" : ""}`}
      title={collapsed ? label : undefined}
      onClick={onClick}
    >
      <span className="sidebar-icon">{icon}</span>

      {!collapsed && (
        <span className="sidebar-label">
          {label}
          {badge && <span className="sidebar-badge">{badge}</span>}
        </span>
      )}
    </button>
  );
}
