# Feature: pestaña Youtube y selección manual de videos

## Objetivo

Extender Trends Orchestrator con una experiencia que permita seleccionar manualmente los videos de referencia para el pipeline multi-agente. La nueva pestaña **Youtube** debe permitir buscar con la API oficial, visualizar los resultados en un grid estilo cards y guardar la selección para reutilizarla al generar briefs e ideas.

## Estado actual

- La navegación principal (`frontend/src/App.tsx`) alterna únicamente entre **Pipeline** y **Ideas** con estado local. No existe un contenedor donde montar una tercera vista.
- El formulario del pipeline (`frontend/src/components/ExecutionForm.tsx`) siempre dispara `runExecution` con un tema, número de videos y comentarios por video, sin forma de inyectar IDs manuales.
- El backend orquesta toda la búsqueda desde `app/services/pipeline.py`: llama a `youtube_search_videos` (conector `app/connectors/youtube_api.py`) y a `youtube_fetch_comments` antes de generar ideas. El pipeline asume que siempre se realizará una búsqueda nueva y no soporta video IDs externos.
- La base SQLite (`backend/db/schema.sql`) solo guarda briefs, ideas y ejecuciones; no hay tablas auxiliares para candidatos de YouTube.

## Requisitos funcionales de la feature

1. Nav con una tercera pestaña denominada **Youtube** que monta una página dedicada.
2. Buscador conectado al backend para consultar la API de YouTube con un término (tema) y filtros básicos (límite, orden opcional).
3. Resultados mostrados como tarjetas con thumbnail, título, canal, fecha y métricas (vistas). Cada tarjeta debe permitir selección/deselección e incluir accesos (abrir en YouTube).
4. Panel lateral/resumen con la lista de videos seleccionados, capacidad de reordenar y remover elementos, y contador de cuántos faltan respecto al máximo permitido por el pipeline.
5. Acción “Guardar selección” que persiste la lista seleccionada, devuelve un `selection_id` y la etiqueta para reutilizarla en la pestaña Pipeline.
6. El formulario del pipeline debe aceptar opcionalmente un `selection_id`; cuando está presente se omite la búsqueda automática y se usan exactamente esos videos.
7. Persistencia mínima para auditar qué videos se usaron en cada ejemplo y exponer el historial reciente (últimas N selecciones) para reaprovecharlas.
8. La UI debe mantenerse coherente con el dark theme actual y con el lenguaje visual del screenshot (cards redondeadas, sombras suaves).

## Experiencia de usuario propuesta

### Navegación extendida

- Actualizar `ActiveView` en `App.tsx` a `"pipeline" | "ideas" | "youtube"`. El botón “Youtube” se ubica junto a los dos existentes y refleja el estado activo.
- Las rutas siguen siendo intra-app (sin router); se recicla la lógica actual de render condicional.

### Página Youtube

1. **Encabezado**: título + descripción breve que recuerde a qué pipeline alimenta la selección.
2. **Formulario de búsqueda**:
   - Campos: `Tema / query` (text), `Máx. resultados` (select 6, 12, 24), `Orden` (relevance/date/viewCount), `Idioma opcional` (dropdown simple). Los filtros opcionales se mandan como query params.
   - Botón primario “Buscar videos” que dispara `GET /api/v1/youtube/search`.
3. **Grid de resultados**:
   - CSS grid `repeat(auto-fill, minmax(260px, 1fr))`, gap consistente con `styles.css`.
   - Cada card incluye thumbnail (16:9), duración superpuesta, título (2 líneas), canal, fecha relativa, vistas y un checkbox/badge de selección.
   - Hover actions: botón “Abrir en YouTube” y “Ver descripción” (tooltip modal/collapse).
4. **Panel de selección**:
   - Se fija en el costado derecho (en desktop) o se muestra debajo (mobile).
   - Lista ordenable (drag & drop simple o flechas) para priorizar el orden de análisis.
   - Muestra `N/Max` y permite limpiar la selección completa.
   - Botón “Guardar selección” habilitado solo si hay al menos 1 elemento.
5. **Confirmación**:
   - Tras guardar, mostrar ID + fecha (`Selección #14 guardada`). Copiar ID al portapapeles y ofrecer CTA “Usar en pipeline”.

### Integración con Pipeline

- `ExecutionForm` añade un bloque “Selección manual (opcional)” con:
  - Dropdown que consulta `GET /api/v1/youtube/selections` (últimas 10) y muestra `#ID · Tema`.
  - Botón “Refrescar” y link “Ir a pestaña Youtube” para crear una nueva.
  - Cuando hay selección, el campo “Videos a analizar” queda bloqueado (se muestra el tamaño real de la selección) para evitar discrepancias.
- El payload enviado a `POST /api/v1/executions` incluye `selection_id`. `PipelineParameters` recibe `video_candidates` precargados para saltar la búsqueda.

## API y backend

