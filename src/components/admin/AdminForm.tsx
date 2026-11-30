"use client";

import { useActionState, type ReactNode } from "react";
import { CheckIcon, XIcon } from "lucide-react";
import { adminAction } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

/** A form posting to adminAction with a fixed op/id; shows "Salvo" or the error, announced to screen readers. */
export function AdminForm({
  op,
  id,
  hidden = {},
  children,
  className,
  formId,
}: {
  op: string;
  id: string;
  /** The form element's id, for a submit button placed outside it (`<button form=…>`). */
  formId?: string;
  hidden?: Record<string, string>;
  children: ReactNode;
  className?: string;
}) {
  const [state, action, pending] = useActionState(adminAction, null);
  return (
    <form id={formId} action={action} className={className ?? "admin-form"} aria-busy={pending}>
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="id" value={id} />
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {children}
      {state && (
        <p role={state.ok ? "status" : "alert"} className={state.ok ? "notice" : "form-error"}>
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Approve (green) and reject (red). A successful decision goes back to /admin. */
export function DecisionButtons({ op, id }: { op: string; id: string }) {
  return (
    <div className="flex flex-wrap items-start gap-3">
      <AdminForm op={op} id={id} hidden={{ decision: "approved" }} className="flex flex-col gap-2">
        <Button type="submit" variant="approve">
          <CheckIcon aria-hidden /> Aprovar
        </Button>
      </AdminForm>
      <AdminForm op={op} id={id} hidden={{ decision: "rejected" }} className="flex flex-col gap-2">
        <Button type="submit" variant="reject">
          <XIcon aria-hidden /> Rejeitar
        </Button>
      </AdminForm>
    </div>
  );
}
