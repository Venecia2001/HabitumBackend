import { json } from "zod";
import jwt from "jsonwebtoken";
import { compare, hash } from "bcrypt";
import { SECRET_KEYHABITOS } from "../config.js";
import {
  validarSchemaUsuarios,
  validarLogin,
} from "../validaciones/validacionUser.js";

export class UsuariosControllers {
  constructor({ usuarioModel }) {
    this.usuarioModel = usuarioModel;
  }

  getUser = async (req, res) => {
    try {
      // 1. Buscamos los usuarios en el modelo
      const usuarios = await this.usuarioModel.getAll();

      // 2. Respondemos explícitamente con un estado 200 (OK) y los datos
      res.status(200).json(usuarios);
    } catch (error) {
      // 3. Si algo falla en la BD, atrapamos el error para que el servidor no se muera
      console.error("Error al obtener usuarios:", error);

      // 4. Le avisamos al cliente/frontend que hubo un problema en el servidor (Estado 500)
      res.status(500).json({
        error: "Error interno del servidor al recuperar los usuarios",
      });
    }
  };

  getEstadisticas = async (req, res) => {
    try {
      // 1. Buscamos los usuarios en el modelo
      const usuarios = await this.usuarioModel.getAllEstadisticas();

      // 2. Respondemos explícitamente con un estado 200 (OK) y los datos
      res.status(200).json(usuarios);
    } catch (error) {
      // 3. Si algo falla en la BD, atrapamos el error para que el servidor no se muera
      console.error("Error al obtener usuarios:", error);

      // 4. Le avisamos al cliente/frontend que hubo un problema en el servidor (Estado 500)
      res.status(500).json({
        error: "Error interno del servidor al recuperar los usuarios",
      });
    }
  };

  register = async (req, res) => {
    const result = validarSchemaUsuarios(req.body); // faltan las validaciones de formulario

    console.log(result.data);

    if (!result.success) {
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }

    const nuevoUsuario = await this.usuarioModel.createUsuario({
      input: result.data,
    });

    if (nuevoUsuario === false) {
      return res.status(409).json({ mensaje: "El correo ya está registrado" });
    }

    res.status(201).json(nuevoUsuario);
  };

