import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "lime" | "outline-light";
type Size = "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-forest text-white hover:bg-deep disabled:bg-[#7d9484]",
  secondary: "bg-surface text-forest border-[1.5px] border-forest hover:bg-moss disabled:opacity-60",
  ghost: "bg-transparent text-forest hover:bg-moss disabled:opacity-60",
  danger: "bg-danger text-white hover:bg-[#8f1c13] disabled:opacity-60",
  lime: "bg-lime text-deep hover:bg-[#c6dd45] disabled:opacity-60",
  "outline-light": "bg-transparent text-white border-[1.5px] border-white/70 hover:bg-white/10",
};

const SIZES: Record<Size, string> = {
  md: "min-h-12 px-4 text-[16px]",
  lg: "min-h-[52px] px-5 text-[17px]",
};

export function buttonClass(variant: Variant = "primary", size: Size = "lg", extra = "") {
  return [
    "ctl inline-flex items-center justify-center gap-2 rounded-[12px] font-semibold select-none",
    "disabled:cursor-not-allowed",
    VARIANTS[variant],
    SIZES[size],
    extra,
  ].join(" ");
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({ variant = "primary", size = "lg", loading, icon, className = "", children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "lg",
  className = "",
  icon,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {icon}
      {children}
    </Link>
  );
}
