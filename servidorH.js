import express, { json } from "express";
const appHbts = express();
import cookieParser from "cookie-parser";
import { createHabitosRouter } from "./routers/habitos.js";
import { createUsuariosRouter } from "./routers/register.js";
import cors from "cors"; // 1. Importas el paquete cors

const ACCEPTED_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:1234",
  "https://movies.com",
];

export const createApp = ({ habitoModel, usuarioModel }) => {
  appHbts.disable("x-powered-by");
  const PORT = process.env.PORT ?? 1234;

  appHbts.use(
    cors({
      origin: (origin, callback) => {
        // Si el origen está en la lista de permitidos o si no hay origen (como peticiones del mismo servidor o Postman)
        if (ACCEPTED_ORIGINS.includes(origin) || !origin) {
          return callback(null, true);
        }
        return callback(new Error("No permitido por CORS"));
      },
      // Opcional: Defines qué métodos permites (por defecto cors ya permite los principales, pero puedes ser explícito)
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

      credentials: true,
    }),
  );

  appHbts.use(express.json());
  appHbts.use(cookieParser());

  appHbts.use("/habitos", createHabitosRouter({ habitoModel: habitoModel }));
  appHbts.use(
    "/usuarios",
    createUsuariosRouter({ usuarioModel: usuarioModel }),
  );

  appHbts.listen(PORT, () => {
    console.log(`server listening on port http://localhost:${PORT}`);
  });
};
