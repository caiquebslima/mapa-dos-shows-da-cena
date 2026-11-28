import Link from "next/link";
import { ArrowLeftIcon, ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Status = "pending" | "approved" | "rejected";

const STATUS: Record<Status, { label: string; dot: string }> = {
  pending: { label: "Pendente", dot: "bg-(--active)" },
  approved: { label: "Aprovado", dot: "bg-(--approve)" },
  rejected: { label: "Rejeitado", dot: "bg-(--reject)" },
};

/** "● Pendente" — the dot's color repeats the word, so it never relies on color alone. */
export function StatusBadge({ status }: { status: Status }) {
  const s = STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
      <span aria-hidden className={cn("size-2.5 rounded-full", s.dot)} />
      {s.label}
    </span>
  );
}

/** A titled block of the admin, drawn as a card so sections read apart. */
export function AdminSection({
  title,
  id,
  aside,
  children,
  className,
}: {
  title: string;
  id: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn("doodle bg-card p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Edit pages: back to the dashboard, the item's name and its review status. */
export function AdminPageHeader({
  title,
  status,
  meta,
}: {
  title: string;
  status: Status;
  meta?: string;
}) {
  return (
    <header className="mb-6 flex flex-col gap-3">
      <Link
        href="/admin"
        className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm underline-offset-4 hover:underline"
      >
        <ArrowLeftIcon aria-hidden className="size-4" /> Painel
      </Link>
      <h1 className="scribble text-3xl leading-tight font-bold">{title}</h1>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <StatusBadge status={status} />
        {meta && <span>{meta}</span>}
      </div>
    </header>
  );
}

/** A pending item as a wide banner: what it is, its name and details, and where to review it. */
export function ReviewCard({
  href,
  kind,
  title,
  detail,
  note,
}: {
  href?: string;
  kind: string;
  title: string;
  detail?: string;
  note?: string;
}) {
  const body = (
    <>
      <span className="doodle-alt shrink-0 px-2.5 py-1 text-xs font-bold tracking-wide uppercase">
        {kind}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-bold">{title}</span>
        {detail && <span className="truncate text-sm text-muted-foreground">{detail}</span>}
        {note && <span className="text-sm text-(--reject)">{note}</span>}
      </span>
      {href && (
        <span className="hidden shrink-0 items-center gap-1 text-sm font-bold sm:inline-flex">
          Revisar <ChevronRightIcon aria-hidden className="size-4" />
        </span>
      )}
    </>
  );
  const box = "doodle flex min-h-16 items-center gap-4 bg-background px-4 py-3";
  return href ? (
    <Link
      href={href}
      className={cn(box, "transition-transform hover:-translate-y-0.5 hover:pencil-shadow")}
    >
      {body}
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}
