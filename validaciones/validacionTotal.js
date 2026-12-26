import z from "zod";

const habitSchema = z.object({
  idUser: z
    .string()
    .uuid({ message: "El ID de usuario debe ser un UUID válido" }),
  title: z
    .string({
      invalid_type_error: "El habito debe ser un texto válido",
      required_error: "Es requerido el título",
    })
    .trim() // Limpia espacios tramposos antes de contar
    .min(3, { message: "El título debe tener al menos 3 caracteres" })
    .max(100, { message: "El título no puede superar los 100 caracteres" }),
  fecha_inicio: z.string({
    invalid_type_error: "El habito debe tener una fecha válido",
    required_error: "Es requerido la fecha inicial",
  }),
  lugar: z.string({
    invalid_type_error: "El lugar debe ser un texto",
    required_error: "Es requerido el lugar",
  }),
  nota: z.string().optional(),
  // cuantificable: z.boolean(),
  cuantificable: z.preprocess(
    (val) => {
      if (val === 1 || val === "1" || val === "true") return true;
      if (val === 0 || val === "0" || val === "false") return false;
      return val;
    },
    z.boolean({ invalid_type_error: "Debe ser un valor booleano válido" }),
  ),
  // FIX 1: Preprocesamos vacíos (" ", "", null, 0) a undefined para que no choquen con .positive()
  meta_objetivo: z.preprocess(
    (val) =>
      val === "" || val === null || val === undefined || Number(val) === 0
        ? undefined
        : Number(val),
    z
      .number({
        invalid_type_error: "La meta debe ser un número",
      })
      .positive("La meta debe ser mayor a 0")
      .max(10000, "La meta es demasiado alta")
      .optional(),
  ),

  // FIX 2: Convertimos strings vacíos ("") a undefined para que .optional() funcione
  unidad_medida: z.preprocess(
    (val) => (val === "" || val === null ? undefined : val),
    z
      .string()
      .min(1, "La unidad de medida no puede estar vacía")
      .max(250, "La unidad de medida es demasiado larga")
      .optional(),
  ),
  dias_semana: z
    .array(
      z.enum([
        "lunes",
        "martes",
        "miercoles",
        "jueves",
        "viernes",
        "sabado",
        "domingo",
      ]),
    )
    .min(1, "Debes seleccionar al menos un día de la semana")
    //  Transforma el arreglo validado en un String antes de retornar el result.data
    .transform((dias) => dias.join(",")),
});

const fullHabitSchema = habitSchema.refine(
  (data) => {
    if (data.cuantificable && data.meta_objetivo === undefined) {
      return false;
    }
    return true;
  },
  {
    message:
      "La cantidad objetivo es obligatoria si el hábito es cuantificable",
    path: ["meta_objetivo"],
  },
);

// VALIDACIÓN TOTAL (Usa el esquema con refinamiento)
export function validarSchemaHabitos(object) {
  return fullHabitSchema.safeParse(object);
}

// VALIDACIÓN PARCIAL (Hace el .partial sobre el objeto BASE sin refinamiento para que no falle)
export function validarParcialHbts(object) {
  return habitSchema.partial().safeParse(object);
}
