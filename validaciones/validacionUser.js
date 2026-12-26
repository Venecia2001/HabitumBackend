import z from "zod";

const usuarioSchema = z.object({
  name: z
    .string({
      invalid_type_error: "El nombre debe ser un texto",
      required_error: "el nombre es requerido",
    })
    .min(3, { message: "El título debe tener al menos 3 caracteres" })
    .max(100, { message: "El título no puede superar los 100 caracteres" }),
  email: z.string().email({
    message: "Por favor, introduce un correo electrónico válido.",
  }),
  password: z
    .string()
    .min(8, { message: "La contraseña debe tener al menos 8 caracteres." })
    .max(100, { message: "La contraseña es demasiado larga." })
    .regex(/[a-z]/, { message: "Debe contener al menos una letra minúscula." })
    .regex(/[A-Z]/, { message: "Debe contener al menos una letra mayúscula." })
    .regex(/[0-9]/, { message: "Debe contener al menos un número." })
    // Opcional: Validar caracteres especiales
    .regex(/[^a-zA-Z0-9]/, {
      message: "Debe contener al menos un carácter especial (ej. @, $, !, %).",
    }),
  rolUser: z
    .enum(["admin", "user"], {
      errorMap: () => ({ message: "El rol debe ser 'admin' o 'user'." }),
    })
    .optional(),

  estatus: z
    .enum(["activo", "inactivo", "suspendido", "baneado"], {
      errorMap: () => ({
        message: "El estatus debe ser uno de las opciones del select",
      }),
    })
    .optional(),
  usuarioId: z.string().optional(),
});

export function validarSchemaUsuarios(object) {
  return usuarioSchema.safeParse(object);
}

export function validarLogin(object) {
  return usuarioSchema.partial().safeParse(object);
}
