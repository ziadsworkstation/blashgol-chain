// Biblioteca de contenido: métricas, distorsiones, retos, temas y preguntas.

export const METRICS = [
  { k: 'over', label: 'Frecuencia del sobrepensamiento', short: 'Sobrepensamiento', inverse: true, hint: '0 = casi nunca · 10 = constantemente' },
  { k: 'crit', label: 'Intensidad de la autocrítica', short: 'Autocrítica', inverse: true, hint: '0 = muy amable conmigo · 10 = muy dura' },
  { k: 'social', label: 'Confianza social percibida', short: 'Confianza social', hint: '0 = ninguna · 10 = total' },
  { k: 'spont', label: 'Espontaneidad', short: 'Espontaneidad', hint: '0 = todo lo filtro · 10 = me expreso con naturalidad' },
  { k: 'auto', label: 'Autonomía en decisiones', short: 'Autonomía', hint: '0 = siempre necesito validación · 10 = decido con mi criterio' },
  { k: 'disc', label: 'Capacidad de desconexión mental', short: 'Desconexión', hint: '0 = no consigo soltar · 10 = suelto con facilidad' },
  { k: 'mood', label: 'Estado de ánimo', short: 'Ánimo', hint: '0 = muy bajo · 10 = muy bueno' },
];

export const EVAL_QUESTIONS = {
  inicial: [
    '¿Qué situaciones te generan más sobrepensamiento ahora mismo?',
    '¿Qué te gustaría poder hacer con naturalidad dentro de 8 semanas?',
    '¿Qué podría dificultarte seguir el programa (tiempo, energía, exámenes…)?',
  ],
  semanal: [
    '¿Qué te ha funcionado esta semana?',
    '¿Qué obstáculos has encontrado?',
    '¿Qué quieres mantener o cambiar la próxima semana?',
  ],
  final: [
    '¿Qué ha cambiado en tu forma de relacionarte con tus pensamientos?',
    '¿Qué patrones persisten y cómo piensas responder a ellos?',
    '¿Qué quieres seguir practicando en los próximos 90 días?',
  ],
};

export const DISTORTIONS = [
  { k: 'mente', t: 'Lectura de mente', d: 'Suponer lo que otros piensan de ti sin pruebas.', e: '«Se ha aburrido conmigo».', q: '¿Qué pruebas tengo? ¿Qué otras explicaciones hay?' },
  { k: 'catast', t: 'Catastrofismo', d: 'Imaginar el peor resultado posible como si fuera probable.', e: '«Si fallo esta pregunta, todos pensarán que no sirvo».', q: '¿Qué es lo más probable? ¿Podría afrontarlo si pasara?' },
  { k: 'todo', t: 'Todo o nada', d: 'Ver las cosas en extremos: perfecto o fracaso.', e: '«Si no sale perfecto, no vale nada».', q: '¿Qué hay en medio? ¿Cómo lo puntuaría de 0 a 100?' },
  { k: 'debo', t: 'Exigencias («debería»)', d: 'Reglas rígidas sobre cómo tienes que ser o actuar.', e: '«Debería ser más gracioso/a».', q: '¿Quién dice que debo? ¿Qué preferiría en lugar de qué debo?' },
  { k: 'etiq', t: 'Etiquetado', d: 'Definirte con una etiqueta global a partir de un hecho.', e: '«Soy un desastre».', q: '¿Qué hice concretamente? ¿Una conducta define a una persona?' },
  { k: 'filtro', t: 'Filtro mental', d: 'Fijarte solo en lo negativo e ignorar lo demás.', e: '«La conversación fue fatal» (por un momento incómodo).', q: '¿Qué otras partes hubo? ¿Qué diría un observador neutral?' },
  { k: 'desc', t: 'Descalificar lo positivo', d: 'Restar valor a lo que sale bien.', e: '«Me felicitó por compromiso».', q: '¿Qué pasaría si lo aceptara como información válida?' },
  { k: 'gener', t: 'Sobregeneralización', d: 'Sacar conclusiones generales de un solo hecho.', e: '«Siempre me quedo en blanco».', q: '¿Siempre? ¿Cuántas veces no ha pasado?' },
  { k: 'adiv', t: 'Adivinación del futuro', d: 'Predecir que las cosas saldrán mal.', e: '«Me voy a bloquear en la presentación».', q: '¿Cuántas veces se han cumplido mis predicciones?' },
  { k: 'emoc', t: 'Razonamiento emocional', d: 'Creer que algo es verdad porque lo sientes.', e: '«Me siento ridículo/a, así que lo he sido».', q: '¿Sentirlo lo hace real? ¿Qué dicen los hechos?' },
  { k: 'pers', t: 'Personalización', d: 'Atribuirte la causa de cosas que no dependen solo de ti.', e: '«No me contesta porque he dicho algo mal».', q: '¿Qué otros factores pueden influir?' },
  { k: 'comp', t: 'Comparación injusta', d: 'Compararte con lo mejor de otros usando información parcial.', e: '«Todos tocan mejor que yo».', q: '¿Comparo mi interior con su exterior? ¿Con quién me comparo y en qué?' },
];

