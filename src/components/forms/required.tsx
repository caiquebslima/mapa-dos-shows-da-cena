/** "*" after a required field's label. Decorative: the field itself carries `required` (or
 * aria-required), which is what screen readers announce. */
export function Req() {
  return (
    <span aria-hidden="true" className="font-bold text-destructive">
      *
    </span>
  );
}

/** The key to the "*", at the top of every form that has one. */
export function RequiredNote() {
  return (
    <p className="text-sm text-muted-foreground">
      Campos com <Req /> são obrigatórios.
    </p>
  );
}
