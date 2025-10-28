# controllers

Este directorio contiene los Controladores (C de MVC). Aquí va la lógica que conecta la UI (vistas) con los modelos.

Responsabilidades típicas:
- Escuchar eventos del DOM (clicks, submits, scroll).
- Invocar métodos de los modelos y actualizar la UI en consecuencia.
- Inicializar plugins de terceros necesarios para la vista.

Movido aquí (por MVC):
- `script.js`: maneja interacciones del header, sliders y toggles en la página principal.
- `design-patterns.js`: lógica de orquestación UI para autenticación/pagos/flujo en páginas de demo.

Notas:
- No almacenar estado de negocio aquí; delegar a los modelos.
- Mantener funciones pequeñas y orientadas a eventos.
