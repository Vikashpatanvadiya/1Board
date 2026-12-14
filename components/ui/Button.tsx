import { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: "primary" | "ghost";
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none ";
  const variants = {
    primary:
      "bg-gold text-[#0B0E11] hover:bg-[#c49a3a] active:bg-[#b8903a]",
    ghost:
      "border border-line text-fg-soft hover:border-line-strong hover:bg-raised hover:text-fg",
  };

  return (
    <button className={base + variants[variant] + " " + className} {...props}>
      {children}
    </button>
  );
}
