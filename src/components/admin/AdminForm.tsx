"use client";

import { useActionState, type ReactNode } from "react";
import { adminAction } from "@/app/admin/actions";

/** A form posting to adminAction with a fixed op/id; shows "Salvo" or the error, announced to screen readers. */
export function AdminForm({
  op,
  id,
  hidden = {},
  children,
  className,
}: {
  op: string;
  id: string;
  hidden?: Record<string, string>;
  children: ReactNode;
  className?: string;
}) {
  const [state, action, pending] = useActionState(adminAction, null);
  return (
    <form action={action} className={className ?? "admin-form"} aria-busy={pending}>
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

export function DecisionButtons({ op, id }: { op: string; id: string }) {
  return (
    <div className="button-row">
      <AdminForm op={op} id={id} hidden={{ decision: "approved" }} className="inline-form">
        <button type="submit" className="text-button primary">
          Aprovar
        </button>
      </AdminForm>
      <AdminForm op={op} id={id} hidden={{ decision: "rejected" }} className="inline-form">
        <button type="submit" className="text-button">
          Rejeitar
        </button>
      </AdminForm>
    </div>
  );
}
