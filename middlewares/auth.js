import jwt from "jsonwebtoken";
import { SECRET_KEYHABITOS } from "../config.js";

export const verificarAutenticacion = (req, res, next) => {
  // 1. Intentar obtener el token desde las cookies
  const token = req.cookies.access_token;

  if (!token) {
    // Si no hay token, lanzamos el error 401 (No autorizado)
    return res
      .status(401)
      .json({ error: "Acceso denegado. Inicia sesión primero." });
  }

  try {
    // 2. Verificar si el token es válido y no ha expirado
    const data = jwt.verify(token, SECRET_KEYHABITOS);

    // Guardamos la información limpia en req.user
    req.user = data;

    // 4. Todo perfecto, continuamos a la ruta o controlador
    next();
  } catch (error) {
    // Si el token expiró o fue manipulado
    return res.status(401).json({ error: "Token inválido o expirado." });
  }
};