  login = async (req, res) => {
    const result = validarLogin(req.body);

    if (!result.success) {
      // Para saber exactamente qué falló en la validación, mira tu consola del backend:
      console.log(result.error.errors);
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }

    const { email, password } = result.data;
    const usuario = await this.usuarioModel.loginUsuario({ email, password });

    // 1. PRIMERO VALIDAR SI EL USUARIO ES VÁLIDO
    if (usuario === false || !usuario) {
      return res.status(401).json({ mensaje: "Credenciales incorrectas" });
    }

    // 2. LUEGO CREAR EL TOKEN (Ahora seguro de que 'usuario' tiene datos)
    const token = jwt.sign(
      {
        id: usuario.id,
        name: usuario.name,
        email: usuario.email,
        password: usuario.password,
        rol: usuario.rol,
        estatus: usuario.status,
      },
      SECRET_KEYHABITOS,
      { expiresIn: "1h" },
    );

    console.log(token);

    // 3. ENVIAR COOKIE Y RESPUESTA
    res
      .cookie("access_token", token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production", // Si estás en localhost, esto será false (lo cual está bien)
        sameSite: "strict",
      })
      .json({
        mensaje: "Inicio de sesión exitoso",
        usuario: {
          id: usuario.id,
          name: usuario.name,
          email: usuario.email,
          password: usuario.password,
          rol: usuario.rol,
          estatus: usuario.status,
        },
      });
  };

  editUser = async (req, res) => {
    let { idUser } = req.params;
    const result = validarLogin(req.body);

    if (idUser === "[object Object]" || !idUser) {
      idUser = req.user?.id;
    }

    // 2. Logs claros para depuración
    console.log("Params recibidos:", req.params);
    console.log("ID procesado para la consulta:", idUser);

    if (!result.success) {
      // Para saber exactamente qué falló en la validación, mira tu consola del backend:
      console.log(result.error.errors);
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }

    const resultEntero = result.data;
    console.log("req.params completo:", idUser);

    try {
      const usuarioEditado = await this.usuarioModel.editModelUser({
        idUser,
        ...resultEntero,
      });

      // Validar si el modelo devolvió respuesta (si el usuario existía)
      if (!usuarioEditado) {
        return res.status(404).json({
          success: false,
          message: "Usuario no encontrado",
        });
      }

      const idLimpio =
        typeof usuarioEditado.id === "object"
          ? usuarioEditado.id.id || usuarioEditado.id
          : usuarioEditado.id;

      // 1. Firmar el nuevo token con el ID en formato String
      const nuevoToken = jwt.sign(
        {
          id: idLimpio, // 👈 Forzar string UUID plano
          name: usuarioEditado.name,
          email: usuarioEditado.email,
          rol: usuarioEditado.rol,
        },
        SECRET_KEYHABITOS,
      );

      res.cookie("access_token", nuevoToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      });
      // Respuesta estructurada con mensaje y datos
      return res.status(200).json({
        success: true,
        message: "Perfil actualizado correctamente",
        data: {
          ...usuarioEditado,
          id: idLimpio, // 👈 Evita pasar un objeto anidado al estado de React
        },
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Error al actualizar el perfil",
        error: error.message,
      });
    }
  };

  editUserPassword = async (req, res) => {
    const { idUser } = req.params;
    const { passwordActual, nuevaPassword } = req.body;

    try {
      // 1. Obtener el usuario de la BD (debe incluir el hash de la contraseña)
      const usuario = await this.usuarioModel.getByIdPassword(idUser);
      if (!usuario)
        return res.status(404).json({ error: "Usuario no encontrado" });

      // 2. Verificar que la clave actual sea correcta
      // const esValida = await compare(passwordActual, usuario.password);
      const esValida = passwordActual === usuario.password;
      if (!esValida) {
        return res
          .status(400)
          .json({ error: "La contraseña actual es incorrecta" });
      }

      // 3. Hashear la nueva contraseña
      // const newPasswordHash = await bcrypt.hash(nuevaPassword, 10);

      // 4. Actualizar en la base de datos
      await this.usuarioModel.updatePassword({ idUser, nuevaPassword });

      return res
        .status(200)
        .json({ success: true, message: "Contraseña actualizada con éxito" });
    } catch (error) {
      console.error("Error exacto en editUserPassword:", error);

      return res.status(500).json({
        error: "Error al cambiar la contraseña",
        detalle: error.message,
      });
    }
  };

  editUserFromAdmin = async (req, res) => {
    const resultRolAndStatus = validarLogin(req.body);

    if (!resultRolAndStatus.success) {
      console.log(result.error.errors);
      return res.status(400).json({ error: JSON.parse(result.error.message) });
    }

    console.log(
      "estos son los datos que recibe el controlador",
      resultRolAndStatus.data,
    );

    const { rolUser, estatus, usuarioId } = resultRolAndStatus.data;

    try {
      const usuarioEdit = await this.usuarioModel.userEditFromAdmin({
        rolUser,
        estatus,
        usuarioId,
      });
      if (!usuarioEdit) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      return res.status(200).json({
        message: "Usuario actualizado correctamente",
        data: {
          id: usuarioId,
          rol: rolUser,
          status: estatus,
        },
      });
    } catch (error) {
      console.error("Error exacto en editUserPassword:", error);

      return res.status(500).json({
        error: "Error al cambiar la contraseña",
        detalle: error.message,
      });
    }
  };

  getProtected = async (req, res) => {
    try {
      // 1. Extraer el ID adjuntado por el middleware
      const userId = req.user.id;

      // 2. Traer los datos limpios directamente desde la Base de Datos
      const usuarioActualizado = await this.usuarioModel.getById(userId);

      if (!usuarioActualizado) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }

      // 3. Excluir contraseña antes de responder
      const { password, ...usuarioSinPassword } = usuarioActualizado;

      return res.status(200).json({
        mensaje: "Has accedido a la ruta protegida con éxito",
        usuario: usuarioSinPassword,
      });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: "Error interno del servidor" });
    }
  };
}