export const EMOTIONS = ['Ansiedad', 'Vergüenza', 'Tristeza', 'Frustración', 'Culpa', 'Inseguridad', 'Enfado', 'Miedo', 'Soledad', 'Calma', 'Alegría', 'Orgullo'];

export const SOCIAL_CATEGORIES = {
  iniciar: 'Iniciar conversaciones',
  opinion: 'Expresar opiniones',
  curiosidad: 'Curiosidad genuina',
  grupo: 'Conversación en grupo',
  silencio: 'Tolerar silencios',
  cierre: 'Soltar el análisis posterior',
  vulnerab: 'Vulnerabilidad',
  no: 'Decir que no',
  natural: 'Hablar sin impresionar',
  afectivo: 'Relaciones afectivas',
};

// Escalera de retos sociales (niveles 1-5).
export const SOCIAL_CHALLENGES = [
  { id: 's1', lvl: 1, cat: 'iniciar', t: 'Saludar con contacto visual a alguien en una tienda', obj: 'Exposición mínima a ser visto/a.', s: ['Mira a los ojos y saluda.', 'No necesitas añadir nada más.', 'Observa la reacción real.'] },
  { id: 's2', lvl: 1, cat: 'curiosidad', t: 'Preguntar a un amigo/a algo por pura curiosidad', obj: 'Atención hacia fuera.', s: ['Pregunta por algo que haya mencionado.', 'Haz una pregunta de seguimiento.'] },
  { id: 's3', lvl: 1, cat: 'cierre', t: 'Tras una conversación, hacer el cierre de un minuto', obj: 'Reducir el post-mortem.', s: ['Qué disfruté, qué noté del otro.', 'Di «cerrada» y cambia de actividad.'] },
  { id: 's4', lvl: 1, cat: 'natural', t: 'Responder un mensaje sin releerlo más de una vez', obj: 'Reducir la revisión excesiva.', s: ['Escribe, relee una vez, envía.', 'No mires si ha contestado en 15 minutos.'] },
  { id: 's5', lvl: 2, cat: 'iniciar', t: 'Iniciar una charla breve con un compañero/a', obj: 'Iniciar sin preparar tema.', s: ['Comenta algo del contexto.', 'Deja que dure lo que dure.'] },
  { id: 's6', lvl: 2, cat: 'opinion', t: 'Expresar una preferencia sin justificarla', obj: 'Mostrar lo que quieres.', s: ['«Yo prefiero X».', 'Sin «bueno, lo que queráis».'] },
  { id: 's7', lvl: 2, cat: 'curiosidad', t: 'Hacer tres preguntas de seguimiento seguidas', obj: 'Fluir desde la curiosidad.', s: ['Basadas en lo que el otro dice.', 'No cambies el tema hacia ti hasta la tercera.'] },
  { id: 's8', lvl: 2, cat: 'silencio', t: 'Esperar 3 segundos en una pausa antes de hablar', obj: 'Romper la conducta de rellenar.', s: ['Respira.', 'Observa al otro.'] },
  { id: 's9', lvl: 2, cat: 'no', t: 'Decir no a una propuesta por mensaje', obj: 'Priorizarte sin culpa.', s: ['Una razón como máximo.', 'Sin disculpas excesivas.'] },
  { id: 's10', lvl: 2, cat: 'natural', t: 'Hablar 5 minutos de un tema sin intentar parecer interesante', obj: 'Soltar la necesidad de impresionar.', s: ['Habla de algo que te guste.', 'Nota el impulso de impresionar y suéltalo.'] },
  { id: 's11', lvl: 3, cat: 'opinion', t: 'Dar una opinión sin prepararla', obj: 'Mostrar criterio en tiempo real.', s: ['Una o dos frases.', 'No busques confirmación en caras.'] },
  { id: 's12', lvl: 3, cat: 'grupo', t: 'Participar dos veces en una conversación de grupo', obj: 'Ser visto/a en grupo.', s: ['No esperes el momento perfecto.', 'Compara con tu predicción.'] },
  { id: 's13', lvl: 3, cat: 'silencio', t: 'Dejar un silencio de 5 segundos sin rellenarlo', obj: 'Exposición a no saber qué decir.', s: ['Respira y mira con calma.', 'Observa qué pasa.'] },
  { id: 's14', lvl: 3, cat: 'iniciar', t: 'Iniciar una conversación con alguien nuevo', obj: 'Interacción sin historia previa.', s: ['Usa el contexto.', 'Pregunta su nombre si fluye.'] },
  { id: 's15', lvl: 3, cat: 'no', t: 'Decir no en persona a una petición pequeña', obj: 'Asertividad cara a cara.', s: ['«Esta vez no puedo».', 'Sostén la incomodidad.'] },
  { id: 's16', lvl: 3, cat: 'natural', t: 'Recibir un cumplido diciendo solo «gracias»', obj: 'Dejar que lo positivo llegue.', s: ['Sin minimizar.', 'Sin devolverlo al instante.'] },
  { id: 's17', lvl: 3, cat: 'vulnerab', t: 'Decir «no lo sé» sin justificarte', obj: 'Soltar parecer competente siempre.', s: ['Puedes preguntar «¿tú qué crees?».'] },
  { id: 's18', lvl: 3, cat: 'cierre', t: 'Un día entero sin repasar conversaciones', obj: 'Desconexión social.', s: ['Cierre de un minuto tras cada conversación.', 'Nombra el repaso si vuelve.'] },
  { id: 's19', lvl: 4, cat: 'opinion', t: 'Expresar un desacuerdo amable', obj: 'Sostener tu criterio.', s: ['«Yo lo veo distinto: …».', 'Sin atacar ni disculparte de más.'] },
  { id: 's20', lvl: 4, cat: 'grupo', t: 'Iniciar tú un tema en un grupo', obj: 'Tomar la iniciativa en grupo.', s: ['Una pregunta o comentario abierto.', 'Deja que otros sigan.'] },
  { id: 's21', lvl: 4, cat: 'vulnerab', t: 'Contar a alguien algo que te cuesta', obj: 'Conexión a través de la vulnerabilidad.', s: ['Sin dramatizar.', 'Sin pedir soluciones.'] },
  { id: 's22', lvl: 4, cat: 'iniciar', t: 'Pedir algo con alta probabilidad de un «no»', obj: 'Tolerancia al rechazo.', s: ['Pide con amabilidad.', '«Vale, gracias» si dicen que no.'] },
  { id: 's23', lvl: 4, cat: 'natural', t: 'Contar una anécdota sin saber si hará gracia', obj: 'Mostrar tu personalidad.', s: ['Cuéntala sin preámbulos.', 'No expliques el chiste.'] },
  { id: 's24', lvl: 4, cat: 'afectivo', t: 'Expresar interés a alguien que te atrae (una conversación o propuesta sencilla)', obj: 'Expresar sin garantía de respuesta.', s: ['El objetivo es expresar, no conseguir.', 'Respeta cualquier respuesta.'] },
  { id: 's25', lvl: 4, cat: 'afectivo', t: 'Expresar a tu pareja una preferencia o deseo con tus palabras', obj: 'Autenticidad en la intimidad.', s: ['Habla en primera persona.', 'Escucha la respuesta.'] },
  { id: 's26', lvl: 5, cat: 'iniciar', t: 'Iniciar conversación con un desconocido en un evento', obj: 'Espontaneidad máxima.', s: ['Comenta algo del contexto.', 'Termina cuando quieras.'] },
  { id: 's27', lvl: 5, cat: 'grupo', t: 'Unirte a un grupo de personas que ya están hablando', obj: 'Exposición a la posible indiferencia.', s: ['Acércate, escucha y aporta cuando encaje.'] },
  { id: 's28', lvl: 5, cat: 'opinion', t: 'Mantener tu opinión en una discusión sobre algo que te importa', obj: 'Autonomía bajo presión.', s: ['Escucha, responde con calma.', 'Cambia solo si te convencen.'] },
  { id: 's29', lvl: 5, cat: 'vulnerab', t: 'Hablar en público (presentación, micro abierto, intervención larga)', obj: 'Exposición a la evaluación grupal.', s: ['Prepara la estructura, no el texto.', 'Mira a varias personas.'] },
  { id: 's30', lvl: 5, cat: 'afectivo', t: 'Proponer una cita o plan a dos con alguien que te gusta', obj: 'Iniciativa afectiva.', s: ['Concreta día y plan.', 'Acepta la respuesta con naturalidad.'] },
];

