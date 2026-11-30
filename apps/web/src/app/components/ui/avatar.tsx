import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/app/utils/cn";

const AVATAR_COLORS = [
  "bg-avatar-1",
  "bg-avatar-2",
  "bg-avatar-3",
  "bg-avatar-4",
  "bg-avatar-5",
  "bg-avatar-6",
];

const avatarVariants = cva(
  "inline-flex shrink-0 items-center justify-center font-black text-on-primary select-none",
  {
    variants: {
      size: {
        xs: "size-5 rounded-control text-micro",
        sm: "size-6 rounded-control text-micro",
        md: "size-9 rounded-item text-small",
        lg: "size-12 rounded-card text-body",
        xl: "size-24 rounded-panel text-heading",
      },
    },
    defaultVariants: { size: "md" },
  },
);

/** Uma das seis cores, escolhida pelo id: a mesma Pessoa tem sempre a mesma cor. */
function colorFor(id: string): string {
  let sum = 0;
  for (const char of id) {
    sum += char.charCodeAt(0);
  }
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

type AvatarProps = VariantProps<typeof avatarVariants> & {
  /** Id da Pessoa, que define a cor. */
  personId: string;
  initials: string;
  /** Nome que um leitor de tela anuncia no lugar das iniciais. */
  label: string;
  className?: string;
};

/** Avatar de iniciais. Não há foto de Pessoa no MVP. */
export function Avatar({ personId, initials, label, size, className }: AvatarProps) {
  return (
    <span
      role="img"
      aria-label={label}
      className={cn(avatarVariants({ size }), colorFor(personId), className)}
    >
      <span aria-hidden>{initials}</span>
    </span>
  );
}
