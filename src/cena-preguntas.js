// Cena de Navidad del equipo de Evangelismo con los pastores (21 dic 2026): un rato para disfrutar y conocerse, en familia.
// Las preguntas viven en el servidor (no en /public) para que nadie pueda mirar las respuestas desde el móvil.
// En las rondas de tipo «trivial» la primera opción es SIEMPRE la correcta: el servidor las baraja al abrir la ronda.
// Una ronda «trivial» sin preguntas no se enseña al anfitrión (están pendientes de los datos de Andrés).
export const CENA = {
  titulo: 'Cena de Navidad',
  tiempo: 20,
  porRonda: 8,
  rondas: [
    { id: 'calentamiento', nombre: 'Calentamiento: la cena', tipo: 'trivial', preguntas: [
      { texto: 'Para empezar fácil: ¿qué postres nos esperan esta noche?', opciones: ['Tiramisú y pizza con Nutella', 'Flan y arroz con leche', 'Turrón y polvorones', 'Helado de pistacho'] },
      { texto: '¿En qué parada de metro había que bajarse para llegar?', opciones: ['Hostafrancs', 'Sants Estació', 'Plaça Espanya', 'Tarragona'] },
      { texto: '¿Qué hay de segundo plato?', opciones: ['Cochinillo al horno con patatas', 'Bacalao con tomate', 'Pollo relleno', 'Entrecot a la brasa'] },
      { texto: '¿Cómo se llama el restaurante donde estamos?', opciones: ['La Pizza Loca', 'La Pasta Feliz', 'La Mamma Mia', 'Il Forno Loco'] },
      { texto: '¿Cuál de estos NO está entre los entrantes?', opciones: ['Ensalada caprese', 'Embutidos con focaccia', 'Panzerotto relleno de carne', 'Pizza en porciones'] },
      { texto: '¿En qué calle estamos cenando?', opciones: ['Creu Coberta', 'Gran Via', 'Carrer de Sants', 'Paral·lel'] },
      { texto: '¿De qué están rellenos los raviolis caseros del menú?', opciones: ['De carne', 'De espinacas', 'De setas', 'De calabaza'] },
      { texto: 'Y la más difícil: ¿a qué hora empezaba la cena?', opciones: ['A las 20:00', 'A las 19:30', 'A las 21:00', 'Cuando llegue el último'] }
    ] },
    { id: 'pastores', nombre: '¿Cuánto conoces a tus pastores?', tipo: 'trivial', preguntas: [] },
    { id: 'equipo', nombre: 'El equipo de Evangelismo', tipo: 'trivial', preguntas: [] },
    { id: 'anio', nombre: 'Nuestro 2026 en cifras', tipo: 'trivial', preguntas: [] },
    // Se crean solas con los nombres y las respuestas de los invitados: se pueden repetir todas las veces que se quiera
    { id: 'conocernos', nombre: '¿Quién dijo…?', tipo: 'conocernos' },
    { id: 'probable', nombre: '¿Quién es más probable que…?', tipo: 'voto' }
  ],
  // Lo que cada invitado cuenta de sí mismo al entrar. «pregunta» lleva {x} donde va su respuesta.
  conocer: [
    { id: 'comida', etiqueta: 'Mi comida favorita', pregunta: '¿Quién dijo que su comida favorita es «{x}»?' },
    { id: 'nino', etiqueta: 'De pequeño quería ser…', pregunta: '¿Quién de pequeño quería ser «{x}»?' },
    { id: 'talento', etiqueta: 'Un talento que casi nadie conoce', pregunta: '¿De quién es este talento oculto: «{x}»?' },
    { id: 'viaje', etiqueta: 'Un lugar al que sueño viajar', pregunta: '¿Quién sueña con viajar a «{x}»?' }
  ],
  // Votación: no hay respuesta correcta; puntúa quien vota lo mismo que la mayoría
  probable: [
    'llegue tarde a su propia boda', 'se quede dormido en una vigilia', 'se ría en el momento más serio', 'se coma el último trozo de pizza sin preguntar',
    'termine predicando en la cola del supermercado', 'pierda el móvil teniéndolo en la mano', 'llore con un anuncio de Navidad', 'organice un viaje misionero mañana mismo',
    'cante a todo pulmón en la ducha', 'sobreviva una semana sin móvil', 'se apunte a todo aunque no tenga tiempo', 'cuente el mismo chiste tres veces',
    'llegue el primero a todas partes', 'se ponga a bailar si suena música en la calle', 'adopte un perrito abandonado esta misma noche', 'gane un concurso de cocina',
    'se pierda con el GPS encendido', 'haga amigos en el metro', 'mande audios de cinco minutos', 'se sepa todas las alabanzas de memoria',
    'acabe saliendo en la tele por casualidad', 'guarde un secreto para siempre', 'empiece la dieta el lunes… todos los lunes', 'nos haga reír a todos esta noche'
  ]
};
