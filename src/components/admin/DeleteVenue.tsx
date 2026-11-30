"use client";

import { Trash2Icon } from "lucide-react";
import { AdminForm } from "@/components/admin/AdminForm";
import { Button } from "@/components/ui/button";

const FORM_ID = "delete-venue";

/** The "Excluir casa" form, for venues that closed. It has no button of its own: forms can't nest, so
 * DeleteVenueButton sits next to "Salvar alterações" inside the edit form and submits this one. Its
 * result message shows where this form is placed. */
export function DeleteVenueForm({ id }: { id: string }) {
  return (
    <AdminForm op="venue.delete" id={id} formId={FORM_ID} className="flex flex-col gap-2">
      {null}
    </AdminForm>
  );
}

/** Asks first, since it also deletes the venue's shows. */
export function DeleteVenueButton({ name, shows }: { name: string; shows: number }) {
  const warning =
    shows === 0
      ? `Excluir "${name}" e os nomes alternativos dela? As bandas ficam. Não dá para desfazer.`
      : `Excluir "${name}", ${shows === 1 ? "o 1 show" : `os ${shows} shows`} e os nomes alternativos dela? As bandas ficam. Não dá para desfazer.`;
  return (
    <Button
      type="submit"
      form={FORM_ID}
      variant="reject"
      title="Para casas que fecharam"
      onClick={(e) => {
        if (!confirm(warning)) e.preventDefault();
      }}
    >
      <Trash2Icon aria-hidden /> Excluir casa
    </Button>
  );
}
