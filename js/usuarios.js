/* =========================================================
   usuarios.js — registro_usuarios.html
   Registro de usuarios afiliados (nombre completo, correo, rol).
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

  function generarPass() {
    var chars = "abcdefghjkmnpqrstuvwxyz23456789";
    var p = "";
    for (var i = 0; i < 8; i++) p += chars[Math.floor(Math.random() * chars.length)];
    return p;
  }

  $("btn-generar").addEventListener("click", function () { $("u-pass").value = generarPass(); });
  $("u-pass").value = generarPass();

  function render() {
    var q = $("u-buscar").value.trim().toLowerCase();
    var rol = $("u-filtro-rol").value;
    var all = db.get("usuarios");
    $("u-total").textContent = all.length + " usuarios · " + all.filter(function (u) { return u.activo; }).length + " activos";
    var list = all.filter(function (u) {
      if (rol && u.rol !== rol) return false;
      return !q || (u.nombre + " " + u.correo).toLowerCase().indexOf(q) > -1;
    }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });

    if (!list.length) {
      $("tbl-usuarios").innerHTML = '<tr><td colspan="5">' + ui.emptyState("Sin coincidencias", "Ajusta la búsqueda.") + "</td></tr>";
      return;
    }
    $("tbl-usuarios").innerHTML = list.map(function (u) {
      var yo = u.id === user.id;
      return "<tr>" +
        '<td><span class="strong">' + esc(u.nombre) + (yo ? " (tú)" : "") + '</span><span class="sub">' + esc(u.correo) + "</span></td>" +
        "<td>" + ui.rolLabel(u.rol) + "</td>" +
        '<td><span class="status status-' + (u.activo ? "activo" : "inactivo") + '">' + (u.activo ? "Activo" : "Inactivo") + "</span></td>" +
        "<td class=\"nowrap\">" + ui.fmtDate(u.fecha) + "</td>" +
        '<td class="text-right"><div class="btn-row" style="justify-content:flex-end">' +
          (yo ? "" :
            '<button class="btn btn-ghost btn-sm" data-toggle="' + esc(u.id) + '">' + (u.activo ? "Desactivar" : "Activar") + "</button>" +
            '<button class="btn btn-danger btn-sm" data-del="' + esc(u.id) + '">Eliminar</button>') +
        "</div></td>" +
      "</tr>";
    }).join("");
  }

  $("u-buscar").addEventListener("input", render);
  $("u-filtro-rol").addEventListener("change", render);

  $("form-usuario").addEventListener("submit", function (e) {
    e.preventDefault();
    var err = $("u-error");
    err.textContent = "";
    var nombre = $("u-nombre").value.trim().replace(/\s+/g, " ");
    var correo = $("u-correo").value.trim().toLowerCase();
    var pass = $("u-pass").value.trim();

    if (nombre.split(" ").length < 2) { err.textContent = "Escribe nombre y apellido completos."; return; }
    if (!ui.isValidEmail(correo)) { err.textContent = "El correo no es válido."; return; }
    if (db.get("usuarios").some(function (u) { return u.correo.toLowerCase() === correo; })) {
      err.textContent = "Ya existe un usuario con ese correo."; return;
    }
    if (pass.length < 6) { err.textContent = "La contraseña debe tener al menos 6 caracteres."; return; }

    db.add("usuarios", { nombre: nombre, correo: correo, password: pass, rol: $("u-rol").value, activo: true });
    ui.toast("Usuario registrado: " + correo + " / " + pass);
    e.target.reset();
    $("u-pass").value = generarPass();
    render();
  });

  $("tbl-usuarios").addEventListener("click", function (e) {
    var t = e.target.closest("[data-toggle]");
    var d = e.target.closest("[data-del]");
    if (t) {
      var u = db.find("usuarios", t.getAttribute("data-toggle"));
      db.update("usuarios", u.id, { activo: !u.activo });
      ui.toast(u.activo ? "Usuario desactivado." : "Usuario activado.");
    }
    if (d) {
      var u2 = db.find("usuarios", d.getAttribute("data-del"));
      if (!confirm("¿Eliminar a " + u2.nombre + "? Su historial se conservará como \"Usuario eliminado\".")) return;
      db.remove("usuarios", u2.id);
      ui.toast("Usuario eliminado.");
    }
    render();
  });

  render();
})();