export const RANDOM_QUESTIONS = [
  '¿Cuál es la última canción que no has podido dejar de escuchar?', '¿Qué harías con un día libre sin obligaciones?', '¿Qué opinas de las clases a primera hora?',
  '¿Qué comida te recuerda a tu infancia?', '¿Qué es algo que te parece sobrevalorado?', '¿Cuál ha sido el mejor concierto al que has ido?',
  '¿Qué aprenderías si tuvieras tiempo infinito?', '¿Qué serie recomendarías a cualquiera?', '¿Prefieres playa o montaña? ¿Por qué?',
  '¿Qué es lo más raro que has comido?', '¿Qué te hace reír siempre?', '¿Qué opinas de las redes sociales?',
  '¿Qué cambiarías de tu ciudad?', '¿Qué instrumento te gustaría tocar y no tocas?', '¿Cuál es tu plan ideal de domingo?',
  '¿Qué libro o película te cambió algo?', '¿Qué te parece más difícil de la universidad?', '¿A dónde viajarías mañana?',
  '¿Qué hacías de pequeño/a que ya no haces?', '¿Qué consejo darías a alguien que empieza la carrera?', '¿Qué es lo mejor que te ha pasado este mes?',
  '¿Qué opinas de trabajar en equipo?', '¿Cuál es tu estación favorita?', '¿Qué es algo que te da curiosidad últimamente?',
];

