# models

Este directorio contiene la lógica de datos, estructuras y estado de la aplicación (Modelos del patrón MVC).

Incluye clases y módulos que NO dependen del DOM y que pueden reutilizarse en otros contextos (por ejemplo, una futura API o Node.js).

Movido aquí (por MVC):
- `factory_pattern.js`: clases de usuarios y fábrica de usuarios (gestiona datos/estado).
- `observer_pattern.js`: centro de notificaciones y observers (gestiona eventos/dominio).
- `proxy_pattern.js`: proxy de pagos y sistema real (reglas de negocio/validaciones).

Notas:
- Mantener estos módulos libres de manipulaciones de UI. La UI debe usar controladores para orquestar eventos.
- Preparado para integración futura con backend (estas clases pueden exportarse y reutilizarse en Node.js).
