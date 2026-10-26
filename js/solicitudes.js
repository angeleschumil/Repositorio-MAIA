/* =========================================================
   solicitudes.js — solicitud_subir_recurso.html
   Educador: envía propuestas y consulta su estado.
   Admin: revisa, aprueba (publica), pide mejoras o deja en proceso.
   Estados: en_proceso · aprobado · mejoras
   ========================================================= */
(function () {
  "use strict";
  var db = App.db, ui = App.ui, auth = App.auth;

  var user = auth.require(["educador", "admin"]);
  if (!user) return;
  ui.renderHeader(user);

  var esc = ui.esc;
  var $ = function (id) { return document.getElementById(id); };
  var esAdmin = user.rol === "admin";
  var editando = null;
  var revisando = null;
  var filtroAdmin = "en_proceso";

  function kpis() {
    var list = db.get("solicitudes").filter(function (s) { return esAdmin || s.userId === user.id; });
    var c = function (e) { return list.filter(function (s) { return s.estado === e; }).length; };
    $("sol-kpis").innerHTML = [
      ["Total", list.length], ["En proceso", c("en_proceso")], ["Requieren mejoras", c("mejoras")], ["Aprobadas", c("aprobado")]
    ].map(function (k) {
      return '<div class="kpi"><div class="kpi-label">' + k[0] + '</div><div class="kpi-value">' + k[1] + "</div></div>";
    }).join("");
  }

  function metaSolicitud(s) {
    return esc(s.grado) + " · " + esc(ui.cursoNombre(s.cursoId)) + " · " + esc(s.tema) + " · " + esc(s.formato);
  }

  /* ================= EDUCADOR ================= */
  function initEducador() {
    $("vista-educador").hidden = false;
    ui.fillSelect($("s-grado"), db.GRADOS, "Selecciona");
    ui.fillSelect($("s-curso"), ui.cursoOptions(), "Selecciona");
    ui.fillSelect($("s-formato"), db.FORMATOS, "Selecciona");
    $("mis-filtro").addEventListener("change", renderMis);

    $("form-solicitud").addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("s-error");
      err.textContent = "";
      var d = {
        titulo: $("s-titulo").value.trim(),
        descripcion: $("s-desc").value.trim(),
        grado: $("s-grado").value,
        cursoId: $("s-curso").value,
        tema: $("s-tema").value.trim(),
        formato: $("s-formato").value,
        url: $("s-url").value.trim(),
        justificacion: $("s-just").value.trim()
      };
      if (!d.titulo || !d.descripcion || !d.grado || !d.cursoId || !d.tema || !d.formato || !d.url) {
        err.textContent = "Completa todos los campos obligatorios (*)."; return;
      }
      if (!ui.isValidUrl(d.url)) { err.textContent = "El enlace debe empezar con http:// o https://"; return; }

      if (editando) {
        var prev = db.find("solicitudes", editando);
        var hist = (prev.historial || []).concat([{ estado: "en_proceso", nota: "Reenviada con mejoras", fecha: db.now() }]);
        db.update("solicitudes", editando, Object.assign(d, { estado: "en_proceso", historial: hist, actualizada: db.now() }));
        db.log("solicitud", null, d.titulo + " (reenviada)");
        ui.toast("Propuesta reenviada para revisión.");
      } else {
        db.add("solicitudes", Object.assign(d, {
          userId: user.id, estado: "en_proceso", observaciones: "", recursoId: null,
          historial: [{ estado: "en_proceso", nota: "Enviada", fecha: db.now() }]
        }));
        db.log("solicitud", null, d.titulo);
        ui.toast("Propuesta enviada. Estado: En proceso.");
      }
      cancelarEdicion();
      renderMis(); kpis();
    });

    $("btn-cancelar-edicion").addEventListener("click", cancelarEdicion);

    $("lista-mis").addEventListener("click", function (e) {
      var b = e.target.closest("[data-editar]");
      if (!b) return;
      var s = db.find("solicitudes", b.getAttribute("data-editar"));
      editando = s.id;
      $("s-titulo").value = s.titulo; $("s-desc").value = s.descripcion; $("s-grado").value = s.grado;
      $("s-curso").value = s.cursoId || ""; $("s-tema").value = s.tema; $("s-formato").value = s.formato;
      $("s-url").value = s.url; $("s-just").value = s.justificacion || "";
      $("form-sol-titulo").textContent = "Mejorar propuesta";
      $("form-sol-sub").textContent = "Aplica las observaciones y reenvía.";
      $("btn-enviar-sol").textContent = "Reenviar propuesta";
      $("btn-cancelar-edicion").hidden = false;
      $("s-titulo").focus();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    renderMis();
  }

  function cancelarEdicion() {
    editando = null;
    $("form-solicitud").reset();
    $("form-sol-titulo").textContent = "Nueva propuesta";
    $("form-sol-sub").textContent = "Completa la información del recurso.";
    $("btn-enviar-sol").textContent = "Enviar propuesta";
    $("btn-cancelar-edicion").hidden = true;
  }

  function renderMis() {
    var f = $("mis-filtro").value;
    var list = db.get("solicitudes").filter(function (s) { return s.userId === user.id && (!f || s.estado === f); })
      .sort(function (a, b) { return (a.actualizada || a.fecha) < (b.actualizada || b.fecha) ? 1 : -1; });
    $("lista-mis").innerHTML = list.length ? list.map(function (s) {
      return '<article class="list-item"><div class="list-item-head"><div>' +
        "<h3>" + esc(s.titulo) + "</h3>" +
        '<div class="meta">' + metaSolicitud(s) + " · Enviada " + ui.fmtDate(s.fecha) + "</div></div>" +
        ui.estadoBadge(s.estado) + "</div>" +
        (s.observaciones ? '<p class="obs"><strong>Observaciones:</strong> ' + esc(s.observaciones) + "</p>" : "") +
        '<div class="btn-row actions">' +
          (s.estado === "mejoras" ? '<button class="btn btn-secondary btn-sm" data-editar="' + esc(s.id) + '">Editar y reenviar</button>' : "") +
          (s.estado === "aprobado" && s.recursoId ? '<a class="btn btn-outline btn-sm" href="recurso.html">Ver en catálogo</a>' : "") +
        "</div></article>";
    }).join("") : ui.emptyState("Sin solicitudes", "Tus propuestas aparecerán aquí con su estado.");
  }

  /* ================= ADMIN ================= */
  function initAdmin() {
    $("vista-admin").hidden = false;
    $("sol-eyebrow").textContent = "Administración";
    $("sol-titulo").textContent = "Revisión de solicitudes";
    $("sol-intro").textContent = "Aprueba propuestas para publicarlas en el catálogo o solicita mejoras con observaciones.";

    var tabs = document.querySelectorAll("#estado-tabs .tab");
    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        tabs.forEach(function (x) { x.setAttribute("aria-selected", x === t ? "true" : "false"); });
        filtroAdmin = t.getAttribute("data-estado");
        renderAdmin();
      });
    });

    $("lista-admin").addEventListener("click", function (e) {
      var b = e.target.closest("[data-revisar]");
      if (b) abrirRevision(b.getAttribute("data-revisar"));
    });

    document.querySelectorAll("#modal-revisar [data-accion]").forEach(function (b) {
      b.addEventListener("click", function () { aplicar(b.getAttribute("data-accion")); });
    });

    renderAdmin();
  }

  function renderAdmin() {
    var list = db.get("solicitudes").filter(function (s) { return !filtroAdmin || s.estado === filtroAdmin; })
      .sort(function (a, b) { return (a.actualizada || a.fecha) < (b.actualizada || b.fecha) ? 1 : -1; });
    $("lista-admin").innerHTML = list.length ? list.map(function (s) {
      return '<article class="list-item"><div class="list-item-head"><div>' +
        "<h3>" + esc(s.titulo) + "</h3>" +
        '<div class="meta">' + esc(ui.userNombre(s.userId)) + " · " + metaSolicitud(s) + " · " + ui.fmtDate(s.actualizada || s.fecha) + "</div></div>" +
        ui.estadoBadge(s.estado) + "</div>" +
        '<p class="mb-0 muted">' + esc(s.descripcion) + "</p>" +
        (s.observaciones ? '<p class="obs"><strong>Observaciones:</strong> ' + esc(s.observaciones) + "</p>" : "") +
        '<div class="btn-row actions"><button class="btn btn-secondary btn-sm" data-revisar="' + esc(s.id) + '">' + (s.estado === "aprobado" ? "Ver detalle" : "Revisar") + "</button></div>" +
        "</article>";
    }).join("") : ui.emptyState("No hay solicitudes en este estado", "Cuando los educadores envíen propuestas aparecerán aquí.");
  }

  function abrirRevision(id) {
    var s = db.find("solicitudes", id);
    revisando = id;
    $("rev-estado").innerHTML = ui.estadoBadge(s.estado);
    $("rev-titulo").textContent = s.titulo;
    $("rev-desc").textContent = s.descripcion;
    $("rev-meta").innerHTML =
      "<div><dt>Enviada por</dt><dd>" + esc(ui.userNombre(s.userId)) + "</dd></div>" +
      "<div><dt>Grado</dt><dd>" + esc(s.grado) + "</dd></div>" +
      "<div><dt>Curso</dt><dd>" + esc(ui.cursoNombre(s.cursoId)) + "</dd></div>" +
      "<div><dt>Tema</dt><dd>" + esc(s.tema) + "</dd></div>" +
      "<div><dt>Formato</dt><dd>" + esc(s.formato) + "</dd></div>";
    $("rev-just").innerHTML = s.justificacion ? "<strong>Justificación:</strong> " + esc(s.justificacion) : "";
    $("rev-url").href = s.url;
    $("rev-obs").value = s.observaciones || "";
    $("rev-error").textContent = "";
    var aprobada = s.estado === "aprobado";
    document.querySelectorAll("#modal-revisar [data-accion]").forEach(function (b) { b.disabled = aprobada; });
    ui.openModal("modal-revisar");
  }

  function aplicar(estado) {
    var s = db.find("solicitudes", revisando);
    var obs = $("rev-obs").value.trim();
    if (estado === "mejoras" && !obs) { $("rev-error").textContent = "Escribe qué mejoras se necesitan."; return; }
    var patch = { estado: estado, observaciones: obs, actualizada: db.now(), revisadaPor: user.id,
      historial: (s.historial || []).concat([{ estado: estado, nota: obs, fecha: db.now() }]) };

    if (estado === "aprobado") {
      var rec = db.add("recursos", {
        titulo: s.titulo, descripcion: s.descripcion, grado: s.grado, cursoId: s.cursoId, tema: s.tema,
        formato: s.formato, url: s.url, archivo: null, autorId: s.userId, likes: [], comentarios: [], vistas: 0
      });
      patch.recursoId = rec ? rec.id : null;
      if (!obs) patch.observaciones = "Aprobado y publicado en el catálogo.";
    }
    db.update("solicitudes", s.id, patch);
    ui.closeModal("modal-revisar");
    ui.toast("Solicitud: " + db.ESTADOS_SOLICITUD[estado] + ".");
    renderAdmin(); kpis();
  }

  kpis();
  if (esAdmin) initAdmin(); else initEducador();
})();
