Endpoints listos:

Añadir en backend/app/api/v1/schemas.py (line 6) dos modelos nuevos: IdeaSummary (campos id, brief_id, title, hook, tags, novelty, feasibility, estimated_ctr, production_time_minutes) y IdeaDetail, que extienda lo anterior con key_points, cta, thumbnail_prompt, angle, source_videos, evidence.

Crear helpers en backend/app/infrastructure/persistence.py (line 129):
list_ideas(*, brief_id: int | None, limit: int, offset: int) que haga SELECT sobre ideas, convierta las columnas JSON (key_points, tags, source_videos, evidence) usando json.loads, y retorne tuplas simples.
get_idea(idea_id: int) que recupere una fila por id, haga la misma conversión y devuelva None si no existe.

Exponer en backend/app/api/v1/endpoints.py (line 44):
@router.get("/ideas", response_model=list[IdeaSummary]): acepta brief_id opcional, limit (<=100) y offset; delega en persistence.list_ideas y mapea a IdeaSummary. Sirve para mostrar en la UI el catálogo de ideas de todos los briefs o de uno específico.
@router.get("/ideas/{idea_id}", response_model=IdeaDetail): recupera un registro puntual vía persistence.get_idea; si no existe, lanza HTTPException(status_code=404).

Definir los modelos en schemas y las nuevas funciones en persistence.
Implementar los endpoints con validación de parámetros (mínimo limit>=1, offset>=0) y manejo de errores 404/400.
Escribir pruebas unitarias rápidas para list_ideas/get_idea y tests de integración FastAPI (por ejemplo con TestClient) que cubran filtros y resultado vacío.

