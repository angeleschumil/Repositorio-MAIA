/* =========================================================
   recurso.js — recurso.html
   Catálogo con buscador, filtros, me gusta, comentarios y reportes.
   Acceso: educador y admin.
   ========================================================= */
(function () {
  "use strict";
  var db = App.db, ui = App.ui, auth = App.auth;

  var user = auth.require(["educador", "admin"]);
  if (!user) return;
  ui.renderHeader(user);

  var esc = ui.esc;
  var $ = function (id) { return document.getElementById(id); };
  var abierto = null; // id del recurso abierto en el modal

  /* ---------- Identificación del usuario ---------- */
  var misLikes = db.get("recursos").filter(function (r) { return (r.likes || []).indexOf(user.id) > -1; }).length;
  $("identity").innerHTML =
    '<span class="avatar">' + esc(ui.initials(user.nombre)) + "</span>" +
    "<div><p>Sesión iniciada como " + ui.rolLabel(user.rol) + "</p>" +
    "<h1>Hola, " + esc(user.nombre.split(" ")[0]) + "</h1>" +
    "<p>" + esc(user.correo) + " · " + misLikes + " recursos marcados con me gusta</p></div>";

  if (user.rol === "admin") $("link-proponer").textContent = "Revisar solicitudes";

  /* ---------- Filtros ---------- */
  ui.fillSelect($("f-grado"), db.GRADOS, "Todos los grados");
  ui.fillSelect($("f-curso"), ui.cursoOptions(), "Todos los cursos");
  ui.fillSelect($("f-formato"), db.FORMATOS, "Todos los formatos");

  ["q", "f-grado", "f-curso", "f-formato", "f-orden"].forEach(function (id) {
    $(id).addEventListener(id === "q" ? "input" : "change", render);
  });
  $("btn-clear").addEventListener("click", function () {
    $("q").value = ""; $("f-grado").value = ""; $("f-curso").value = ""; $("f-formato").value = ""; $("f-orden").value = "recientes";
    render();
  });

  function normalizar(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function filtrar() {
    var q = normalizar($("q").value.trim());
    var g = $("f-grado").value, c = $("f-curso").value, f = $("f-formato").value, o = $("f-orden").value;
    var list = db.get("recursos").filter(function (r) {
      if (g && r.grado !== g) return false;
      if (c && r.cursoId !== c) return false;
      if (f && r.formato !== f) return false;
      if (q) {
        var hay = normalizar([r.titulo, r.descripcion, r.tema, ui.cursoNombre(r.cursoId), r.grado].join(" "));
        return q.split(/\s+/).every(function (w) { return hay.indexOf(w) > -1; });
      }
      return true;
    });
    list.sort(function (a, b) {
      if (o === "gustados") return (b.likes || []).length - (a.likes || []).length;
      if (o === "vistos") return (b.vistas || 0) - (a.vistas || 0);
      if (o === "az") return a.titulo.localeCompare(b.titulo);
      return a.fecha < b.fecha ? 1 : -1;
    });
    return list;
  }

  function render() {
    var list = filtrar();
    $("results-count").textContent = list.length + (list.length === 1 ? " recurso encontrado" : " recursos encontrados");
    if (!list.length) {
      $("catalog").innerHTML = '<div style="grid-column:1/-1">' + ui.emptyState("Sin resultados", "Prueba con otra palabra o quita algún filtro.") + "</div>";
      return;
    }
    $("catalog").innerHTML = list.map(function (r) {
      var liked = (r.likes || []).indexOf(user.id) > -1;
      return '<article class="card">' +
        '<div class="card-top">' + ui.formatBadge(r.formato) + '<small>' + ui.fmtDate(r.fecha) + "</small></div>" +
        "<h3>" + esc(r.titulo) + "</h3>" +
        "<p>" + esc(r.descripcion) + "</p>" +
        '<div class="card-meta"><span class="chip">' + esc(r.grado) + '</span><span class="chip">' + esc(ui.cursoNombre(r.cursoId)) + '</span><span class="chip">' + esc(r.tema) + "</span></div>" +
        '<div class="card-foot">' +
          '<div class="stats-inline">' +
            '<span class="' + (liked ? "liked" : "") + '" title="Me gusta">♥ ' + (r.likes || []).length + "</span>" +
            '<span title="Comentarios">' + (r.comentarios || []).length + " coment.</span>" +
            '<span title="Vistas">' + (r.vistas || 0) + " vistas</span>" +
          "</div>" +
          '<button type="button" class="btn btn-secondary btn-sm" data-ver="' + esc(r.id) + '">Ver recurso</button>' +
        "</div>" +
      "</article>";
    }).join("");
  }

  $("catalog").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-ver]");
    if (btn) abrirDetalle(btn.getAttribute("data-ver"), true);
  });

  /* ---------- Detalle e interacción ---------- */
  function abrirDetalle(id, contarVista) {
    var r = db.find("recursos", id);
    if (!r) return;
    abierto = id;
    if (contarVista) {
      r = db.update("recursos", id, { vistas: (r.vistas || 0) + 1 });
      db.log("vista", id);
    }
    $("det-formato").innerHTML = ui.formatBadge(r.formato);
    $("det-titulo").textContent = r.titulo;
    $("det-descripcion").textContent = r.descripcion;
    $("det-meta").innerHTML =
      "<div><dt>Grado</dt><dd>" + esc(r.grado) + "</dd></div>" +
      "<div><dt>Curso</dt><dd>" + esc(ui.cursoNombre(r.cursoId)) + "</dd></div>" +
      "<div><dt>Tema</dt><dd>" + esc(r.tema) + "</dd></div>" +
      "<div><dt>Publicado</dt><dd>" + ui.fmtDate(r.fecha) + "</dd></div>" +
      "<div><dt>Vistas</dt><dd>" + (r.vistas || 0) + "</dd></div>";

    var abrir = $("det-abrir");
    if (r.archivo && r.archivo.data) {
      abrir.href = r.archivo.data;
      abrir.setAttribute("download", r.archivo.nombre);
      abrir.textContent = "Descargar archivo";
    } else {
      abrir.href = r.url || "#";
      abrir.removeAttribute("download");
      abrir.textContent = "Abrir recurso";
    }
    pintarLike(r);
    pintarComentarios(r);
    ui.openModal("modal-recurso");
    render();
  }

  function pintarLike(r) {
    var liked = (r.likes || []).indexOf(user.id) > -1;
    var btn = $("det-like");
    btn.setAttribute("aria-pressed", liked ? "true" : "false");
    btn.textContent = (liked ? "♥ Te gusta · " : "♡ Me gusta · ") + (r.likes || []).length;
  }

  function pintarComentarios(r) {
    var com = (r.comentarios || []).slice().sort(function (a, b) { return a.fecha < b.fecha ? 1 : -1; });
    $("det-ncom").textContent = "(" + com.length + ")";
    if (!com.length) {
      $("det-comentarios").innerHTML = '<p class="muted mb-0">Aún no hay comentarios. ¡Sé la primera persona en comentar!</p>';
      return;
    }
    $("det-comentarios").innerHTML = com.map(function (c) {
      var nombre = ui.userNombre(c.userId);
      var puedeBorrar = user.rol === "admin" || c.userId === user.id;
      return '<div class="comment"><span class="avatar">' + esc(ui.initials(nombre)) + "</span>" +
        '<div class="comment-body"><header><strong>' + esc(nombre) + "</strong><small>" + ui.fmtDateTime(c.fecha) +
        (puedeBorrar ? ' · <button type="button" class="link-btn" data-del-com="' + esc(c.id) + '">eliminar</button>' : "") +
        "</small></header><p>" + esc(c.texto) + "</p></div></div>";
    }).join("");
  }

  $("det-abrir").addEventListener("click", function (e) {
    var r = db.find("recursos", abierto);
    if (!r || (!r.url && !r.archivo)) { e.preventDefault(); ui.toast("Este recurso no tiene enlace disponible.", "error"); return; }
    db.log("apertura", abierto);
  });

  $("det-like").addEventListener("click", function () {
    var r = db.find("recursos", abierto);
    if (!r) return;
    var likes = (r.likes || []).slice();
    var i = likes.indexOf(user.id);
    if (i > -1) { likes.splice(i, 1); db.log("quitar_like", r.id); }
    else { likes.push(user.id); db.log("like", r.id); }
    r = db.update("recursos", r.id, { likes: likes });
    pintarLike(r);
    render();
  });

  $("form-comentario").addEventListener("submit", function (e) {
    e.preventDefault();
    var texto = $("comentario").value.trim();
    if (texto.length < 2) { ui.toast("Escribe un comentario un poco más largo.", "error"); return; }
    var r = db.find("recursos", abierto);
    var comentarios = (r.comentarios || []).slice();
    comentarios.push({ id: db.uid("com"), userId: user.id, texto: texto, fecha: db.now() });
    r = db.update("recursos", r.id, { comentarios: comentarios });
    db.log("comentario", r.id, texto);
    $("comentario").value = "";
    pintarComentarios(r);
    render();
    ui.toast("Comentario publicado.");
  });

  $("det-comentarios").addEventListener("click", function (e) {
    var b = e.target.closest("[data-del-com]");
    if (!b || !confirm("¿Eliminar este comentario?")) return;
    var r = db.find("recursos", abierto);
    var id = b.getAttribute("data-del-com");
    r = db.update("recursos", r.id, { comentarios: r.comentarios.filter(function (c) { return c.id !== id; }) });
    pintarComentarios(r);
    render();
  });

  /* ---------- Reportar problema ---------- */
  $("det-reportar").addEventListener("click", function () {
    ui.closeModal("modal-recurso");
    $("rep-detalle").value = "";
    ui.openModal("modal-reporte");
  });
  $("form-reporte").addEventListener("submit", function (e) {
    e.preventDefault();
    var motivo = $("rep-motivo").value;
    db.add("reportes", { userId: user.id, recursoId: abierto, motivo: motivo, detalle: $("rep-detalle").value.trim(), estado: "pendiente" });
    db.log("reporte", abierto, motivo);
    ui.closeModal("modal-reporte");
    ui.toast("Gracias. La administración revisará tu reporte.");
  });

  render();
})();
