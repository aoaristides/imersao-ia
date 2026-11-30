"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/app/utils/cn";

type SidebarSectionProps = { title: string; children: React.ReactNode };

/** Seção da barra lateral, que recolhe e expande; recolhida, o chevron gira -90°. */
export function SidebarSection({ title, children }: SidebarSectionProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const contentId = useId();

  return (
    <section className="px-3 py-3">
      <h2 className="text-small font-bold">
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={contentId}
          onClick={() => setIsExpanded((current) => !current)}
          className="flex h-7 w-full items-center gap-2 rounded-item px-2 text-sidebar-fg hover:bg-sidebar-hover"
        >
          <ChevronDown
            size={16}
            aria-hidden
            className={cn("transition-transform duration-100", !isExpanded && "-rotate-90")}
          />
          {title}
        </button>
      </h2>
      <div id={contentId} hidden={!isExpanded} className="mt-1">
        {children}
      </div>
    </section>
  );
}
