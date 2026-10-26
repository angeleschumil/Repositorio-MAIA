/* =========================================================
   ui.js — Componentes de interfaz compartidos
   Encabezado por rol, notificaciones, modales y utilidades.
   Expone: window.App.ui
   ========================================================= */
(function () {
  "use strict";
  var db = window.App.db;

  var NAV = {
    admin: [
      { href: "admin.html", label: "Panel" },
      { href: "recurso.html", label: "Catálogo" },
      { href: "registro_usuarios.html", label: "Usuarios" },
      { href: "solicitud_subir_recurso.html", label: "Solicitudes" },
      { href: "historial_reportes.html", label: "Historial" }
    ],
    educador: [
      { href: "recurso.html", label: "Catálogo" },
      { href: "solicitud_subir_recurso.html", label: "Mis solicitudes" }
    ]
  };

  var FORMAT_CLASS = {
    "PDF": "f-pdf",
    "Video": "f-video",
    "Presentación": "f-pres",
    "Documento": "f-doc",
    "Imagen": "f-img",
    "Enlace web": "f-link",
    "Audio": "f-audio"
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("es-GT", { day: "2-digit", month: "short", year: "numeric" });
  }

  function fmtDateTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("es-GT", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function initials(name) {
    return String(name || "?").split(" ").filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join("").toUpperCase();
  }

  function cursoNombre(id) {
    var c = db.find("cursos", id);
    return c ? c.nombre : "Sin curso asignado";
  }

  function userNombre(id) {
    var u = db.find("usuarios", id);
    return u ? u.nombre : "Usuario eliminado";
  }

  function rolLabel(rol) {
    return rol === "admin" ? "Administrador/a" : "Educador/a";
  }

  function formatBadge(formato) {
    return '<span class="badge ' + (FORMAT_CLASS[formato] || "") + '">' + esc(formato) + "</span>";
  }

  function estadoBadge(estado) {
    return '<span class="status status-' + esc(estado) + '">' + esc(db.ESTADOS_SOLICITUD[estado] || estado) + "</span>";
  }

  /** Llena un <select> con opciones [{value,label}] o strings. */
  function fillSelect(select, options, placeholder) {
    if (!select) return;
    var html = placeholder != null ? '<option value="">' + esc(placeholder) + "</option>" : "";
    options.forEach(function (o) {
      var v = typeof o === "string" ? o : o.value;
      var l = typeof o === "string" ? o : o.label;
      html += '<option value="' + esc(v) + '">' + esc(l) + "</option>";
    });
    select.innerHTML = html;
  }

  function cursoOptions() {
    return db.get("cursos")
      .slice()
      .sort(function (a, b) { return a.nombre.localeCompare(b.nombre); })
      .map(function (c) { return { value: c.id, label: c.nombre }; });
  }

  /* ---------- Encabezado con navegación por rol ---------- */
  function renderHeader(user) {
    var el = document.getElementById("app-header");
    if (!el || !user) return;
    var page = window.location.pathname.split("/").pop() || "index.html";
    var links = (NAV[user.rol] || []).map(function (l) {
      var active = l.href === page ? ' aria-current="page" class="active"' : "";
      return '<a href="' + l.href + '"' + active + ">" + esc(l.label) + "</a>";
    }).join("");

    el.className = "app-header";
    el.innerHTML =
      '<div class="container header-inner">' +
        '<a class="brand" href="' + window.App.auth.homeFor(user.rol) + '">' +
          '<span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>' +
          '<span class="brand-text"><strong>Repositorio</strong><small>Académico · ONG</small></span>' +
        "</a>" +
        '<button class="nav-toggle" type="button" aria-label="Abrir menú" aria-expanded="false"><span></span><span></span><span></span></button>' +
        '<nav class="main-nav" aria-label="Navegación principal">' + links + "</nav>" +
        '<div class="user-chip">' +
          '<span class="avatar">' + esc(initials(user.nombre)) + "</span>" +
          '<span class="user-meta"><strong>' + esc(user.nombre) + "</strong><small>" + rolLabel(user.rol) + "</small></span>" +
          '<button type="button" class="btn btn-ghost-light btn-sm" id="btn-logout">Salir</button>' +
        "</div>" +
      "</div>" +
      '<div class="brand-stripe" aria-hidden="true"></div>';

    el.querySelector("#btn-logout").addEventListener("click", function () {
      window.App.auth.logout();
    });
    var toggle = el.querySelector(".nav-toggle");
    toggle.addEventListener("click", function () {
      var open = el.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  /* ---------- Notificaciones ---------- */
  function toast(msg, type) {
    var wrap = document.getElementById("toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toast-wrap";
      wrap.className = "toast-wrap";
      wrap.setAttribute("role", "status");
      wrap.setAttribute("aria-live", "polite");
      document.body.appendChild(wrap);
    }
    var t = document.createElement("div");
    t.className = "toast toast-" + (type || "ok");
    t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(function () { t.classList.add("out"); }, 2800);
    setTimeout(function () { t.remove(); }, 3300);
  }

  /* ---------- Modal genérico ---------- */
  function openModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    m.hidden = false;
    document.body.classList.add("modal-open");
    var focusable = m.querySelector("input, textarea, select, button");
    if (focusable) setTimeout(function () { focusable.focus(); }, 50);
  }
  function closeModal(id) {
    var m = document.getElementById(id);
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove("modal-open");
  }
  document.addEventListener("click", function (e) {
    var closer = e.target.closest("[data-close-modal]");
    if (closer) closeModal(closer.getAttribute("data-close-modal"));
    if (e.target.classList && e.target.classList.contains("modal")) closeModal(e.target.id);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      document.querySelectorAll(".modal:not([hidden])").forEach(function (m) { closeModal(m.id); });
    }
  });

  /* ---------- Pestañas ---------- */
  function initTabs(container) {
    var root = typeof container === "string" ? document.querySelector(container) : container;
    if (!root) return;
    var tabs = root.querySelectorAll("[role=tab]");
    function activate(tab) {
      tabs.forEach(function (t) {
        var sel = t === tab;
        t.setAttribute("aria-selected", sel ? "true" : "false");
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !sel;
      });
      if (history.replaceState) history.replaceState(null, "", "#" + tab.getAttribute("aria-controls"));
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { activate(t); });
    });
    var hash = window.location.hash.slice(1);
    var initial = Array.prototype.filter.call(tabs, function (t) { return t.getAttribute("aria-controls") === hash; })[0];
    activate(initial || tabs[0]);
  }

  function emptyState(title, text) {
    return '<div class="empty"><div class="empty-icon" aria-hidden="true"></div><h3>' + esc(title) + "</h3><p>" + esc(text || "") + "</p></div>";
  }

  function readFileAsDataURL(file, maxMB) {
    return new Promise(function (resolve, reject) {
      if (!file) return resolve(null);
      if (file.size > maxMB * 1024 * 1024) {
        return reject(new Error("El archivo supera " + maxMB + " MB. Usa un enlace (Drive, YouTube, etc.)."));
      }
      var r = new FileReader();
      r.onload = function () { resolve({ nombre: file.name, tipo: file.type, data: r.result }); };
      r.onerror = function () { reject(new Error("No se pudo leer el archivo.")); };
      r.readAsDataURL(file);
    });
  }

  function isValidEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());
  }

  function isValidUrl(v) {
    try { var u = new URL(v); return u.protocol === "http:" || u.protocol === "https:"; } catch (e) { return false; }
  }

  window.App.ui = {
    esc: esc,
    fmtDate: fmtDate,
    fmtDateTime: fmtDateTime,
    initials: initials,
    cursoNombre: cursoNombre,
    userNombre: userNombre,
    rolLabel: rolLabel,
    formatBadge: formatBadge,
    estadoBadge: estadoBadge,
    fillSelect: fillSelect,
    cursoOptions: cursoOptions,
    renderHeader: renderHeader,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    initTabs: initTabs,
    emptyState: emptyState,
    readFileAsDataURL: readFileAsDataURL,
    isValidEmail: isValidEmail,
    isValidUrl: isValidUrl
  };
})();
