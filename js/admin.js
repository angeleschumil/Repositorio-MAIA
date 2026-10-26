/* =========================================================
   admin.js — admin.html
   Añadir/eliminar recursos, añadir/eliminar cursos y reportes de uso.
   Acceso: solo admin.
   ========================================================= */
(function () {
  "use strict";
  var db = App.db, ui = App.ui, auth = App.auth;

  var user = auth.require(["admin"]);
  if (!user) return;
  ui.renderHeader(user);

  var esc = ui.esc;
  var $ = function (id) { return document.getElementById(id); };

  ui.initTabs("#admin-tabs");

  function refrescarSelects() {
    ui.fillSelect($("r-grado"), db.GRADOS, "Selecciona");
    ui.fillSelect($("r-curso"), ui.cursoOptions(), "Selecciona");
    ui.fillSelect($("r-formato"), db.FORMATOS, "Selecciona");
  }

  function contadores() {
    var pend = db.get("solicitudes").filter(function (s) { return s.estado === "en_proceso"; }).length;
    $("pend-sol").textContent = pend ? "(" + pend + " en proceso)" : "";
    var rep = db.get("reportes").filter(function (r) { return r.estado === "pendiente"; }).length;
    $("count-rep").textContent = rep || "";
    $("count-rep").hidden = !rep;
  }

  /* =============== RECURSOS =============== */
  function renderRecursos() {
    var q = $("rec-buscar").value.trim().toLowerCase();
    var list = db.get("recursos").slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    $("rec-total").textContent = list.length + " recursos en el repositorio";
    if (q) list = list.filter(function (r) { return (r.titulo + " " + r.tema).toLowerCase().indexOf(q) > -1; });
    if (!list.length) {
      $("tbl-recursos").innerHTML = '<tr><td colspan="6">' + ui.emptyState("Sin recursos", "Añade el primero con el formulario.") + "</td></tr>";
      return;
    }
    $("tbl-recursos").innerHTML = list.map(function (r) {
      return "<tr>" +
        '<td><span class="strong">' + esc(r.titulo) + '</span><span class="sub">' + esc(r.tema) + " · " + ui.fmtDate(r.fecha) + "</span></td>" +
        "<td>" + esc(ui.cursoNombre(r.cursoId)) + '<span class="sub">' + esc(r.grado) + "</span></td>" +
        "<td>" + ui.formatBadge(r.formato) + "</td>" +
        '<td class="num">' + (r.likes || []).length + "</td>" +
        '<td class="num">' + (r.vistas || 0) + "</td>" +
        '<td class="text-right"><button class="btn btn-danger btn-sm" data-del-rec="' + esc(r.id) + '">Eliminar</button></td>' +
      "</tr>";
    }).join("");
  }

  $("rec-buscar").addEventListener("input", renderRecursos);

  $("tbl-recursos").addEventListener("click", function (e) {
    var b = e.target.closest("[data-del-rec]");
    if (!b) return;
    var r = db.find("recursos", b.getAttribute("data-del-rec"));
    if (!r || !confirm('¿Eliminar "' + r.titulo + '" del repositorio? Se perderán sus comentarios y me gusta.')) return;
    db.remove("recursos", r.id);
    ui.toast("Recurso eliminado.");
    renderRecursos(); renderCursos(); renderReportes();
  });

  $("form-recurso").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("r-error");
    err.textContent = "";
    var datos = {
      titulo: $("r-titulo").value.trim(),
      descripcion: $("r-desc").value.trim(),
      grado: $("r-grado").value,
      cursoId: $("r-curso").value,
      tema: $("r-tema").value.trim(),
      formato: $("r-formato").value,
      url: $("r-url").value.trim()
    };
    var faltan = ["titulo", "descripcion", "grado", "cursoId", "tema", "formato"].filter(function (k) { return !datos[k]; });
    if (faltan.length) { err.textContent = "Completa todos los campos obligatorios (*)."; return; }
    var file = $("r-archivo").files[0];
    if (!datos.url && !file) { err.textContent = "Agrega un enlace o adjunta un archivo."; return; }
    if (datos.url && !ui.isValidUrl(datos.url)) { err.textContent = "El enlace debe empezar con http:// o https://"; return; }

    ui.readFileAsDataURL(file, 1.5).then(function (archivo) {
      var nuevo = Object.assign(datos, { archivo: archivo, autorId: user.id, likes: [], comentarios: [], vistas: 0 });
      if (!db.add("recursos", nuevo)) { err.textContent = "No se pudo guardar. Intenta con un enlace."; return; }
      e.target.reset();
      refrescarSelects();
      ui.toast("Recurso publicado en el catálogo.");
      renderRecursos(); renderCursos();
    }).catch(function (ex) { err.textContent = ex.message; });
  });

  /* =============== CURSOS =============== */
  function renderCursos() {
    var recursos = db.get("recursos");
    var list = db.get("cursos").slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
    $("cur-total").textContent = list.length + " cursos activos";
    if (!list.length) {
      $("tbl-cursos").innerHTML = '<tr><td colspan="4">' + ui.emptyState("Sin cursos", "Agrega un curso para organizar el catálogo.") + "</td></tr>";
      return;
    }
    $("tbl-cursos").innerHTML = list.map(function (c) {
      var n = recursos.filter(function (r) { return r.cursoId === c.id; }).length;
      return "<tr>" +
        '<td><span class="strong">' + esc(c.nombre) + '</span><span class="sub">' + esc(c.descripcion || "—") + "</span></td>" +
        '<td class="num">' + n + "</td>" +
        "<td class=\"nowrap\">" + ui.fmtDate(c.fecha) + "</td>" +
        '<td class="text-right"><button class="btn btn-danger btn-sm" data-del-cur="' + esc(c.id) + '">Eliminar</button></td>' +
      "</tr>";
    }).join("");
  }

  $("form-curso").addEventListener("submit", function (e) {
    e.preventDefault();
    var nombre = $("c-nombre").value.trim();
    $("c-error").textContent = "";
    if (!nombre) { $("c-error").textContent = "Escribe el nombre del curso."; return; }
    var existe = db.get("cursos").some(function (c) { return c.nombre.toLowerCase() === nombre.toLowerCase(); });
    if (existe) { $("c-error").textContent = "Ya existe un curso con ese nombre."; return; }
    db.add("cursos", { nombre: nombre, descripcion: $("c-desc").value.trim() });
    e.target.reset();
    ui.toast("Curso agregado.");
    renderCursos(); refrescarSelects();
  });

  $("tbl-cursos").addEventListener("click", function (e) {
    var b = e.target.closest("[data-del-cur]");
    if (!b) return;
    var c = db.find("cursos", b.getAttribute("data-del-cur"));
    var n = db.get("recursos").filter(function (r) { return r.cursoId === c.id; }).length;
    var msg = n
      ? 'El curso "' + c.nombre + '" tiene ' + n + " recurso(s). Si lo eliminas, quedarán como \"Sin curso asignado\". ¿Continuar?"
      : '¿Eliminar el curso "' + c.nombre + '"?';
    if (!confirm(msg)) return;
    db.remove("cursos", c.id);
    db.set("recursos", db.get("recursos").map(function (r) { if (r.cursoId === c.id) r.cursoId = null; return r; }));
    ui.toast("Curso eliminado.");
    renderCursos(); renderRecursos(); refrescarSelects();
  });

  /* =============== REPORTES DE USO =============== */
  function barras(items, max) {
    if (!items.length) return ui.emptyState("Sin datos", "Aún no hay interacciones registradas.");
    return items.map(function (it) {
      var pct = max ? Math.round((it.valor / max) * 100) : 0;
      return '<div class="bar-row"><span title="' + esc(it.label) + '" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(it.label) + "</span>" +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div><span class="num">' + it.valor + "</span></div>";
    }).join("");
  }

  function renderReportes() {
    var act = db.get("actividad");
    var recursos = db.get("recursos");
    var usuarios = db.get("usuarios");
    var hace30 = new Date(); hace30.setDate(hace30.getDate() - 30);
    var activos = {};
    act.forEach(function (a) { if (new Date(a.fecha) >= hace30) activos[a.userId] = true; });
    var cuenta = function (t) { return act.filter(function (a) { return a.tipo === t; }).length; };

    $("kpis").innerHTML = [
      ["Recursos", recursos.length],
      ["Usuarios activos (30 días)", Object.keys(activos).length + " / " + usuarios.length],
      ["Vistas", cuenta("vista")],
      ["Aperturas", cuenta("apertura")],
      ["Me gusta", recursos.reduce(function (s, r) { return s + (r.likes || []).length; }, 0)],
      ["Comentarios", recursos.reduce(function (s, r) { return s + (r.comentarios || []).length; }, 0)]
    ].map(function (k) {
      return '<div class="kpi"><div class="kpi-label">' + esc(k[0]) + '</div><div class="kpi-value">' + esc(k[1]) + "</div></div>";
    }).join("");

    var interacciones = ["vista", "apertura", "like", "comentario"];
    var porRecurso = recursos.map(function (r) {
      return { label: r.titulo, valor: act.filter(function (a) { return a.recursoId === r.id && interacciones.indexOf(a.tipo) > -1; }).length };
    }).sort(function (a, b) { return b.valor - a.valor; }).slice(0, 6);
    $("top-recursos").innerHTML = barras(porRecurso, porRecurso.length ? porRecurso[0].valor : 0);

    var porFormato = db.FORMATOS.map(function (f) {
      var ids = recursos.filter(function (r) { return r.formato === f; }).map(function (r) { return r.id; });
      return { label: f, valor: act.filter(function (a) { return ids.indexOf(a.recursoId) > -1 && interacciones.indexOf(a.tipo) > -1; }).length };
    }).sort(function (a, b) { return b.valor - a.valor; });
    var maxF = Math.max.apply(null, porFormato.map(function (x) { return x.valor; }).concat([0]));
    $("uso-formato").innerHTML = barras(porFormato, maxF);

    var filtro = $("rep-filtro").value;
    var reps = db.get("reportes").filter(function (r) { return !filtro || r.estado === filtro; })
      .sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    $("lista-reportes").innerHTML = reps.length ? reps.map(function (r) {
      var rec = db.find("recursos", r.recursoId);
      return '<article class="list-item"><div class="list-item-head"><div>' +
        "<h3>" + esc(r.motivo) + "</h3>" +
        '<div class="meta">' + esc(rec ? rec.titulo : "Recurso eliminado") + " · " + esc(ui.userNombre(r.userId)) + " · " + ui.fmtDateTime(r.fecha) + "</div>" +
        "</div>" + '<span class="status status-' + esc(r.estado) + '">' + (r.estado === "pendiente" ? "Pendiente" : "Resuelto") + "</span></div>" +
        (r.detalle ? '<p class="mb-0">' + esc(r.detalle) + "</p>" : "") +
        '<div class="btn-row actions">' +
          (r.estado === "pendiente" ? '<button class="btn btn-secondary btn-sm" data-resolver="' + esc(r.id) + '">Marcar como resuelto</button>' : "") +
          '<button class="btn btn-ghost btn-sm" data-del-rep="' + esc(r.id) + '">Eliminar</button>' +
        "</div></article>";
    }).join("") : ui.emptyState("No hay reportes", "Todo en orden por ahora.");
    contadores();
  }

  $("rep-filtro").addEventListener("change", renderReportes);
  $("lista-reportes").addEventListener("click", function (e) {
    var res = e.target.closest("[data-resolver]");
    var del = e.target.closest("[data-del-rep]");
    if (res) { db.update("reportes", res.getAttribute("data-resolver"), { estado: "resuelto" }); ui.toast("Reporte marcado como resuelto."); }
    if (del && confirm("¿Eliminar este reporte?")) { db.remove("reportes", del.getAttribute("data-del-rep")); }
    renderReportes();
  });

  refrescarSelects();
  renderRecursos();
  renderCursos();
  renderReportes();
})();
