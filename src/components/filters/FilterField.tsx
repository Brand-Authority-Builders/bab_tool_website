import { ReactNode } from "react";

interface FilterFieldProps {
  label: string;
  children: ReactNode;
}

export default function FilterField({
  label,
  children,
}: FilterFieldProps) {
  return (
    <div className="filter-field">
      <label>{label}</label>
      {children}
    </div>
  );
}