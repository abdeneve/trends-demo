Plan de Migración

Extraer la lógica de run.py a módulos de servicio reutilizables, manteniendo el CLI como cliente thin que llame al backend o al nuevo servicio.

Montar FastAPI + routers, definir esquemas Request/Response reutilizando los modelos actuales (o modelos derivados) y escribir pruebas unitarias para servicios y endpoints.

Implementar tabla de ejecuciones (id, topic, estado, timestamps) para respaldar colas y actualización en la UI.
Construir frontend con componentes tipados (TypeScript) alineados a los response models; configurar .env para apuntar al backend.

Vista General

trends-demo/
  backend/
    app/
      api/...
      agents/...
      core/...
      domain/...
      infrastructure/...
      services/...
      workflows/...
    tests/
    pyproject.toml
    uv.lock
  frontend/
    src/
      api/
      components/
      pages/
      state/
      types/
      utils/
    public/
    package.json
    tsconfig.json
    vite.config.ts
  docs/
  README.md