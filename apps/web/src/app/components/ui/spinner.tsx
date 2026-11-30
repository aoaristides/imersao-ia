import { LoaderCircle } from "lucide-react";
import { cn } from "@/app/utils/cn";

type SpinnerProps = { size?: "sm" | "md" | "lg"; className?: string };

const SPINNER_PIXELS = { sm: 16, md: 20, lg: 24 };

/** Indicador de carregamento; a cor vem do texto do pai. */
export function Spinner({ size = "md", className }: SpinnerProps) {
  return (
    <LoaderCircle size={SPINNER_PIXELS[size]} aria-hidden className={cn("animate-spin", className)} />
  );
}
