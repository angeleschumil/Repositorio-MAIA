/* =========================================================
   auth.js — Sesión y control de acceso por roles
   Expone: window.App.auth
   ========================================================= */
(function () {
  "use strict";
  var db = window.App.db;

  var HOME = {
    admin: "admin.html",
    educador: "recurso.html"
  };

  function login(correo, password) {
    correo = String(correo || "").trim().toLowerCase();
    var user = db.get("usuarios").filter(function (u) {
      return u.correo.toLowerCase() === correo;
    })[0];
    if (!user || user.password !== password) {
      return { ok: false, error: "Correo o contraseña incorrectos." };
    }
    if (!user.activo) {
      return { ok: false, error: "Tu cuenta está desactivada. Contacta a la administración." };
    }
    db.write(db.KEYS.sesion, { userId: user.id, inicio: db.now() });
    db.log("sesion", null, "");
    return { ok: true, user: user };
  }

  function logout() {
    localStorage.removeItem(db.KEYS.sesion);
    window.location.href = "index.html";
  }

  /** Usuario de la sesión actual (leído siempre desde la base para reflejar cambios). */
  function current() {
    var ses = db.read(db.KEYS.sesion, null);
    if (!ses) return null;
    var user = db.find("usuarios", ses.userId);
    if (!user || !user.activo) {
      localStorage.removeItem(db.KEYS.sesion);
      return null;
    }
    return user;
  }

  /**
   * Protege una página. roles: arreglo de roles permitidos.
   * Si no hay sesión → index.html. Si el rol no aplica → su página de inicio.
   */
  function require(roles) {
    var user = current();
    if (!user) {
      window.location.replace("index.html");
      return null;
    }
    if (roles && roles.indexOf(user.rol) === -1) {
      window.location.replace(HOME[user.rol] || "index.html");
      return null;
    }
    return user;
  }

  function homeFor(rol) {
    return HOME[rol] || "index.html";
  }

  window.App.auth = {
    login: login,
    logout: logout,
    current: current,
    require: require,
    homeFor: homeFor
  };
})();