export const UNI_CHALLENGES = [
  { id: 'u1', lvl: 1, t: 'Empezar una tarea con un borrador «feo» de 10 minutos', obj: 'Romper la procrastinación perfeccionista.' },
  { id: 'u2', lvl: 1, t: 'Entregar un ejercicio sin revisarlo una tercera vez', obj: 'Tolerar la imperfección académica.' },
  { id: 'u3', lvl: 2, t: 'Preguntar una duda a un compañero/a', obj: 'Mostrar que no lo sabes todo.' },
  { id: 'u4', lvl: 2, t: 'Ir a una tutoría con una pregunta', obj: 'Pedir ayuda sin sentirlo como fracaso.' },
  { id: 'u5', lvl: 3, t: 'Preguntar al profesor/a al final de clase', obj: 'Exposición a la figura de autoridad.' },
  { id: 'u6', lvl: 3, t: 'Responder en clase con un «creo que…»', obj: 'Participar sin certeza absoluta.' },
  { id: 'u7', lvl: 4, t: 'Hacer una pregunta en clase delante de todos', obj: 'Ser escuchado/a por el grupo.' },
  { id: 'u8', lvl: 4, t: 'Compartir tu enfoque en un trabajo en grupo antes de que otros opinen', obj: 'Autonomía y criterio propio.' },
  { id: 'u9', lvl: 5, t: 'Presentar o exponer sin leer el texto completo', obj: 'Fluidez bajo evaluación.' },
];

