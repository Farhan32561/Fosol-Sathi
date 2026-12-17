import type { ReactNode } from "react";

export function Card({ children, className = "", as: Tag = "section", id, labelledBy }: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
  id?: string;
  labelledBy?: string;
}) {
  return (
    <Tag id={id} aria-labelledby={labelledBy} className={`rounded-[18px] border border-line bg-surface p-4 sm:p-5 ${className}`}>
      {children}
    </Tag>
  );
}

export function SectionHeader({
  title,
  subtitle,
  icon,
  action,
  id,
}: {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-moss text-forest" aria-hidden>
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 id={id} className="text-[20px] font-bold text-ink sm:text-[22px]">
            {title}
          </h2>
          {subtitle && <div className="text-[15px] text-muted">{subtitle}</div>}
        </div>
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}
