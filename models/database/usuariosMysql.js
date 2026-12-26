import mysql from "mysql2/promise";

const config = {
  host: "localhost",
  user: "root",
  password: "",
  database: "HabitosDb",
  port: 3308,
};

const connection = await mysql.createConnection(config);

export class UserModel {
  // static async getAll() {
  //   const [result] = await connection.query(
  //     "SELECT BIN_TO_UUID(id) AS id, name, email, password, rol, status FROM usuarios",
  //   );

  //   return result;
  // }

  static async getAll() {
    // 1. Consulta de usuarios
    const [usuarios] = await connection.query(
      "SELECT BIN_TO_UUID(id) AS id, name, email, password, rol, status FROM usuarios",
    );

    // 2. Consulta de metadatos de las columnas ENUM
    const [enumCols] = await connection.query(
      `SELECT COLUMN_NAME, COLUMN_TYPE 
     FROM INFORMATION_SCHEMA.COLUMNS 
     WHERE TABLE_SCHEMA = DATABASE() 
       AND TABLE_NAME = 'usuarios' 
       AND COLUMN_NAME IN ('rol', 'status')`,
    );

    // Parsear 'enum("admin","user")' a arrays ['admin', 'user']
    const opciones = {};

    // CORREGIDO: forEach y col.COLUMN_NAME
    enumCols.forEach((col) => {
      const matches = col.COLUMN_TYPE.match(/^enum\((.*)\)$/);
      if (matches) {
        opciones[col.COLUMN_NAME] = matches[1]
          .split(",")
          .map((val) => val.replace(/'/g, ""));
      }
    });

    return {
      usuarios,
      opciones, // { rol: ['admin', 'user'], status: ['activo', 'inactivo'] }
    };
  }

  static async getAllEstadisticas() {
    // 1. Consulta de usuarios
    const [[resultado]] = await connection.query(
      `SELECT 
     COUNT(DISTINCT u.id) AS total_usuarios,
     COUNT(DISTINCT h.id) AS total_habitos,
     COUNT(hh.id) AS total_registros_evaluados,
     COALESCE(SUM(hh.completado = 1), 0) AS total_completados,
     ROUND(COALESCE(AVG(hh.completado), 0) * 100, 2) AS porcentaje_completado
   FROM usuarios u
   LEFT JOIN habitos h ON u.id = h.usuario_id
   LEFT JOIN historial_habitos hh ON h.id = hh.habito_id
   WHERE u.rol != 'admin'`,
    );

    console.log(resultado);

    return resultado;
  }

  static async createUsuario({ input }) {
    const { name, email, password } = input;

    // 1. Generar el UUID único para el usuario
    const [uuidResult] = await connection.query("SELECT UUID() uuid");
    const [{ uuid }] = uuidResult;

    try {
      // 3. Insertar el usuario en la base de datos
      await connection.query(
        "INSERT INTO usuarios (id, name, email, password) VALUES (UUID_TO_BIN(?), ?, ?, ?);",
        [uuid, name, email, password],
      );
    } catch (e) {
      console.error("Detalle del error en MySQL al crear usuario:", e);

      // Controlar si el correo ya existe (Error de llave duplicada en MySQL suele ser el código 1062)
      if (e.code === "ER_DUP_ENTRY") {
        return false; // Le avisa al controlador que el correo ya existe
      }

      throw new Error("Error al crear usuario");
    }

    // 4. Recuperar el usuario recién creado para retornarlo al controlador
    // Ojo: Excluimos la contraseña en el SELECT para no enviarla al frontend
    const [usuarioCreado] = await connection.query(
      "SELECT BIN_TO_UUID(id) id, name, email FROM usuarios WHERE id = UUID_TO_BIN(?)",
      [uuid],
    );

    return usuarioCreado[0];
  }

  static async loginUsuario({ email, password }) {
    try {
      // Buscamos en la base de datos si existe alguien con ese correo Y esa contraseña exacta
      const [usuarios] = await connection.query(
        "SELECT BIN_TO_UUID(id) id, name, email, password, rol, status FROM usuarios WHERE email = ? AND password = ?;",
        [email, password], // ➔ MySQL compara los dos textos planos directamente
      );

      // Si la consulta no devuelve filas, significa que el correo o la contraseña están mal
      if (usuarios.length === 0) {
        return false;
      }

      // Si lo encontró, las credenciales son correctas y retornamos el usuario
      return usuarios[0];
    } catch (e) {
      console.error("Error en MySQL al loguear usuario:", e);
      throw new Error("Error en la autenticación");
    }
  }

  static async editModelUser({ idUser, name, email }) {
    try {
      const [result] = await connection.query(
        "UPDATE usuarios SET name = ?, email = ? WHERE id = UUID_TO_BIN(?);",
        [name, email, idUser],
      );

      if (result.affectedRows === 0) {
        return false; // No se encontró ningún usuario con ese ID
      }

      // ✅ Retornar el usuario completo de la BD usando getById
      const [rows] = await connection.query(
        "SELECT id, name, email, rol FROM usuarios WHERE id = UUID_TO_BIN(?)",
        [idUser],
      );
      return rows[0] || null;
    } catch (e) {
      console.error("Error en MySQL al actualizar usuario:", e);
      throw new Error("Error en la actualización de datos");
    }
  }

  static async getByIdPassword(id) {
    const [rows] = await connection.query(
      "SELECT BIN_TO_UUID(id) id, password FROM usuarios WHERE id = UUID_TO_BIN(?)",
      [id],
    );
    return rows[0] || null;
  }

  static async updatePassword({ idUser, nuevaPassword }) {
    const [result] = await connection.query(
      "UPDATE usuarios SET password = ? WHERE id = UUID_TO_BIN(?)",
      [nuevaPassword, idUser],
    );
    return result.affectedRows > 0;
  }

  static async userEditFromAdmin({ rolUser, estatus, usuarioId }) {
    const [result] = await connection.query(
      "UPDATE usuarios SET rol = ?, status = ? WHERE id = UUID_TO_BIN(?)",
      [rolUser, estatus, usuarioId],
    );
    return result.affectedRows > 0;
  }

  static async getById(id) {
    const [rows] = await connection.query(
      "SELECT BIN_TO_UUID(id) id, name, email, rol FROM usuarios WHERE id = UUID_TO_BIN(?)",
      [id],
    );
    return rows[0] || null;
  }
}
