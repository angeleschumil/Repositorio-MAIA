/* =========================================================
   storage.js — Capa de datos (localStorage)
   Repositorio Académico · ONG
   Expone: window.App.db
   ========================================================= */
(function () {
  "use strict";
  window.App = window.App || {};

  var VERSION = "1.0.0";
  var KEYS = {
    usuarios: "rep_usuarios",
    cursos: "rep_cursos",
    recursos: "rep_recursos",
    solicitudes: "rep_solicitudes",
    actividad: "rep_actividad",
    reportes: "rep_reportes",
    sesion: "rep_sesion",
    version: "rep_version"
  };

  var GRADOS = [
    "Primero Básico",
    "Segundo Básico",
    "Tercero Básico",
    "Cuarto Bachillerato",
    "Quinto Bachillerato"
  ];

  var FORMATOS = ["PDF", "Video", "Presentación", "Documento", "Imagen", "Enlace web", "Audio"];

  var TIPOS_ACTIVIDAD = {
    sesion: "Inicio de sesión",
    vista: "Vista de recurso",
    apertura: "Apertura / descarga",
    like: "Me gusta",
    quitar_like: "Quitó me gusta",
    comentario: "Comentario",
    reporte: "Reporte de problema",
    solicitud: "Solicitud de recurso"
  };

  var ESTADOS_SOLICITUD = {
    en_proceso: "En proceso",
    aprobado: "Aprobado",
    mejoras: "Requiere mejoras"
  };

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      if (window.App.ui) {
        window.App.ui.toast("El almacenamiento del navegador está lleno. Usa enlaces en lugar de archivos pesados.", "error");
      }
      return false;
    }
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function now() {
    return new Date().toISOString();
  }

  /* ---------- CRUD genérico ---------- */
  function get(col) {
    return read(KEYS[col], []);
  }
  function set(col, arr) {
    return write(KEYS[col], arr);
  }
  function find(col, id) {
    return get(col).filter(function (x) { return x.id === id; })[0] || null;
  }
  function add(col, item) {
    var arr = get(col);
    item.id = item.id || uid(col.slice(0, 3));
    item.fecha = item.fecha || now();
    arr.push(item);
    return set(col, arr) ? item : null;
  }
  function update(col, id, patch) {
    var arr = get(col);
    var updated = null;
    arr = arr.map(function (x) {
      if (x.id === id) {
        updated = Object.assign({}, x, patch);
        return updated;
      }
      return x;
    });
    set(col, arr);
    return updated;
  }
  function remove(col, id) {
    set(col, get(col).filter(function (x) { return x.id !== id; }));
  }

  /* ---------- Registro de actividad ---------- */
  function log(tipo, recursoId, detalle) {
    var ses = read(KEYS.sesion, null);
    if (!ses) return;
    var arr = get("actividad");
    arr.push({
      id: uid("act"),
      userId: ses.userId,
      recursoId: recursoId || null,
      tipo: tipo,
      detalle: detalle || "",
      fecha: now()
    });
    set("actividad", arr);
  }

  /* ---------- Datos iniciales de demostración ---------- */
  function seed() {
    if (read(KEYS.version, null) === VERSION) return;

    // PRNG determinista para que la demo sea estable
    var s = 42;
    function rnd() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
    function daysAgo(d, h) {
      var dt = new Date();
      dt.setDate(dt.getDate() - d);
      dt.setHours(h || 9, Math.floor(rnd() * 59), 0, 0);
      return dt.toISOString();
    }

    var usuarios = [
      { id: "usr_admin", nombre: "Gabriela Morales Cux", correo: "admin@ong.org", password: "admin123", rol: "admin", activo: true, fecha: daysAgo(90) },
      { id: "usr_ana", nombre: "Ana Lucía López Tzoc", correo: "ana.lopez@ong.org", password: "educa123", rol: "educador", activo: true, fecha: daysAgo(80) },
      { id: "usr_carlos", nombre: "Carlos Xum Ajú", correo: "carlos.xum@ong.org", password: "educa123", rol: "educador", activo: true, fecha: daysAgo(70) },
      { id: "usr_marta", nombre: "Marta Ixchel Pérez Chumil", correo: "marta.perez@ong.org", password: "educa123", rol: "educador", activo: true, fecha: daysAgo(40) }
    ];

    var cursos = [
      { id: "cur_mat", nombre: "Matemáticas", descripcion: "Aritmética, álgebra, geometría y estadística.", fecha: daysAgo(90) },
      { id: "cur_com", nombre: "Comunicación y Lenguaje", descripcion: "Lectura, escritura y expresión oral.", fecha: daysAgo(90) },
      { id: "cur_cie", nombre: "Ciencias Naturales", descripcion: "Biología, química y física básica.", fecha: daysAgo(90) },
      { id: "cur_soc", nombre: "Ciencias Sociales", descripcion: "Historia, geografía y ciudadanía.", fecha: daysAgo(90) },
      { id: "cur_lid", nombre: "Liderazgo y Emprendimiento", descripcion: "Habilidades para la vida y proyectos comunitarios.", fecha: daysAgo(85) },
      { id: "cur_tec", nombre: "Tecnología", descripcion: "Alfabetización digital y pensamiento computacional.", fecha: daysAgo(60) }
    ];

    var recursos = [
      { id: "rec_1", titulo: "Guía de fracciones con material concreto", descripcion: "Actividades paso a paso para comprender fracciones usando objetos cotidianos del aula.", grado: "Primero Básico", cursoId: "cur_mat", tema: "Fracciones", formato: "PDF", url: "https://es.khanacademy.org/math/arithmetic/fraction-arithmetic" },
      { id: "rec_2", titulo: "Ecuaciones lineales explicadas", descripcion: "Video corto que explica cómo resolver ecuaciones de primer grado con ejemplos de la vida diaria.", grado: "Segundo Básico", cursoId: "cur_mat", tema: "Álgebra", formato: "Video", url: "https://es.khanacademy.org/math/algebra" },
      { id: "rec_3", titulo: "Comprensión lectora: textos narrativos", descripcion: "Lecturas breves con preguntas literales, inferenciales y críticas.", grado: "Primero Básico", cursoId: "cur_com", tema: "Comprensión lectora", formato: "Documento", url: "https://www.cervantesvirtual.com/" },
      { id: "rec_4", titulo: "La célula y sus partes", descripcion: "Presentación ilustrada sobre la célula animal y vegetal con actividad de cierre.", grado: "Segundo Básico", cursoId: "cur_cie", tema: "Biología celular", formato: "Presentación", url: "https://es.khanacademy.org/science/biology" },
      { id: "rec_5", titulo: "Mapa de regiones de Guatemala", descripcion: "Mapa imprimible con las regiones, departamentos y principales recursos naturales.", grado: "Tercero Básico", cursoId: "cur_soc", tema: "Geografía de Guatemala", formato: "Imagen", url: "https://es.wikipedia.org/wiki/Departamentos_de_Guatemala" },
      { id: "rec_6", titulo: "Proyecto de vida: mi plan a 5 años", descripcion: "Plantilla y guía de facilitación para que las estudiantes diseñen su proyecto de vida.", grado: "Cuarto Bachillerato", cursoId: "cur_lid", tema: "Proyecto de vida", formato: "PDF", url: "https://www.maiaimpact.org/" },
      { id: "rec_7", titulo: "Introducción al pensamiento computacional", descripcion: "Actividades desconectadas y en línea para aprender secuencias, bucles y condicionales.", grado: "Tercero Básico", cursoId: "cur_tec", tema: "Programación", formato: "Enlace web", url: "https://code.org/" },
      { id: "rec_8", titulo: "Podcast: mujeres que transforman comunidades", descripcion: "Episodios con historias de lideresas guatemaltecas para discusión en clase.", grado: "Quinto Bachillerato", cursoId: "cur_lid", tema: "Liderazgo femenino", formato: "Audio", url: "https://www.maiaimpact.org/" },
      { id: "rec_9", titulo: "Estadística básica con datos de mi comunidad", descripcion: "Proyecto para recolectar, organizar y graficar datos reales del entorno.", grado: "Cuarto Bachillerato", cursoId: "cur_mat", tema: "Estadística", formato: "Presentación", url: "https://es.khanacademy.org/math/statistics-probability" }
    ];

    var educadores = ["usr_ana", "usr_carlos", "usr_marta"];
    var frases = [
      "Lo usé con mi grupo y funcionó muy bien.",
      "Muy claro, gracias por compartir.",
      "Sugiero agregar más ejercicios de práctica.",
      "Excelente para iniciar la unidad.",
      "Las estudiantes se motivaron mucho con esta actividad."
    ];
    var actividad = [];

    // Inicios de sesión
    usuarios.forEach(function (u) {
      for (var i = 0; i < 6; i++) {
        actividad.push({ id: uid("act"), userId: u.id, recursoId: null, tipo: "sesion", detalle: "", fecha: daysAgo(Math.floor(rnd() * 30), 8) });
      }
    });

    recursos.forEach(function (r, idx) {
      r.autorId = "usr_admin";
      r.fecha = daysAgo(60 - idx * 5);
      r.likes = [];
      r.comentarios = [];
      r.vistas = 0;
      r.archivo = null;

      educadores.forEach(function (uId) {
        var vistas = Math.floor(rnd() * 5);
        for (var v = 0; v < vistas; v++) {
          r.vistas++;
          actividad.push({ id: uid("act"), userId: uId, recursoId: r.id, tipo: "vista", detalle: "", fecha: daysAgo(Math.floor(rnd() * 30), 10) });
          if (rnd() > 0.5) {
            actividad.push({ id: uid("act"), userId: uId, recursoId: r.id, tipo: "apertura", detalle: "", fecha: daysAgo(Math.floor(rnd() * 30), 11) });
          }
        }
        if (vistas > 0 && rnd() > 0.35) {
          r.likes.push(uId);
          actividad.push({ id: uid("act"), userId: uId, recursoId: r.id, tipo: "like", detalle: "", fecha: daysAgo(Math.floor(rnd() * 25), 12) });
        }
        if (vistas > 1 && rnd() > 0.55) {
          var texto = frases[Math.floor(rnd() * frases.length)];
          var f = daysAgo(Math.floor(rnd() * 20), 14);
          r.comentarios.push({ id: uid("com"), userId: uId, texto: texto, fecha: f });
          actividad.push({ id: uid("act"), userId: uId, recursoId: r.id, tipo: "comentario", detalle: texto, fecha: f });
        }
      });
    });

    var solicitudes = [
      { id: "sol_1", userId: "usr_ana", titulo: "Banco de problemas de geometría", descripcion: "Colección de 40 problemas contextualizados con solucionario.", justificacion: "Faltan recursos de geometría para Segundo Básico.", grado: "Segundo Básico", cursoId: "cur_mat", tema: "Geometría", formato: "PDF", url: "https://es.khanacademy.org/math/geometry", estado: "en_proceso", observaciones: "", fecha: daysAgo(3), recursoId: null },
      { id: "sol_2", userId: "usr_carlos", titulo: "Video: ciclo del agua", descripcion: "Animación de 6 minutos en español con subtítulos.", justificacion: "Apoya la unidad de ecosistemas.", grado: "Primero Básico", cursoId: "cur_cie", tema: "Ecosistemas", formato: "Video", url: "https://www.youtube.com/", estado: "mejoras", observaciones: "Agregar una guía de preguntas para después del video.", fecha: daysAgo(8), recursoId: null },
      { id: "sol_3", userId: "usr_ana", titulo: "Estadística básica con datos de mi comunidad", descripcion: "Proyecto para recolectar, organizar y graficar datos reales del entorno.", justificacion: "Conecta matemática con la comunidad.", grado: "Cuarto Bachillerato", cursoId: "cur_mat", tema: "Estadística", formato: "Presentación", url: "https://es.khanacademy.org/math/statistics-probability", estado: "aprobado", observaciones: "¡Excelente aporte! Publicado en el catálogo.", fecha: daysAgo(20), recursoId: "rec_9" }
    ];
    solicitudes.forEach(function (sol) {
      actividad.push({ id: uid("act"), userId: sol.userId, recursoId: sol.recursoId, tipo: "solicitud", detalle: sol.titulo, fecha: sol.fecha });
    });

    var reportes = [
      { id: "rep_1", userId: "usr_marta", recursoId: "rec_3", motivo: "Enlace roto", detalle: "El enlace abre la página principal y no el documento.", estado: "pendiente", fecha: daysAgo(2) }
    ];
    actividad.push({ id: uid("act"), userId: "usr_marta", recursoId: "rec_3", tipo: "reporte", detalle: "Enlace roto", fecha: daysAgo(2) });

    actividad.sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; });

    write(KEYS.usuarios, usuarios);
    write(KEYS.cursos, cursos);
    write(KEYS.recursos, recursos);
    write(KEYS.solicitudes, solicitudes);
    write(KEYS.actividad, actividad);
    write(KEYS.reportes, reportes);
    write(KEYS.version, VERSION);
  }

  function reset() {
    Object.keys(KEYS).forEach(function (k) { localStorage.removeItem(KEYS[k]); });
    seed();
  }

  window.App.db = {
    KEYS: KEYS,
    GRADOS: GRADOS,
    FORMATOS: FORMATOS,
    TIPOS_ACTIVIDAD: TIPOS_ACTIVIDAD,
    ESTADOS_SOLICITUD: ESTADOS_SOLICITUD,
    read: read,
    write: write,
    uid: uid,
    now: now,
    get: get,
    set: set,
    find: find,
    add: add,
    update: update,
    remove: remove,
    log: log,
    seed: seed,
    reset: reset
  };

  seed();
})();
