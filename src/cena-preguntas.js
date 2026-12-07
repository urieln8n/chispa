// Cena de Navidad del equipo de Evangelismo con los pastores (21 dic 2026).
// Las preguntas viven en el servidor (no en /public) para que nadie pueda mirar las respuestas desde el móvil.
// La primera opción es SIEMPRE la correcta: el servidor las baraja al crear la partida.
// DE PRUEBA: faltan las preguntas de verdad sobre los pastores y el equipo (las pasa Andrés).
export const CENA = {
  titulo: 'Cena de Navidad · Equipo de Evangelismo',
  tiempo: 20,
  cierre: {
    titulo: 'Gracias, pastores',
    texto: 'Gracias por un año entero sembrando juntos. Sois una bendición para este equipo.',
    cita: 'Salmo 126:3'
  },
  preguntas: [
    { texto: 'Para empezar fácil: ¿qué postres nos esperan esta noche?', opciones: ['Tiramisú y pizza con Nutella', 'Flan y arroz con leche', 'Turrón y polvorones', 'Helado de pistacho'] },
    { texto: '¿En qué parada de metro había que bajarse para llegar a la cena?', opciones: ['Hostafrancs', 'Sants Estació', 'Plaça Espanya', 'Tarragona'] },
    { texto: '¿Qué hay de segundo plato?', opciones: ['Cochinillo al horno con patatas', 'Bacalao con tomate', 'Pollo relleno', 'Entrecot a la brasa'] },
    { texto: '«Id por todo el mundo y predicad el evangelio a toda criatura». ¿Dónde está?', opciones: ['Marcos 16:15', 'Juan 3:16', 'Hechos 1:8', 'Romanos 10:14'] },
    { texto: '¿Quién llevó a su hermano Pedro a conocer a Jesús? (Juan 1:40-42)', opciones: ['Andrés', 'Felipe', 'Juan', 'Natanael'] },
    { texto: 'El día de Pentecostés, tras predicar Pedro, ¿cuántas personas se añadieron? (Hechos 2:41)', opciones: ['Como tres mil', 'Como quinientas', 'Ciento veinte', 'Doce'] },
    { texto: '¿Quién dijo «Heme aquí, envíame a mí»? (Isaías 6:8)', opciones: ['Isaías', 'Jeremías', 'Moisés', 'Samuel'] },
    { texto: '¿Quién le explicó el evangelio al etíope en su carro? (Hechos 8:26-35)', opciones: ['Felipe', 'Pablo', 'Bernabé', 'Esteban'] },
    { texto: '¿A quiénes anunció el ángel primero el nacimiento de Jesús? (Lucas 2:8-11)', opciones: ['A unos pastores', 'A los magos', 'Al rey Herodes', 'A los sacerdotes'] },
    { texto: 'Y la más difícil: ¿a qué hora empezaba la cena?', opciones: ['A las 20:00', 'A las 19:30', 'A las 21:00', 'Cuando llegue el último'] }
  ]
};
