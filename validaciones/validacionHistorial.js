import z from "zod";

const historialSchema = z.object({
  idUser: z.string().uuid({
    message: "El idUser debe ser un UUID válido",
  }),
  habito_id: z.string().uuid({
    message: "El habito_id debe ser un UUID válido",
  }),
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, {
    message: "La fecha debe tener el formato YYYY-MM-DD",
  }),
  completado: z.boolean({
    invalid_type_error: "El campo completado debe ser un booleano",
  }),
  progreso_actual: z.number().int().nonnegative().optional().default(0),
});

export function validarHistorial(input) {
  return historialSchema.safeParse(input);
}
