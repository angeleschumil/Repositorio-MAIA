/* =========================================================
   historial.js — historial_reportes.html
   Uso por recurso, interacción por usuario e historial detallado,
   con filtros combinables (usuario + curso + formato + tipo + fechas).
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
  var PAGINA = 50;
  var limite = PAGINA;
  var ultimoDetalle = [];

  ui.initTabs("#h-tabs");

  /* ---------- Opciones de filtros ---------- */
  ui.fillSelect($("h-usuario"), db.get("usuarios").slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre); })
    .map(function (u) { return { value: u.id, label: u.nombre }; }), "Todos los usuarios");
  ui.fillSelect($("h-curso"), ui.cursoOptions(), "Todos los cursos");
  ui.fillSelect($("h-formato"), db.FORMATOS, "Todos los formatos");
  ui.fillSelect($("h-tipo"), Object.keys(db.TIPOS_ACTIVIDAD).map(function (k) { return { value: k, label: db.TIPOS_ACTIVIDAD[k] }; }), "Todas");

  ["h-usuario", "h-curso", "h-formato", "h-tipo", "h-desde", "h-hasta"].forEach(function (id) {
    $(id).addEventListener("change", function () { limite = PAGINA; render(); });
  });
  $("h-limpiar").addEventListener("click", function () {
    $("filtros").reset(); limite = PAGINA; render();
  });
  $("btn-mas").addEventListener("click", function () { limite += PAGINA; renderDetalle(); });

  function filtros() {
    return {
      usuario: $("h-usuario").value,
      curso: $("h-curso").value,
      formato: $("h-formato").value,
      tipo: $("h-tipo").value,
      desde: $("h-desde").value ? new Date($("h-desde").value + "T00:00:00") : null,
      hasta: $("h-hasta").value ? new Date($("h-hasta").value + "T23:59:59") : null
    };
  }

  /** Aplica todos los filtros de forma combinada (AND). */
  function actividadFiltrada(f) {
    var recursos = {};
    db.get("recursos").forEach(function (r) { recursos[r.id] = r; });
    var filtraRecurso = !!(f.curso || f.formato);
    return db.get("actividad").filter(function (a) {
      if (f.usuario && a.userId !== f.usuario) return false;
      if (f.tipo && a.tipo !== f.tipo) return false;
      var d = new Date(a.fecha);
      if (f.desde && d < f.desde) return false;
      if (f.hasta && d > f.hasta) return false;
      if (filtraRecurso) {
        var r = recursos[a.recursoId];
        if (!r) return false;
        if (f.curso && r.cursoId !== f.curso) return false;
        if (f.formato && r.formato !== f.formato) return false;
      }
      return true;
    }).sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
  }

  function contar(list, tipo) {
    return list.filter(function (a) { return a.tipo === tipo; }).length;
  }

  function salud(r, act) {
    var reportesPend = db.get("reportes").filter(function (x) { return x.recursoId === r.id && x.estado === "pendiente"; }).length;
    if (reportesPend) return '<span class="status status-mejoras">Con reportes</span>';
    if (!act.length) return '<span class="status status-inactivo">Sin uso</span>';
    return '<span class="status status-aprobado">Funcionando</span>';
  }

  var filasCSV = [];

  function render() {
    var f = filtros();
    var act = actividadFiltrada(f);
    var activos = Object.keys(act.reduce(function (m, a) { m[a.userId] = 1; return m; }, {})).length;

    var partes = [];
    if (f.usuario) partes.push("usuario: " + ui.userNombre(f.usuario));
    if (f.curso) partes.push("curso: " + ui.cursoNombre(f.curso));
    if (f.formato) partes.push("formato: " + f.formato);
    if (f.tipo) partes.push("interacción: " + db.TIPOS_ACTIVIDAD[f.tipo]);
    if (f.desde) partes.push("desde " + ui.fmtDate(f.desde.toISOString()));
    if (f.hasta) partes.push("hasta " + ui.fmtDate(f.hasta.toISOString()));
    $("h-resumen").textContent = act.length + " registros" + (partes.length ? " · Filtrando por " + partes.join(", ") : " · Sin filtros aplicados");

    $("h-kpis").innerHTML = [
      ["Registros", act.length],
      ["Usuarios con actividad", activos],
      ["Vistas", contar(act, "vista")],
      ["Aperturas", contar(act, "apertura")],
      ["Me gusta", contar(act, "like")],
      ["Comentarios", contar(act, "comentario")]
    ].map(function (k) {
      return '<div class="kpi"><div class="kpi-label">' + k[0] + '</div><div class="kpi-value">' + k[1] + "</div></div>";
    }).join("");

    renderPorRecurso(f, act);
    renderPorUsuario(f, act);
    ultimoDetalle = act;
    renderDetalle();
  }

  function renderPorRecurso(f, act) {
    var recursos = db.get("recursos").filter(function (r) {
      if (f.curso && r.cursoId !== f.curso) return false;
      if (f.formato && r.formato !== f.formato) return false;
      return true;
    });
    var filas = recursos.map(function (r) {
      var a = act.filter(function (x) { return x.recursoId === r.id; });
      return { r: r, a: a, total: a.length };
    }).filter(function (x) { return !f.usuario && !f.tipo ? true : x.total > 0; })
      .sort(function (x, y) { return y.total - x.total; });

    filasCSV = filas.map(function (x) {
      return [x.r.titulo, ui.cursoNombre(x.r.cursoId), x.r.grado, x.r.formato, contar(x.a, "vista"), contar(x.a, "apertura"), contar(x.a, "like"), contar(x.a, "comentario"), contar(x.a, "reporte")];
    });

    $("tbl-rec").innerHTML = filas.length ? filas.map(function (x) {
      var r = x.r, a = x.a;
      return "<tr>" +
        '<td><span class="strong">' + esc(r.titulo) + '</span><span class="sub">' + esc(r.tema) + "</span></td>" +
        "<td>" + esc(ui.cursoNombre(r.cursoId)) + '<span class="sub">' + esc(r.grado) + "</span></td>" +
        "<td>" + ui.formatBadge(r.formato) + "</td>" +
        '<td class="num">' + contar(a, "vista") + "</td>" +
        '<td class="num">' + contar(a, "apertura") + "</td>" +
        '<td class="num">' + contar(a, "like") + "</td>" +
        '<td class="num">' + contar(a, "comentario") + "</td>" +
        '<td class="num">' + contar(a, "reporte") + "</td>" +
        "<td>" + salud(r, a) + "</td>" +
        "<td class=\"nowrap\">" + (a[0] ? ui.fmtDateTime(a[0].fecha) : "—") + "</td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="10">' + ui.emptyState("Sin resultados", "Ningún recurso coincide con los filtros.") + "</td></tr>";
  }

  function renderPorUsuario(f, act) {
    var usuarios = db.get("usuarios").filter(function (u) { return !f.usuario || u.id === f.usuario; });
    var filas = usuarios.map(function (u) {
      var a = act.filter(function (x) { return x.userId === u.id; });
      return { u: u, a: a };
    }).filter(function (x) { return x.a.length > 0 || (!f.curso && !f.formato && !f.tipo); })
      .sort(function (x, y) { return y.a.length - x.a.length; });

    $("tbl-usr").innerHTML = filas.length ? filas.map(function (x) {
      var u = x.u, a = x.a;
      return "<tr>" +
        '<td><span class="strong">' + esc(u.nombre) + '</span><span class="sub">' + esc(u.correo) + "</span></td>" +
        "<td>" + ui.rolLabel(u.rol) + "</td>" +
        '<td class="num">' + contar(a, "sesion") + "</td>" +
        '<td class="num">' + contar(a, "vista") + "</td>" +
        '<td class="num">' + contar(a, "apertura") + "</td>" +
        '<td class="num">' + contar(a, "like") + "</td>" +
        '<td class="num">' + contar(a, "comentario") + "</td>" +
        '<td class="num">' + contar(a, "solicitud") + "</td>" +
        '<td class="num">' + contar(a, "reporte") + "</td>" +
        "<td class=\"nowrap\">" + (a[0] ? ui.fmtDateTime(a[0].fecha) : "—") + "</td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="10">' + ui.emptyState("Sin resultados", "Ningún usuario coincide con los filtros.") + "</td></tr>";
  }

  function renderDetalle() {
    var list = ultimoDetalle.slice(0, limite);
    $("tbl-det").innerHTML = list.length ? list.map(function (a) {
      var r = a.recursoId ? db.find("recursos", a.recursoId) : null;
      return "<tr>" +
        "<td class=\"nowrap\">" + ui.fmtDateTime(a.fecha) + "</td>" +
        '<td class="strong">' + esc(ui.userNombre(a.userId)) + "</td>" +
        "<td>" + esc(db.TIPOS_ACTIVIDAD[a.tipo] || a.tipo) + "</td>" +
        "<td>" + (r ? esc(r.titulo) : a.recursoId ? '<span class="muted">Recurso eliminado</span>' : "—") + "</td>" +
        "<td>" + (r ? esc(ui.cursoNombre(r.cursoId)) : "—") + "</td>" +
        "<td>" + (r ? ui.formatBadge(r.formato) : "—") + "</td>" +
        '<td class="muted">' + esc(a.detalle || "") + "</td>" +
      "</tr>";
    }).join("") : '<tr><td colspan="7">' + ui.emptyState("Sin registros", "No hay actividad con estos filtros.") + "</td></tr>";
    $("btn-mas").hidden = ultimoDetalle.length <= limite;
  }

  /* ---------- Exportación CSV (uso por recurso + historial filtrado) ---------- */
  $("btn-csv").addEventListener("click", function () {
    var q = function (v) { return '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"'; };
    var lines = [["Recurso", "Curso", "Grado", "Formato", "Vistas", "Aperturas", "Me gusta", "Comentarios", "Reportes"].map(q).join(",")];
    filasCSV.forEach(function (row) { lines.push(row.map(q).join(",")); });
    lines.push("");
    lines.push(["Fecha", "Usuario", "Interacción", "Recurso", "Detalle"].map(q).join(","));
    ultimoDetalle.forEach(function (a) {
      var r = a.recursoId ? db.find("recursos", a.recursoId) : null;
      lines.push([ui.fmtDateTime(a.fecha), ui.userNombre(a.userId), db.TIPOS_ACTIVIDAD[a.tipo] || a.tipo, r ? r.titulo : "", a.detalle].map(q).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "historial_reportes_" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    ui.toast("Archivo CSV descargado.");
  });

  render();
})();