export const MUSIC_CHALLENGES = [
  { id: 'm1', lvl: 1, t: 'Improvisar 2 minutos sin parar aunque falles', obj: 'Convertir el error en material.' },
  { id: 'm2', lvl: 1, t: 'Tocar solo con 3 notas durante 5 minutos', obj: 'Restricción creativa.' },
  { id: 'm3', lvl: 2, t: 'Crear un ritmo con lo que tengas a mano', obj: 'Creatividad sin instrumento «correcto».' },
  { id: 'm4', lvl: 2, t: 'Grabar una idea de 30 segundos y guardarla sin escucharla', obj: 'Producir sin juzgar.' },
  { id: 'm5', lvl: 3, t: 'Improvisar sobre una canción que no conoces', obj: 'Tolerar la incertidumbre musical.' },
  { id: 'm6', lvl: 3, t: 'Tocar con alguien en la misma habitación', obj: 'Ser escuchado/a sin presión.' },
  { id: 'm7', lvl: 4, t: 'Compartir una idea musical inacabada', obj: 'Mostrar proceso, no solo resultados.' },
  { id: 'm8', lvl: 4, t: 'Improvisar con otra persona (jam)', obj: 'Espontaneidad compartida.' },
  { id: 'm9', lvl: 5, t: 'Tocar en público (micro abierto, reunión, directo en redes)', obj: 'Exposición a la evaluación.' },
];

// Temas del módulo Mente: psicoeducación breve + herramientas recomendadas.
export const TOPICS = [
  { k: 'rumiacion', t: 'Rumiación mental', d: 'Darle vueltas a lo pasado buscando una respuesta que no llega. Parece pensar, pero no produce conclusiones nuevas y mantiene el malestar.', tools: ['defusion', 'preocupacion', 'mindfulness'], tip: 'Pregúntate: «¿estoy resolviendo algo o repitiendo?». Si repites, cambia de canal: atención a los sentidos o una acción concreta.' },
  { k: 'automaticos', t: 'Pensamientos automáticos negativos', d: 'Interpretaciones rápidas que aparecen solas y se sienten verdaderas. Son hipótesis, no hechos.', tools: ['pensamientos', 'distorsiones'], tip: 'Escribe el pensamiento y busca evidencia a favor y en contra, como un científico.' },
  { k: 'perfeccionismo', t: 'Perfeccionismo', d: 'Estándares rígidos ligados a tu valor personal. Suele generar procrastinación, ansiedad y menos disfrute.', tools: ['pensamientos', 'defusion'], tip: 'Define antes qué es «suficiente» y pon un límite de tiempo.' },
  { k: 'rechazo', t: 'Miedo al rechazo', d: 'Anticipar que te rechazarán y evitar exponerte. La evitación impide comprobar que puedes tolerarlo.', tools: ['social', 'aceptacion'], tip: 'Busca pequeños «no» deliberados: el malestar dura menos de lo que predices.' },
  { k: 'aprobacion', t: 'Necesidad de aprobación', d: 'Buscar la validación de otros para sentirte seguro/a. Alivia a corto plazo, pero refuerza la duda.', tools: ['decisiones', 'aceptacion'], tip: 'Escribe tu respuesta antes de preguntar. Distingue pedir información de pedir tranquilidad.' },
  { k: 'autoevaluacion', t: 'Autoevaluación constante', d: 'Observarte desde fuera mientras actúas. Consume la atención que necesitas para fluir.', tools: ['mindfulness', 'defusion'], tip: 'Lleva el 70 % de la atención al exterior: la otra persona, la tarea, los sentidos.' },
  { k: 'error', t: 'Miedo a equivocarme', d: 'Vivir los errores como amenazas a tu valor. Lleva a sobreprepararte o a no intentar.', tools: ['pensamientos', 'diario'], tip: 'Usa el protocolo de cierre de errores: qué aprendo, qué haré distinto, procesado.' },
  { k: 'control', t: 'Necesidad de control', d: 'Intentar controlar cómo te perciben y cómo saldrán las cosas. Lo no controlable genera ansiedad.', tools: ['problema', 'aceptacion'], tip: 'Divide: ¿qué depende de mí? Actúa sobre eso y practica soltar el resto.' },
  { k: 'incertidumbre', t: 'Tolerancia a la incertidumbre', d: 'Dificultad para actuar sin certeza. La búsqueda de certeza alimenta la rumiación y la consulta.', tools: ['problema', 'preocupacion', 'decisiones'], tip: 'Decide con información suficiente y tolera la duda posterior sin resolverla.' },
];

