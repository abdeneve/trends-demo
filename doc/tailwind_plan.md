# Plan de integracion de Tailwind CSS

## Objetivos
- Modernizar la capa visual del frontend para reutilizar tokens y patrones sin mantener reglas CSS personalizadas dispersas.
- Aprovechar utilidades responsive/dark mode de Tailwind para iterar mas rapido en la pestana Pipeline, Ideas y Youtube.
- Reducir deuda tecnica centralizando tipografias, colores y componentes en un unico sistema.

## Estado actual
- El bundle React+Vite importa `./styles.css`, donde conviven resets, componentes y helpers (`container`, `panel`, `app-nav`, etc.).
- Formularios, listas y cards dependen de clases globales; cualquier estado nuevo implica agregar reglas manuales.
- El dark theme se logra con colores hardcodeados (`#0f172a`, `#1e293b`, `#6366f1`, etc.) sin tokens reutilizables.

## Pasos de implementacion
1. **Instalacion**
   - `npm install -D tailwindcss postcss autoprefixer`.
   - `npx tailwindcss init -p` para generar `tailwind.config.ts` y `postcss.config.js`.
2. **Bootstrap de estilos**
   - Crear/renombrar `src/index.css` (o reutilizar `styles.css`) con `@tailwind base; @tailwind components; @tailwind utilities;`.
   - Mover gradualmente reglas existentes a `@layer base/components` o eliminarlas cuando haya equivalentes en utilidades.
3. **Configurar theme**
   - En `tailwind.config.ts`, definir `content: ["./index.html", "./src/**/*.{ts,tsx}"]`.
   - Extender `theme` con:
     - Colores del dark theme (`background`, `surface`, `muted`, `accent`, estados success/warn/error).
     - `fontFamily.sans = ["Inter", "system-ui", ...]`.
     - `boxShadow.panel`, `borderRadius.xl`, `maxWidth.container`, `gridTemplateColumns` personalizados para cards.
   - Opcional: `plugins: [require("@tailwindcss/forms")]` para inputs consistentes.
4. **Migracion incremental**
   - **Wrappers globales**: reescribir `container`, `panel`, navegacion y botones como utilidades (o helpers en `@layer components`).
   - **Formularios** (`ExecutionForm`, `YouTubeSearchForm`): usar `grid grid-cols-3 gap-5`, manejar estados `disabled`, `focus-visible` con clases.
   - **Listas/tablas** (`ExecutionList`, `BriefView`): aprovechar `divide-y`, `hover:bg-primary/10`, badges con `rounded-full px-3 py-1`.
   - **Pagina Youtube**: `flex flex-col xl:flex-row gap-6`, grid responsivo `grid-cols-[repeat(auto-fit,minmax(260px,1fr))]`, cards con `bg-surface/70 backdrop-blur`.
   - Ir borrando reglas legacy a medida que cada componente se cubra con Tailwind para evitar solapes.
5. **Utilidades custom**
   - Si se requiere la gradiente del boton principal, declararla en `@layer utilities` (`.btn-primary { @apply bg-gradient-to-r from-primary to-secondary ... }`).
   - Mantener pocas clases semanticas para patrones repetidos (chips de estado, paneles, etc.) documentadas en el mismo archivo.
6. **Validacion**
   - Ejecutar `npm run dev` tras cada bloque migrado y revisar breakpoints (>=1280px, 900px, 600px) usando variantes `xl:`, `lg:`, `md:`, `sm:`.
   - Ajustar pruebas de componentes si alguna snapshot/clase cambia. Anadir notas en `doc/doc_pestana_youtube.md` sobre como seleccionar clases Tailwind para nuevas features.

## Riesgos y mitigaciones
- **Aumento del bundle**: asegurarse de que `content` cubre solo archivos reales para que Purge elimine utilidades no usadas.
- **Inconsistencias temporales**: migrar por componentes completos para evitar mezclar estilos viejos/nuevos en el mismo bloque.
- **Colores duplicados**: definir todos los hex en `tailwind.config.ts` antes de migrar, evitando repetir literales en JSX.
- **Aprendizaje del equipo**: documentar en README los patrones aprobados (botones, paneles, tarjetas) y cuando usar `@layer components` vs. utilidades inline.
