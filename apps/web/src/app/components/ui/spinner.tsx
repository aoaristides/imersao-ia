import { LoaderCircle } from "lucide-react";
import { cn } from "@/app/utils/cn";

type SpinnerProps = { size?: "sm" | "md"; className?: string };

/** Indicador de carregamento; a cor vem do texto do pai. */
export function Spinner({ size = "md", className }: SpinnerProps) {
  return (
    <LoaderCircle
      size={size === "sm" ? 16 : 24}
      aria-hidden
      className={cn("animate-spin", className)}
    />
  );
}
