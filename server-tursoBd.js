import { createApp } from "./servidorH.js";

import { HabitosModel } from "./models/dbEnLinea/manejohabitos.js";
import { UserModel } from "./models/dbEnLinea/manejoUsuarios.js";

createApp({
  habitoModel: HabitosModel,
  usuarioModel: UserModel,
});
