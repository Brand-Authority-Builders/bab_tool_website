"use client";

interface BlueCircleLoaderProps {
  size?: number;
  label?: string;
  className?: string;
}

export default function BlueCircleLoader({ size = 14, label = "Loading", className = "" }: BlueCircleLoaderProps) {
  return (
    <span
      className={`blue-circle-loader${className ? ` ${className}` : ""}`}
      role="status"
      aria-label={label}
      style={{ width: size, height: size }}
    />
  );
}