export const TOOLS = {
  pensamientos: { t: 'Registro de pensamientos', d: 'TCC: situación, emoción, pensamiento, distorsiones, evidencias y alternativa.', mod: 'mente' },
  defusion: { t: 'Defusión cognitiva', d: 'ACT: tomar distancia de un pensamiento sin discutirlo.', mod: 'mente' },
  mindfulness: { t: 'Atención plena', d: 'Temporizador con prácticas guiadas.', mod: 'mente' },
  aceptacion: { t: 'Aceptación emocional', d: 'ACT: observar, respirar, hacer espacio, permitir.', mod: 'mente' },
  problema: { t: '¿Real o hipotético?', d: 'Árbol de la preocupación y siguiente paso.', mod: 'mente' },
  preocupacion: { t: 'Preocupación pospuesta', d: 'Anota ahora, piensa a tu hora.', mod: 'mente' },
  distorsiones: { t: 'Distorsiones cognitivas', d: 'Catálogo y autodiagnóstico.', mod: 'mente' },
  decisiones: { t: 'Decisiones', d: 'Registro de decisiones y autonomía.', mod: 'autoestima' },
  fortalezas: { t: 'Fortalezas', d: 'Inventario con evidencias.', mod: 'autoestima' },
  social: { t: 'Retos sociales', d: 'Escalera progresiva y registro.', mod: 'social' },
  uni: { t: 'Universidad', d: 'Objetivos, sesiones y retos.', mod: 'uni' },
  musica: { t: 'Música', d: 'Sesiones, ideas e improvisación.', mod: 'musica' },
  diario: { t: 'Diario', d: 'Escritura libre con etiquetas.', mod: 'diario' },
  stats: { t: 'Estadísticas', d: 'Tu evolución con tus datos.', mod: 'stats' },
  eval: { t: 'Evaluación semanal', d: '7 escalas y preguntas abiertas.', mod: 'evals' },
  'eval-final': { t: 'Evaluación final', d: 'Comparación con la inicial.', mod: 'evals' },
  plan90: { t: 'Plan de 90 días', d: 'Mantenimiento.', mod: 'programa' },
  counters: { t: 'Contadores', d: 'Registro rápido en Inicio.', mod: 'inicio' },
};

export const JOURNAL_PROMPTS = [
  '¿Qué he sentido hoy?',
  '¿En qué momento he sobrepensado?',
  '¿Qué situación he gestionado mejor?',
  '¿Cuándo he actuado con espontaneidad?',
  '¿Dónde he buscado aprobación?',
  '¿Qué he hecho hoy por mí?',
  '¿Qué quiero mejorar mañana?',
];

