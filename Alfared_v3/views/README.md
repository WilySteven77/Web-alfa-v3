# views

Este directorio contiene las Vistas (V de MVC): plantillas HTML y estilos específicos de la UI.

Contenido:
- Páginas HTML de demo y administración dentro de `views/pruebas` y `views/admin`.
- Los estilos globales se sirven desde `assets/css`.

Notas:
- Las vistas no deben contener lógica de negocio; delegar en controladores.
- Mantener los `<script>` apuntando a `controllers/` y `<link>` de estilos a `assets/css`.
