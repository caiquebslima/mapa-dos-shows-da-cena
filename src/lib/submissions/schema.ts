import { z } from "zod";
import { UFS } from "@/components/map/cities";
import { REGION_IDS } from "@/lib/regions";
import { cleanUrl, normalizeName } from "@/lib/text";

export const MAX_BANDS = 20;

const name = (empty: string) =>
  z
    .string()
    .transform(normalizeName)
    .pipe(z.string().min(1, empty).max(80, "Nome muito longo (máximo 80)"));

const url = z
  .string()
  .max(2000, "Link muito longo")
  .transform((u, ctx) => {
    const clean = cleanUrl(u);
    if (!clean) ctx.addIssue({ code: "custom", message: "Link inválido" });
    return clean ?? "";
  });

/** "YYYY-MM-DD" that exists on the calendar (no 31 February). */
const isRealDate = (d: string) => {
  const date = new Date(`${d}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === d;
};

const price = z.number().min(0, "Preço inválido").max(100_000, "Preço inválido");

const band = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("existing"), id: z.uuid() }),
  z.object({ kind: z.literal("new"), name: name("Nome da banda vazio") }),
]);

const venue = z.discriminatedUnion(
  "kind",
  [
    z.object({ kind: z.literal("existing"), id: z.uuid("Escolha a casa") }),
    z.object({
      kind: z.literal("new"),
      name: name("Nome da casa vazio"),
      // Not asked in the public form (admins set it when approving); kept for the admin's own use.
      region: z.enum(REGION_IDS as [string, ...string[]], "Escolha a região").optional(),
      instagram: url.optional(),
      address: z
        .string()
        .transform(normalizeName)
        .pipe(z.string().max(200, "Endereço muito longo (máximo 200)"))
        .transform((a) => a || undefined)
        .optional(),
      city: z
        .string()
        .transform(normalizeName)
        .pipe(z.string().max(80, "Cidade muito longa (máximo 80)"))
        .transform((c) => c || undefined)
        .optional(),
      // Which state's map the venue goes on ("SP", "RJ", "PR"); older clients send none.
      state: z
        .enum(UFS.map((u) => u.toUpperCase()) as [string, ...string[]], "Escolha o estado")
        .default("SP"),
    }),
  ],
  { error: "Escolha a casa" },
);

/** What the public form (and the admin, through the same form) sends. Messages are shown to users. */
export const submissionSchema = z
  .object({
    venue,
    date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
      .refine(isRealDate, "Data inválida"),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido"),
    bands: z
      .array(band)
      .min(1, "Escolha pelo menos uma banda")
      .max(MAX_BANDS, "Máximo de 20 bandas por show"),
    ticket_url: url.optional(),
    price_min: price.optional(),
    price_max: price.optional(),
    is_free: z.boolean().optional(),
    turnstileToken: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.price_min !== undefined && v.price_max !== undefined && v.price_min > v.price_max)
      ctx.addIssue({
        code: "custom",
        path: ["price_max"],
        message: "O preço máximo não pode ser menor que o mínimo",
      });
    if (v.is_free && (v.price_min || v.price_max))
      ctx.addIssue({ code: "custom", path: ["price_min"], message: "Show grátis não tem preço" });
  });

export type Submission = z.infer<typeof submissionSchema>;
