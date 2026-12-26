import { db } from "./conexionBd.js";
import crypto from "node:crypto";

export class UserModel {
  // static async getAll() {
  //   // 1. Consulta de usuarios
  //   // En Turso el ID ya es un string (TEXT/UUID), por lo que no requiere BIN_TO_UUID
  //   const usuariosResult = await db.execute(
  //     "SELECT id, name, email, password, rol, status FROM usuarios",
  //   );
  //   const usuarios = usuariosResult.rows;

  //   // 2. Consulta de metadatos de las restricciones CHECK
  //   const tableInfoResult = await db.execute(
  //     "SELECT sql FROM sqlite_master WHERE type='table' AND name='usuarios'",
  //   );

  //   const createTableSql = tableInfoResult.rows[0]?.sql || "";

  //   // 3. Parsear los valores dentro de CHECK(campo IN (...))
  //   const opciones = {
  //     rol: [],
  //     status: [],
  //   };

  //   // Función para extraer los valores de cada campo
  //   const extraerValoresCheck = (nombreCampo) => {
  //     // Expresión regular para buscar: nombreCampo TEXT CHECK(nombreCampo IN ('opcion1', 'opcion2'))
  //     const regex = new RegExp(
  //       `${nombreCampo}\\s+TEXT\\s+CHECK\\s*\\(${nombreCampo}\\s+IN\\s*\\(([^)]+)\\)\\)`,
  //       "i",
  //     );
  //     const match = createTableSql.match(regex);
  //     if (match && match[1]) {
  //       return match[1]
  //         .split(",")
  //         .map((val) => val.trim().replace(/^['"]|['"]$/g, ""));
  //     }
  //     return [];
  //   };

  //   opciones.rol = extraerValoresCheck("rol");
  //   opciones.status = extraerValoresCheck("status");

  //   // Retorno idéntico al original
  //   return {
  //     usuarios,
  //     opciones, // { rol: ['admin', 'user'], status: ['activo', 'inactivo', 'suspendido', 'baneado'] }
  //   };
  // }

  static async getAll() {
    // 1. Consulta de usuarios
    // En Turso el ID ya es un string (TEXT/UUID), por lo que no requiere BIN_TO_UUID
    const usuariosResult = await db.execute(
      "SELECT id, name, email, password, rol, status FROM usuarios",
    );
    const usuarios = usuariosResult.rows;

    // 2. Opciones definidas de forma explícita (fuente única de verdad)
    const opciones = {
      rol: ["admin", "user"],
      status: ["activo", "inactivo", "suspendido", "baneado"],
    };

    return {
      usuarios,
      opciones,
    };
  }

  static async getAllEstadisticas() {
    // 1. En Turso/libsql se utiliza connection.execute en lugar de connection.query
    const result = await db.execute(`
    SELECT 
      COUNT(DISTINCT u.id) AS total_usuarios,
      COUNT(DISTINCT h.id) AS total_habitos,
      COUNT(hh.id) AS total_registros_evaluados,
      COALESCE(SUM(hh.completado = 1), 0) AS total_completados,
      ROUND(COALESCE(AVG(hh.completado), 0) * 100, 2) AS porcentaje_completado
    FROM usuarios u
    LEFT JOIN habitos h ON u.id = h.usuario_id
    LEFT JOIN historial_habitos hh ON h.id = hh.habito_id
    WHERE u.rol != 'admin'
  `);

    // 2. En Turso los resultados devuelven un objeto con la propiedad .rows
    // Como esperamos una sola fila con agregaciones, tomamos el primer elemento (rows[0])
    const resultado = result.rows[0];

    console.log(resultado);

    return resultado;
  }

