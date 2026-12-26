// appHbts.get("/habitos", (req, res) => {
//   const { title } = req.query;

//   // CASO 1: Si el usuario escribió un ?title=... en la URL
//   if (title) {
//     const lowerCaseTitle = title.toLowerCase().trim(); // .trim() borra espacios fantasmas

//     // Filtramos el array original
//     const habitosFiltrados = habitos.filter((habito) =>
//       habito.title.toLowerCase().includes(lowerCaseTitle),
//     );

//     // Devolvemos el resultado del filtro (¡y usamos 'return' para cortar la ejecución aquí!)
//     return res.status(200).json(habitosFiltrados);
//   }

//   // CASO 2: Si NO pasaron ningún title (ej: http://localhost:1234/habitos), devuelve todo
//   return res.status(200).json(habitos);
// });

// appHbts.get("/habitos/:id", (req, res) => {
//   const { id } = req.params;

//   if (id) {
//     const habitosPorId = habitos.find((habito) => habito.id === id);
//     return res.status(200).json(habitosPorId);
//   }
//   res.status(404).json({ mensaje: "el id no fue encotrado" });
// });

// appHbts.post("/habitos", (req, res) => {
//   const body = req.body;
//   const datosValidados = validarSchemaHabitos(body);

//   if (!datosValidados.success) {
//     return res.status(400).json({ error: datosValidados.error.issues });
//   }

//   const nuevoHabito = {
//     id: crypto.randomUUID(), // Genera un ID único como: "19b88f34-d079-4b6d-88b9-5df1efbd1a1d"
//     ...datosValidados.data, // Copia el resto de los datos ya validados (title, lugar, etc.)
//   };

//   habitos.push(nuevoHabito);
//   res.status(201).json(nuevoHabito);
// });

// appHbts.patch("/habitos/:id", (req, res) => {
//   const { id } = req.params;
//   const bodyActualizado = req.body;
//   const validacionParcial = validarParcialHbts(bodyActualizado);

//   if (!validacionParcial.success) {
//     return res.status(400).json({ error: validacionParcial.error.issues });
//   }

//   if (id) {
//     const habitoIdActualizado = habitos.findIndex((hbt) => hbt.id === id);
//     console.log(
//       "el habito que vas a actualizar es el item",
//       habitoIdActualizado,
//     );

//     habitos[habitoIdActualizado] = {
//       id,
//       ...habitos[habitoIdActualizado], // 1. Copias todo el hábito viejo primero
//       ...validacionParcial.data, // 2. Sobrescribes solo lo que viene en la actualización
//     };

//     return res.status(200).json(habitos[habitoIdActualizado]);
//   }
// });
