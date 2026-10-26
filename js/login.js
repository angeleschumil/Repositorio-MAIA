/* =========================================================
   login.js — index.html
   Inicio de sesión con separación de roles.
   ========================================================= */
(function () {
  "use strict";
  var auth = App.auth, ui = App.ui, db = App.db;

  // Si ya hay sesión activa, enviar directo a su página de inicio
  var actual = auth.current();
  if (actual) {
    window.location.replace(auth.homeFor(actual.rol));
    return;
  }

  var form = document.getElementById("login-form");
  var errorEl = document.getElementById("login-error");

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errorEl.textContent = "";
    var correo = form.correo.value.trim();
    var password = form.password.value;
    var rolElegido = form.querySelector("input[name=rol]:checked").value;

    if (!ui.isValidEmail(correo) || !password) {
      errorEl.textContent = "Escribe un correo válido y tu contraseña.";
      return;
    }

    // Validar rol antes de crear sesión
    var user = db.get("usuarios").filter(function (u) { return u.correo.toLowerCase() === correo.toLowerCase(); })[0];
    if (user && user.password === password && user.rol !== rolElegido) {
      errorEl.textContent = "Esta cuenta tiene acceso como " + ui.rolLabel(user.rol) + ". Selecciona ese tipo de acceso.";
      return;
    }

    var res = auth.login(correo, password);
    if (!res.ok) {
      errorEl.textContent = res.error;
      return;
    }
    window.location.href = auth.homeFor(res.user.rol);
  });

  document.querySelectorAll("[data-demo]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tipo = btn.getAttribute("data-demo");
      form.correo.value = tipo === "admin" ? "admin@ong.org" : "ana.lopez@ong.org";
      form.password.value = tipo === "admin" ? "admin123" : "educa123";
      form.querySelector("input[value=" + tipo + "]").checked = true;
      form.password.focus();
    });
  });

  document.getElementById("btn-reset").addEventListener("click", function () {
    if (confirm("¿Restablecer todos los datos a la demostración inicial? Se perderán los cambios guardados en este navegador.")) {
      db.reset();
      ui.toast("Datos de demostración restablecidos.");
    }
  });
})();
