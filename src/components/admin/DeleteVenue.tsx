"use client";

import { Trash2Icon } from "lucide-react";
import { AdminForm } from "@/components/admin/AdminForm";
import { Button } from "@/components/ui/button";

/** "Excluir casa", for venues that closed: asks first, since it also deletes the venue's shows. */
export function DeleteVenue({ id, name, shows }: { id: string; name: string; shows: number }) {
  const warning =
    shows === 0
      ? `Excluir "${name}"? Não dá para desfazer.`
      : `Excluir "${name}" e ${shows === 1 ? "o 1 show" : `os ${shows} shows`} dela? Não dá para desfazer.`;
  return (
    <AdminForm op="venue.delete" id={id} className="flex flex-col items-start gap-2">
      <p className="text-sm text-muted-foreground">
        Para casas que fecharam. Apaga também{" "}
        {shows === 0 ? "os nomes alternativos" : `os ${shows} shows dela e os nomes alternativos`};
        as bandas ficam.
      </p>
      <Button
        type="submit"
        variant="reject"
        onClick={(e) => {
          if (!confirm(warning)) e.preventDefault();
        }}
      >
        <Trash2Icon aria-hidden /> Excluir casa
      </Button>
    </AdminForm>
  );
}
