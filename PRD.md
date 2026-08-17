# Product Requirements Document (PRD)

## 1. Información del Proyecto
- **Nombre Técnico:** Panel de Consumo Eléctrico (Contador)
- **Versión:** 1.0.0
- **Etapa actual:** En Producción (PWA Finalizada)

## 2. Declaración del Problema (Problem Statement)
Llevar un control manual del consumo eléctrico (usualmente mirando un medidor de hardware que solo entrega valores acumulativos en kWh) requiere hacer cálculos de resta complejos día a día y aplicar reglas matemáticas progresivas por escalas para determinar el gasto de dinero estimado. A los usuarios se les dificulta:
1. Conocer su proyección real de gasto antes de que llegue la factura.
2. Comparar su hábito de consumo en relación a la medición del mes anterior.

## 3. Visión y Objetivos 
La aplicación tiene como propósito brindar una interfaz cómoda, moderna y local-first donde un usuario pueda registrar la lectura de su medidor cuando lo desee. Sus principales objetivos funcionales son:
- **Automatización del Gasto:** Transformar un registro acumulado crudo en métricas monetarias calculadas contra tablas de precios por escalafones.
- **Auto-Recalibración (Integridad Histórica):** Permitir edición y borrado de cualquier registro de la historia, debiendo recalcular siempre las diferencias y los baches temporales futuros de forma impecable.
- **Análisis Visual:** Disponer de una superposición gráfica entre el ciclo presente y el anterior para analizar ahorros.

## 4. Alcance y Funcionalidades Principales (Features Scope)

### 4.1. Dashboard Interactivo
- **Tarjetas de Métricas:** Lectura rápida del consumo total acumulado en el ciclo actual y su proyección monetaria.
- **Gráfico Comparativo Avanzado (Area Chart):** Superposición de lecturas diarias; Área (mes analizado) contrastada contra Línea punteada (mismo día numérico del mes anterior).

### 4.2. Motor Base y Gestión de Datos
- Registro de nuevas lecturas por selección de `fecha` e inserción en formato flotante (`kWh`).
- Edición con modalidad Single-Tap ✏️ y Borrado 🗑️ sobre una tabla histórica (Top 15 registros rápidos, ilimitado vía API o filtros).
- **Control de Colisión Algorítmica:** Cualquier alteración cronológicamente retroactiva desencadena un recálculo automático para preservar los deltas del consumo hacia el futuro. Se previenen explícitamente escrituras silenciosas en fechas que ya existen exigiendo el uso de la ruta de edición (`PUT`).

### 4.3. Configuración Dinámica de Facturación
- Selección paramétrica del `día de corte` (Inicio del ciclo de cobro de facturación).
- Motor de escalas (Tier-based Billing). Permite definir: `Min (kWh)`, `Max (kWh)` y `Precio ($)`.

### 4.4. UI/UX y Plataformas
- Tema central y paleta estilizada *glassmorphism* montada para ser resposiva (PC/Móvil).
- Sistema de filtros de fácil alcance (Mes Actual / Ciclo / Personalizado).
- **Progressive Web App (PWA):** Soporta instalación como app local, con Iconografía manifestada y un Service Worker listo que activa comportamiento *offline-first*.

### 4.5. Ecosistema Externo (API)
- Arquitectura HTTP basada puramente en REST sobre un cliente Fetch.
- API nativamente documentada usando el estándar de la industria (Swagger UI) con la especificación embebida en `/api-docs`. Completamente dinámica e independiente de hosts estáticos o ambientes (Local/Producción).

## 5. Requisitos No Funcionales (NFRs)
- **Cero Infraestructura Externa (Zero-config):** Basado fundamentalmente en `sqlite3`.
- **Rapidez y Carga:** Las respuestas de filtrados o cálculos se orquestan en Node.js garantizando la renderización de grandes bloques de días pasados instantáneamente.
- **Tecnologías Escogidas:** 
    - *Frontend:* HTML5, CSS3 Nativo, Vanilla JavaScript, Chart.js.
    - *Backend:* Node.js, Express.js.
    - *Base de datos:* SQLite.
    - *Docs:* swagger-ui-express.

## 6. Siguientes Pasos Evolutivos (Futuro Extendido)
- Interconectividad mediante Hardware: Uso directo y alimentación autónoma por medio de un chip como el ESP32 acoplado de la API local.
- Descarga masiva (PDF/CSV) de balances contables.
- Multi-medidor (Multi-Tenant): Añadir un selector para llevar el conteo de sub-medidores independientes de departamentos en la misma residencia.