export const MINDFUL_PRACTICES = [
  { k: 'resp', t: 'Respiración consciente', g: ['Siéntate cómodo/a y cierra los ojos si quieres.', 'Nota el aire entrando y saliendo.', 'Cuando te vayas, di «pensando» y vuelve a la respiración.', 'Cada vuelta cuenta: no hay que hacerlo bien.'] },
  { k: 'hojas', t: 'Hojas en el río', g: ['Imagina un río con hojas flotando.', 'Pon cada pensamiento sobre una hoja.', 'Déjala irse con la corriente, sin empujarla.', 'Si te subes a una hoja, vuelve a la orilla.'] },
  { k: 'cuerpo', t: 'Escaneo corporal', g: ['Lleva la atención a los pies.', 'Sube lentamente: piernas, cadera, abdomen, pecho.', 'Hombros, brazos, manos, cuello, cara.', 'Nota sensaciones sin cambiarlas ni juzgarlas.'] },
  { k: 'sentidos', t: '5-4-3-2-1', g: ['Nombra 5 cosas que ves.', '4 cosas que puedes tocar.', '3 cosas que oyes.', '2 cosas que hueles y 1 que saboreas.'] },
  { k: 'etiquetas', t: 'Etiquetado mental', g: ['Observa lo que aparece en tu mente.', 'Ponle una etiqueta: juzgando, planeando, recordando…', 'Suelta el contenido, quédate con la etiqueta.', 'Vuelve a la respiración.'] },
];

export const OBSTACLES = [
  { k: 'tiempo', t: 'Falta de tiempo', tip: 'Activa la carga ligera: solo ejercicio mental, reflexión y aprendizaje (unos 15 min). Los retos quedan opcionales.' },
  { k: 'energia', t: 'Poca energía', tip: 'Elige la actividad más corta del día y hazla. Cuenta igual. El descanso también es parte del proceso.' },
  { k: 'dificil', t: 'Los retos son demasiado difíciles', tip: 'Usa la «versión más suave» de cada reto. La exposición funciona mejor con ansiedad moderada (4-6), no máxima.' },
  { k: 'olvido', t: 'Se me olvida', tip: 'Ata la práctica a algo que ya haces (después del café, al llegar a casa). Haz el check-in a la misma hora.' },
  { k: 'sentido', t: 'No le veo sentido a algún ejercicio', tip: 'Lee la finalidad y relaciónala con tus valores del día 1. Si sigue sin encajar, sustitúyelo por una herramienta del módulo Mente que te sirva.' },
  { k: 'animo', t: 'Ánimo bajo', tip: 'Prioriza autocuidado, aceptación emocional y contacto con alguien de confianza. Si el ánimo bajo se mantiene, considera hablar con un profesional.' },
  { k: 'evitacion', t: 'Evito los retos por ansiedad', tip: 'Es normal. Baja un nivel en la escalera y registra la predicción antes: así el reto se convierte en un experimento.' },
];

