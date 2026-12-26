import { Router } from "express";
import { UsuariosControllers } from "../controllers/usuarios.js";
import { verificarAutenticacion } from "../middlewares/auth.js";

export const createUsuariosRouter = ({ usuarioModel }) => {
  const usuarioRouter = Router();

  const usuariosControllers = new UsuariosControllers({ usuarioModel });

  usuarioRouter.get("/user", usuariosControllers.getUser);

  usuarioRouter.get("/estadisticas", usuariosControllers.getEstadisticas);

  usuarioRouter.post("/register", usuariosControllers.register);

  usuarioRouter.post("/login", usuariosControllers.login);

  usuarioRouter.put("/editUsurio/:idUser", usuariosControllers.editUser);

  usuarioRouter.patch(
    "/editUserFromAdmin",
    usuariosControllers.editUserFromAdmin,
  );

  usuarioRouter.put(
    "/cambioPassword/:idUser",
    usuariosControllers.editUserPassword,
  );

  usuarioRouter.post("/logout", (req, res) => {
    res
      .clearCookie("access_token", {
        httpOnly: true,
        secure: false, // Ponlo en true solo si usas HTTPS (producción)
        sameSite: "lax",
      })
      .json({ message: "Sesión cerrada con éxito" });
  });

  // RUTA PROTEGIDA (Usa el middleware)
  // usuarioRouter.get("/protected", verificarAutenticacion, (req, res) => {
  //   // Si llegó hasta aquí, significa que pasó la validación del middleware
  //   // Puedes acceder a los datos del usuario que guardamos en req.session
  //   res.json({
  //     mensaje: "Has accedido a la ruta protegida con éxito",
  //     usuario: req.session.user,
  //   });
  // });

  usuarioRouter.get(
    "/protected",
    verificarAutenticacion,
    usuariosControllers.getProtected,
  );

  return usuarioRouter;
};
