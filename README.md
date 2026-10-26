# Repositorio Académico · ONG

Aplicación web estática (HTML + CSS unificado + JavaScript modular) con persistencia en `localStorage`.
Funciona abriendo `index.html` directamente en el navegador o publicándola en cualquier hosting estático.

## Estructura

```text
repositorio/
├── index.html                    Inicio de sesión (separa Educador / Administración)
├── recurso.html                  Catálogo: identificación, buscador, filtros, me gusta, comentarios, reportar
├── admin.html                    Panel admin: Recursos (añadir/eliminar) · Cursos (agregar/eliminar) · Reportes de uso
├── registro_usuarios.html        Alta de usuarios afiliados (nombre completo, correo, rol, contraseña temporal)
├── solicitud_subir_recurso.html  Educador: propone recursos y ve su estado · Admin: aprueba / pide mejoras
├── historial_reportes.html       Uso por recurso, interacción por usuario e historial con filtros combinables
├── css/styles.css                Hoja de estilos única (tokens de color, tipografía y componentes)
├── img/aula.jpg                  Ilustración del inicio de sesión
└── js/
    ├── storage.js     Capa de datos: CRUD sobre localStorage, registro de actividad, datos de demostración
    ├── auth.js        Sesión, login/logout y protección de páginas por rol
    ├── ui.js          Encabezado por rol, notificaciones, modales, pestañas y utilidades
    ├── login.js       Lógica de index.html
    ├── recurso.js     Lógica de recurso.html
    ├── admin.js       Lógica de admin.html
    ├── usuarios.js    Lógica de registro_usuarios.html
    ├── solicitudes.js Lógica de solicitud_subir_recurso.html
    └── historial.js   Lógica de historial_reportes.html
```

Cada página carga, en este orden: `storage.js → auth.js → ui.js → <página>.js`.

## Navegación entre pantallas

```text
                 index.html (login)
                /                  \
        Educador/a              Administración
            |                         |
      recurso.html  <──────────  admin.html (inicio)
            |                    /    |     \
 solicitud_subir_recurso.html   /     |      \
     (enviar + ver estado)     /      |       \
                registro_usuarios  solicitud_subir_recurso  historial_reportes
                                   (revisar y aprobar)
```

- **index.html**: se elige el tipo de acceso y se ingresa con correo y contraseña. Si el rol no coincide con la cuenta, se avisa. Educador → `recurso.html`; Admin → `admin.html`.
- **Encabezado**: cambia según el rol. Educador: Catálogo · Mis solicitudes. Admin: Panel · Catálogo · Usuarios · Solicitudes · Historial. "Salir" cierra la sesión y vuelve a `index.html`.
- **Protección**: cada página llama `App.auth.require([...roles])`. Sin sesión → `index.html`. Un educador que abre una página de admin es enviado a `recurso.html`.
- **Flujo de una propuesta**: el educador la envía (En proceso) → el admin la aprueba (se publica en el catálogo) o pide mejoras con observaciones → el educador edita y reenvía (vuelve a En proceso).

## Cuentas de demostración

| Rol | Correo | Contraseña |
|---|---|---|
| Administración | admin@ong.org | admin123 |
| Educadora | ana.lopez@ong.org | educa123 |

En el inicio de sesión hay un botón para restablecer los datos de demostración.

## Claves en localStorage

`rep_usuarios`, `rep_cursos`, `rep_recursos`, `rep_solicitudes`, `rep_actividad`, `rep_reportes`, `rep_sesion`, `rep_version`.

## Limitaciones

- Los datos viven solo en el navegador donde se usan; no se comparten entre equipos.
- Las contraseñas se guardan sin cifrar: es un prototipo. Para producción se necesita un servidor con autenticación real.
- Los archivos adjuntos están limitados a 1.5 MB; para materiales grandes se recomienda usar enlaces.
