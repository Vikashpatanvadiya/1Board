import { InputHTMLAttributes, SelectHTMLAttributes, ReactNode } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {}

export function Input({ className = "", ...props }: InputProps) {
  return (
    <input
      className={
        "w-full rounded-lg border border-line bg-base px-3 py-2 text-sm text-fg placeholder:text-fg-faint focus:border-line-strong focus:outline-none focus:ring-1 focus:ring-gold/30 " +
        className
      }
      {...props}
    />
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  children: ReactNode;
}

export function Select({ children, className = "", ...props }: SelectProps) {
  return (
    <select
      className={
        "w-full rounded-lg border border-line bg-base px-3 py-2 text-sm text-fg focus:border-line-strong focus:outline-none focus:ring-1 focus:ring-gold/30 " +
        className
      }
      {...props}
    >
      {children}
    </select>
  );
}
