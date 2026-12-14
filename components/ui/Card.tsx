import { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div
      className={
        "control-card p-5 md:p-6 " + className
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
