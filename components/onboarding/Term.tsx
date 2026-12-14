"use client";
import { useState } from "react";
import { Info } from "lucide-react";
import { GLOSSARY, type GlossaryKey } from "@/lib/glossary";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/primitives/tooltip";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/primitives/popover";

export function Term({
  term,
  children,
}: {
  term: GlossaryKey;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const entry = GLOSSARY[term];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Explain ${entry.label}`}
              className="inline-flex min-h-10 items-center gap-1.5 text-inherit decoration-line-strong underline-offset-4 hover:text-fg hover:underline"
              onClick={(event) => event.stopPropagation()}
            >
              {children ?? entry.label}
              <Info
                aria-hidden="true"
                className="size-3 shrink-0 text-fg-faint"
              />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        {!open && (
          <TooltipContent className="max-w-72">
            {entry.definition}
          </TooltipContent>
        )}
      </Tooltip>
      <PopoverContent
        className="max-w-[calc(100vw_-_32px)]"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="mb-2 font-medium text-fg">{entry.label}</p>
        <p className="text-sm leading-6 text-fg-soft">{entry.definition}</p>
      </PopoverContent>
    </Popover>
  );
}
