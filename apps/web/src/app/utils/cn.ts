import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// A escala de texto do design system não é a do Tailwind: sem registrá-la, o merge confundiria
// `text-body` (tamanho) com `text-on-primary` (cor) e descartaria um dos dois.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["display", "heading", "title", "body", "small", "caption", "micro"] },
      ],
    },
  },
});

/** Junta classes condicionais e resolve os conflitos do Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
