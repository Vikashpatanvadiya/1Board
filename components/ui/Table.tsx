import { Term } from "@/components/onboarding/Term";
import { glossaryForLabel } from "@/lib/glossary";
import { ReactNode, TdHTMLAttributes } from "react";

interface TableProps {
  head: string[];
  children: ReactNode;
  minWidth?: number;
}

export function Table({ head, children, minWidth }: TableProps) {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full text-left text-sm"
        style={minWidth ? { minWidth } : undefined}
      >
        <thead>
          <tr className="border-b border-line">
            {head.map((h) => (
              <th
                key={h}
                className="whitespace-nowrap px-3 py-2.5 text-xs font-medium uppercase tracking-wide text-fg-faint"
              >
                {glossaryForLabel(h) ? (
                  <Term term={glossaryForLabel(h)!}>{h}</Term>
                ) : (
                  h
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

interface TrProps {
  children: ReactNode;
  dark?: boolean;
  onClick?: () => void;
}

export function Tr({ children, dark, onClick }: TrProps) {
  return (
    <tr
      onClick={onClick}
      className={
        "border-b border-line/50 transition-colors " +
        (dark ? "bg-base/50 " : "") +
        (onClick ? "cursor-pointer hover:bg-raised " : "")
      }
    >
      {children}
    </tr>
  );
}

interface TdProps extends TdHTMLAttributes<HTMLTableCellElement> {
  children: ReactNode;
}

export function Td({ children, className = "", ...props }: TdProps) {
  return (
    <td
      className={"tnum whitespace-nowrap px-3 py-2.5 " + className}
      {...props}
    >
      {children}
    </td>
  );
}
