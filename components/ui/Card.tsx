import { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={
        "rounded-xl border border-line bg-panel p-5 " + className
      }
    >
      {children}
    </div>
  );
}

interface CardTitleProps {
  children: ReactNode;
  right?: ReactNode;
}

export function CardTitle({ children, right }: CardTitleProps) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h3 className="text-sm font-semibold text-fg">{children}</h3>
      {right}
    </div>
  );
}
