# Plan: Youtube como landing y briefings solo desde selecciones manuales

## Objetivos
- Cambiar la vista inicial de la SPA a la pestaña `Youtube` para forzar que el usuario construya una selección antes de usar el pipeline.
- Hacer que el formulario de la página Pipeline únicamente dispare ejecuciones cuando hay una selección manual guardada y propagada desde la pestaña Youtube.
- Sincronizar backend y frontend para que `selection_id` sea obligatorio tanto a nivel de API como en la lógica interna del pipeline.

## Estado actual
- `frontend/src/App.tsx` arranca con `activeView = "pipeline"`, por lo que el usuario puede llegar al formulario sin pasar por Youtube.
- `ExecutionForm` permite ejecutar el pipeline con inputs libres (`max_results`, `comments_per_video`) y la selección es opcional; sólo cambia el número de videos si existe `selectionDetail`.
- El backend (schemas FastAPI y `PipelineParameters`) acepta `selection_id` opcional. Si no llega, `run_pipeline` hace búsquedas y comentarios automáticamente.

## Cambios propuestos

### Frontend
1. **App.tsx**  
   - Ajustar `useState<ActiveView>` para que el valor inicial sea `"youtube"`.  
   - Mantener `handleGoToPipeline` pero revisar que cualquier navegación programática (botón "Pipeline" o `onUseSelection`) siempre limpie `pendingSelectionId`.

2. **HomePage y ExecutionForm**  
   - Cambiar las cadenas del encabezado y del campo de selección a “obligatoria”.  
   - Inicializar `selectionId` con `initialSelectionId` cuando exista y ejecutar `handleSelectionChange` inmediatamente para precargar detalles, bloqueando el submit hasta que `selectionDetail` esté listo.  
   - Validar en `handleSubmit` que `selectionDetail` no sea `null` y mostrar un mensaje de error (o deshabilitar el botón) cuando no haya selección.  
   - Eliminar el input editable de `max_results`; sustituirlo por un texto/`readOnly input` que muestre el `video_count` proveniente de la selección.  
   - Mantener `comments_per_video` como parámetro configurable, pero dejar claro que los videos provienen de la selección.  
   - Reforzar el CTA “Ir a pestaña Youtube” para facilitar el flujo cuando alguien llegue sin selección.

3. **Tipos y API cliente**  
   - Actualizar `RunExecutionRequest` en `frontend/src/types/execution.ts` para que `selection_id` sea requerido y eliminar la rama que dependía de `max_results` libres.  
   - Propagar el nuevo tipo a `useExecutions` y `triggerExecution` asegurando que siempre se envíe `selection_id` y `max_results` derive de la selección.  
   - Considerar mostrar un `toast`/mensaje de error específico cuando el backend responda 404 al intentar usar un `selection_id` inexistente.

4. **Flujo YouTube → Pipeline**  
   - Mantener `onUseSelection` en `SelectionPanel`, pero resetear errores o estados del formulario al aterrizar en Pipeline (ej. limpiar `topic` sólo si tiene sentido).  
   - Asegurarse de que, al cambiar de selección manual, `selectionDetail.video_count` refresque el resumen para que el usuario sepa cuántos videos se usarán.

### Backend
1. **Schemas FastAPI (`app/api/v1/schemas.py`)**  
   - Cambiar `RunExecutionRequest.selection_id` a campo obligatorio (`Field(..., ge=1)`) y documentar que `max_results` ya no se usa cuando hay selección (se puede mantener para compatibilidad pero ignorarlo).  
   - Ajustar los modelos compartidos (`RunExecutionResponse`) si se desea reflejar que siempre habrá `selection_id`.

2. **Endpoint `/executions` (`app/api/v1/endpoints.py`)**  
   - Validar tempranamente que la selección exista; si `persistence.get_video_selection` devuelve `None`, responder con 404.  
   - Asignar `videos_override` obligatorio antes de armar `PipelineParameters`. En caso de que la selección esté corrupta (sin videos), retornar 400 con un mensaje claro.

3. **Servicio del pipeline (`app/services/pipeline.py`)**  
   - Modificar `PipelineParameters`/`run_pipeline` para que, si `selection_id` es requerido, lanzar un error explícito cuando `videos_override` sea `None`.  
   - Registrar siempre el `selection_id` en la ejecución guardada (ya existe, sólo verificar que las migraciones estén aplicadas).

4. **Persistencia y validaciones**  
   - Revisar que `youtube_video_selections` garantice al menos un video (ya lo hace `save_video_selection`), pero añadir tests que aseguren que al recuperar la selección también se conserva el orden.

5. **Pruebas**  
   - Actualizar `backend/tests/test_api.py` y cualquier otro spec para enviar siempre `selection_id` y verificar que la respuesta falla sin él (status 422).  
   - Añadir prueba negativa para el nuevo error cuando la selección no existe o no tiene videos.  
   - Ajustar snapshots/mocks en `tests/test_pipeline_service.py` para cubrir el flujo con `videos_override` obligatorio.

## Validación y riesgos
- **Frontend**: smoke test manual (guardar selección en Youtube, usar “Usar en Pipeline”, verificar que el formulario bloquea el submit sin selección y que se envía el ID correcto). Ejecutar `npm run lint`/`npm run test` si existen.  
- **Backend**: correr suite `pytest` completa y, si aplica, probar el endpoint con `httpie/curl` enviando payload sin `selection_id` para confirmar que responde 422.  
- **Riesgos**: usuarios que tenían ejecuciones sin selección pueden intentar reejecutar desde historial → agregar copy en UI para guiarlos; asegurar migraciones/seed actualizados para que existan selecciones de prueba en entornos de staging.