### Nuevas rutas

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/youtube/search` | Proxy seguro a la YouTube Data API. Parámetros: `query` (obligatorio), `max_results`, `order`, `language`. Responde con una lista de `YouTubeVideoDTO` incluyendo `thumbnail_url`, `duration`, `channel_title`, `published_at`, `view_count`. Aprovecha el conector existente y añade campos faltantes. |
| `POST` | `/api/v1/youtube/selections` | Crea una selección persistente. Body: `topic`, `query`, `videos: YouTubeVideoDTO[]`. Valida que los IDs sean únicos y que la longitud no exceda 50. Devuelve `{ id, created_at }`. |
| `GET` | `/api/v1/youtube/selections` | Devuelve las últimas selecciones (parámetros `limit`, `topic`). Útil para poblar el dropdown del formulario. |
| `GET` | `/api/v1/youtube/selections/{id}` | Recupera la lista completa de videos para ejecutar el pipeline o visualizarlos nuevamente. |

### Persistencia

- Nueva tabla `youtube_video_selections`:

```sql
CREATE TABLE youtube_video_selections (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    topic TEXT NOT NULL,
    query TEXT NOT NULL,
    videos_json TEXT NOT NULL, -- array JSON de objetos YouTubeVideoDTO
    created_at TEXT NOT NULL
);
```

- La columna `videos_json` almacena la lista completa (ordenada) de videos seleccionados. Uso de `json.dumps` (con `ensure_ascii=False`) similar a cómo se guardan `key_points`.
- Añadir helpers en `app/infrastructure/persistence.py`:
  - `save_video_selection(topic, query, videos) -> int`
  - `list_video_selections(limit, topic=None)`
  - `get_video_selection(selection_id)`

### Cambios al pipeline

1. Extender `RunExecutionRequest` (`backend/app/api/v1/schemas.py`) con `selection_id: int | None = None`.
2. En `endpoints.py`, si llega `selection_id`:
   - Se invoca `persistence.get_video_selection` para recuperar los videos (incluyendo metadata) y se pasa a `PipelineParameters`.
   - Si no existe selección, devolver 404 amigable.
3. `PipelineParameters` agrega `videos_override: list[dict] | None`. `run_pipeline` los usa para saltar `youtube_search_videos`.
4. Mantener `max_results` como fallback: si la selección tiene menos elementos que el `max_results` pedido, no se vuelve a buscar, sino que se trabaja únicamente con los seleccionados.
5. El pipeline sigue descargando comentarios con `fetch_comments` usando los IDs seleccionados.
6. Persistir en `executions` la relación con la selección (columna opcional `selection_id` o guardarlo en `executions` como metadata JSON) para auditoría futura.

### Consideraciones adicionales

- Manejar cuotas y cache: el endpoint de búsqueda debería propagar errores de cuota (`429/403`) con mensajes legibles para la UI.
- Validar que el backend siga respetando la clave `YOUTUBE_API_KEY` desde `.env`; no exponerla al frontend.

## Plan de implementación frontend

1. **Tipos y API client**
   - Crear `src/types/youtube.ts` con `YouTubeVideoResult` y `VideoSelection`.
   - Implementar `src/api/youtube.ts` con `searchVideos`, `createSelection`, `listSelections`, `getSelection`.
2. **Hook de estado**
   - `useYoutubeSearch` manejará query, loading, error, resultados y selección local (Set de IDs + arreglo ordenado).
   - `useVideoSelections` para poblar el dropdown reutilizable en `ExecutionForm`.
3. **Componentes nuevos**
   - `YouTubePage.tsx`: organiza encabezado, formulario, grid y panel lateral.
   - `YouTubeSearchForm`, `VideoCard`, `SelectionPanel`. Reutilizar estilos globales (`panel`, `grid`), añadiendo clases en `styles.css`.
4. **Integración con App**
   - Extender `App.tsx` para renderizar `<YouTubePage />` cuando `activeView === "youtube"`.
5. **Actualización del formulario Pipeline**
   - Añadir campos para `selection_id` y mostrar datos de la selección elegida (tema, número de videos).
   - Adaptar `RunExecutionRequest` en `frontend/src/types/execution.ts` y `ExecutionForm` para enviar `selection_id`.
   - Si existe selección, deshabilitar input `maxResults` y mostrar mensaje “Usando 8 videos seleccionados en Youtube”.
6. **Feedback visual**
   - Toast/Snackbar simple (puede reutilizar `window.alert` inicialmente) para confirmar “Selección guardada”.
7. **Responsividad**
   - En mobile, el panel lateral pasa debajo del grid y los cards usan `width: 100%`.

## Plan de implementación backend

1. Añadir modelos Pydantic `YouTubeVideoDTO` y `VideoSelectionResponse` en `app/api/v1/schemas.py`.
2. Extender `app/api/v1/endpoints.py` con los nuevos endpoints y validaciones.
3. Crear helpers en `app/infrastructure/persistence.py` + pruebas unitarias (similar a `tests/test_persistence_ideas.py`).
4. Actualizar `app/services/pipeline.py` y `app/api/v1/schemas.py` para soportar `selection_id`.
5. Añadir pruebas en `backend/tests/test_api.py` cubriendo:
   - Búsqueda de videos (mockeando `youtube_api.search_videos`).
   - Creación/listado de selecciones.
   - Ejecución del pipeline usando una selección.

## Testing y validaciones

- **Frontend**: pruebas de componentes con React Testing Library (al menos para `YouTubePage` estados vacíos/error) y validación de que el formulario bloquea `maxResults` cuando hay selección.
- **Backend**: pruebas unitarias de persistencia + API. Mockear llamadas reales a YouTube para no consumir cuota.
- **Flujos manuales**: smoke test (buscar → seleccionar → guardar → ejecutar pipeline) en ambientes dev/QA.

## Riesgos y preguntas abiertas

- ¿Debe haber límite máximo de selecciones guardadas por usuario/tema? Propuesta: limpiar registros >30 días o añadir endpoint `DELETE`.
- ¿Se necesita compartir selecciones entre usuarios concurrentes? Si se requiere multi-tenant habría que añadir columna `owner`.
- UX pendiente: arrastrar para reordenar puede posponerse; inicialmente se puede controlar el orden por secuencia de selección.
- Coste de cuota: usar el endpoint `videos.list` para estadísticas añade consumo adicional; se debe manejar gracefully cuando falle.

