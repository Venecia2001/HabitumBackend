import { createApp } from "./servidorH.js";

import { HabitosModel } from "./models/database/movieMysql.js";
import { UserModel } from "./models/database/usuariosMysql.js"; // Importas tu nuevo modelo

createApp({
  habitoModel: HabitosModel,
  usuarioModel: UserModel,
});