  static async createUsuario({ input }) {
    const { name, email, password } = input;

    console.log("esto es lo que llega de parte del usuario", input);

    // 1. Generar el UUID v4 estándar directamente en Node.js
    const uuid = crypto.randomUUID();

    try {
      // 2. Insertar el usuario en la base de datos usando connection.execute
      await db.execute({
        sql: "INSERT INTO usuarios (id, name, email, password) VALUES (?, ?, ?, ?);",
        args: [uuid, name, email, password],
      });
    } catch (e) {
      console.error("Detalle del error en Turso al crear usuario:", e);

      // Controlar si el correo ya existe (Constraint de unicidad en SQLite)
      if (e.message && e.message.includes("SQLITE_CONSTRAINT")) {
        return false; // Le avisa al controlador que el correo ya existe
      }

      throw new Error("Error al crear usuario");
    }

    // 3. Recuperar el usuario recién creado para retornarlo al controlador
    // Como el ID ya es TEXT, no necesitamos convertir nada
    const usuarioResult = await db.execute({
      sql: "SELECT id, name, email FROM usuarios WHERE id = ?",
      args: [uuid],
    });

    return usuarioResult.rows[0];
  }

  static async loginUsuario({ email, password }) {
    try {
      // 1. Buscamos en Turso si existe un usuario con ese correo y contraseña exacta
      const result = await db.execute({
        sql: "SELECT id, name, email, password, rol, status FROM usuarios WHERE email = ? AND password = ?;",
        args: [email, password],
      });

      const usuarios = result.rows;

      // 2. Si la consulta no devuelve filas, las credenciales son incorrectas
      if (usuarios.length === 0) {
        return false;
      }

      // 3. Si lo encontró, retornamos el primer usuario de la lista
      return usuarios[0];
    } catch (e) {
      console.error("Error en Turso al loguear usuario:", e);
      throw new Error("Error en la autenticación");
    }
  }

  static async editModelUser({ idUser, name, email }) {
    try {
      const result = await db.execute({
        sql: "UPDATE usuarios SET name = ?, email = ? WHERE id = ?;",
        args: [name, email, idUser],
      });

      if (result.rowsAffected === 0) {
        return false; // No se encontró ningún usuario con ese ID
      }

      // Retornar el usuario actualizado de la BD
      const rowsResult = await db.execute({
        sql: "SELECT id, name, email, rol FROM usuarios WHERE id = ?",
        args: [idUser],
      });

      return rowsResult.rows[0] || null;
    } catch (e) {
      console.error("Error en turso al actualizar usuario:", e);

      // Opcional: Controlar si intentan actualizar con un email que ya existe
      if (e.message && e.message.includes("SQLITE_CONSTRAINT")) {
        return false; // O lanzar un error específico si el email ya está en uso
      }

      throw new Error("Error en la actualización de datos");
    }
  }

  static async getByIdPassword(id) {
    const rowsResult = await db.execute({
      sql: "SELECT id, password FROM usuarios WHERE id = ?",
      args: [id],
    });
    return rowsResult.rows[0] || null;
  }

  static async updatePassword({ idUser, nuevaPassword }) {
    const result = await db.execute({
      sql: "UPDATE usuarios SET password = ? WHERE id = ?",
      args: [nuevaPassword, idUser],
    });

    // CORREGIDO: En Turso se usa rowsAffected en lugar de affectedRows
    return result.rowsAffected > 0;
  }

  static async userEditFromAdmin({ rolUser, estatus, usuarioId }) {
    const result = await db.execute({
      sql: "UPDATE usuarios SET rol = ?, status = ? WHERE id = ?",
      args: [rolUser, estatus, usuarioId],
    });

    // En Turso se utiliza rowsAffected en lugar de affectedRows
    return result.rowsAffected > 0;
  }

  static async getById(id) {
    const rowsResult = await db.execute({
      sql: "SELECT id, name, email, rol FROM usuarios WHERE id = ?",
      args: [id],
    });

    // Se accede a rowsResult.rows para obtener el arreglo de resultados
    return rowsResult.rows[0] || null;
  }
}