// Ciclo rotatorio para días > 56 (fase de mantenimiento).
const M = (t, f, s, min, tool) => ({ t, f, s, min, tool });
export const MAINTENANCE = [
  { t: 'Mantenimiento · Atención', m: M('Atención plena (10 min)', 'Mantener entrenada la capacidad de volver al presente.', ['Elige una práctica en el temporizador.', 'Registra la sesión.'], 10, 'mindfulness'), p: M('Revisa tus hábitos núcleo', 'Comprobar si los estás manteniendo.', ['Abre tu plan de 90 días.', 'Marca los hábitos que mantienes y ajusta el resto.'], 5, 'plan90'), r: { lvl: 0, t: 'Reto social a tu nivel', f: 'Mantener la exposición.', s: ['Elige un reto de la escalera según tu nivel recomendado.', 'Registra ansiedad antes y después.'], min: 10, tool: 'social' }, q: '¿Qué señal de alerta he notado esta semana, si alguna?', l: 'Lo que mantiene mi progreso:' },
  { t: 'Mantenimiento · Pensamientos', m: M('Registro de pensamientos', 'Revisar un pensamiento que te ha enganchado.', ['Abre el registro y complétalo.'], 15, 'pensamientos'), p: M('Defusión', 'Tomar distancia de tu historia principal.', ['Usa la herramienta con el pensamiento más frecuente de la semana.'], 8, 'defusion'), r: { lvl: 0, t: 'Expresar una opinión', f: 'Seguir mostrando tu criterio.', s: ['Da tu opinión sin prepararla en una conversación.', 'Registra ansiedad antes y después.'], min: 5, tool: 'social' }, q: '¿Qué pensamiento he tratado como hecho esta semana?', l: 'Lo que he aprendido hoy:' },
  { t: 'Mantenimiento · Autonomía', m: M('Decisión con tu criterio', 'Seguir decidiendo con tu criterio.', ['Registra una decisión pendiente en Decisiones.', 'Escribe tu opinión antes de consultar.'], 10, 'decisiones'), p: M('Sin tranquilización', 'Medio día sin pedir tranquilidad.', ['Pide información si la necesitas, no tranquilidad.'], 5), r: { lvl: 0, t: 'Decir no o expresar desacuerdo', f: 'Asertividad.', s: ['Hazlo una vez hoy.', 'Registra ansiedad antes y después.'], min: 5, tool: 'social' }, q: '¿Dónde he buscado aprobación esta semana?', l: 'Una decisión que he tomado con mi criterio:' },
  { t: 'Mantenimiento · Autoestima', m: M('Diálogo de buen entrenador', 'Revisar el tono de tu diálogo interno.', ['Escribe una frase crítica de esta semana y su versión de buen entrenador.'], 8), p: M('Fortalezas', 'Añadir una evidencia nueva.', ['Abre Fortalezas y añade una evidencia de esta semana.'], 5, 'fortalezas'), r: { lvl: 0, t: 'Mostrar vulnerabilidad', f: 'Conexión auténtica.', s: ['Comparte algo que te cuesta con alguien de confianza.'], min: 10, tool: 'social' }, q: '¿Cómo me he tratado tras un fallo esta semana?', l: 'Lo que valoro de mí sin resultados:' },
  { t: 'Mantenimiento · Universidad', m: M('Objetivos de la semana', 'Mantener objetivos realistas.', ['Escribe 3 objetivos de acción en Universidad.'], 8, 'uni'), p: M('Sesión de borrador', 'Separar producir de corregir.', ['25 minutos en modo borrador.', 'Registra la sesión.'], 30, 'uni'), r: { lvl: 0, t: 'Participar en clase', f: 'Exposición académica.', s: ['Una pregunta o aportación.', 'Registra ansiedad antes y después.'], min: 5, tool: 'uni' }, q: '¿Dónde ha aparecido el perfeccionismo académico?', l: 'Lo que he aprendido estudiando:' },
  { t: 'Mantenimiento · Música', m: M('Restricción creativa', 'Crear sin juez.', ['Elige una restricción nueva.'], 3, 'musica'), p: M('Sesión de exploración', 'Crear sin evaluar.', ['20 minutos en modo exploración.', 'Registra una idea.'], 25, 'musica'), r: { lvl: 0, t: 'Compartir música', f: 'Mostrar proceso.', s: ['Comparte algo inacabado.'], min: 5, tool: 'musica' }, q: '¿Cómo ha sido mi relación con la música esta semana?', l: 'Una idea musical de hoy:' },
  { t: 'Mantenimiento · Revisión', m: M('Revisión semanal', 'Revisar tus datos.', ['Abre Estadísticas y mira la semana.'], 10, 'stats'), p: M('Evaluación semanal', 'Medir con la misma escala.', ['Completa la evaluación semanal.'], 10, 'eval'), r: { lvl: 0, t: 'Reto libre', f: 'Autonomía en la elección.', s: ['Elige un reto que te dé respeto.'], min: 10, tool: 'social' }, q: '¿Qué quiero mantener la próxima semana?', l: 'Mi aprendizaje de la semana:' },
];

export const SUPPORT_TEXT = {
  short: 'Esta aplicación es una herramienta de autoayuda basada en principios de TCC y ACT. No diagnostica ni sustituye la atención psicológica profesional.',
  crisis: 'Si en algún momento tienes pensamientos de hacerte daño o te sientes desbordado/a, contacta ya con ayuda: en España, línea 024 (atención a la conducta suicida, 24 h, gratuita) o 112 en emergencias. En otro país, tu número local de emergencias.',
  pro: 'Si el malestar se mantiene varias semanas, interfiere en tus estudios, relaciones o sueño, o sientes que no puedes con ello, considera pedir apoyo a un psicólogo/a. Muchas universidades tienen servicios de atención psicológica gratuitos para estudiantes.',
};
