# Plan para aprovechar todo el ancho de la pantalla

## Diagnostico actual
- `App.tsx`, `HomePage.tsx`, `IdeasPage.tsx` y `YouTubePage.tsx` envuelven el contenido en `max-w-container` (definido en `tailwind.config.ts` como 1100px), lo que deja franjas laterales amplias en monitores >=1280px.
- Los paneles `glass-panel` se centran y heredan un ancho maximo rigido, por lo que las grillas `grid-cols-*` solo entran en juego hasta `xl` y nunca llegan a tres columnas completas.
- Componentes clave (`ExecutionForm`, `SelectionPanel`, `IdeasTable`, `YouTubeVideoCard`) apilan contenido verticalmente aun cuando existen datos que podrian mostrarse en paralelo, generando scroll innecesario.
- La densidad tipografica actual mantiene parrafos de 65-70 caracteres incluso en resoluciones grandes, restando espacio para datos secundarios (metricas, estados, resenas) que podrian convivir en la misma vista.

## Principios de diseno
- Layout liquido basado en 12 columnas con `gap` amplios (24-32px) para pantallas >=1280px y densidad compacta en <=1024px.
- Contenedores fluidos pero con limites de lectura locales: texto narrativo contenido en `max-w-prose`, datos tabulares ocupando toda la grilla disponible.
- Paneles laterales con comportamiento `sticky` para mantener a la vista acciones criticas y resumenes cuando se hace scroll vertical.
- Jerarquia clara a traves de fondidos y gradientes suaves, evitando bloques monotono de ancho completo; cada region debe tener suficiente "padding respirable" (32-40px) sin desaprovechar el viewport.

## Estrategia transversal
1. **Contenedor base fluido**
   - Agregar en `tailwind.config.ts` una clave `maxWidth: { 'content-xl': 'min(1600px, calc(100vw - 4rem))' }` y, opcionalmente, `content-2xl` para 1800px.
   - Sustituir en todas las paginas `max-w-container` por `max-w-content-xl` (o `max-w-none` con `px clamp`), acompanado de `px-6 lg:px-8 2xl:px-12` para conservar margenes equilibrados.
2. **Sistema de grillas**
   - Definir helpers reutilizables (`layout-grid` = `grid grid-cols-12 gap-6 lg:gap-8`) para componer cada seccion.
   - Utilizar spans (`col-span-12 lg:col-span-8 2xl:col-span-9`, etc.) para repartir cartas, tablas y paneles laterales.
3. **Paneles y tokens**
   - Permitir que `glass-panel` acepte `className` externos y aumentar `p-6` -> `p-7` en `2xl` para mantener proporcion.
   - Incluir variantes `dense` y `spacious` segun el tipo de contenido.
4. **Comportamiento responsive**
   - Introducir breakpoint `2xl` en Tailwind para reorganizar cards en 4 columnas (`2xl:grid-cols-4`), fijar paneles con `sticky top-28` y expandir formularios a dos filas.
   - Usar `max-h-[80vh] overflow-y-auto` en paneles laterales para eliminar scroll de la pagina principal.

## Acciones especificas por seccion
### Barra de navegacion global (`App.tsx`)
- Convertir el `nav` en `grid grid-cols-[auto_1fr_auto]` con acciones a la derecha (boton rapido "Ultima ejecucion" o breadcrumb).
- Hacer que los botones adopten un estado compacto en <=768px (icon-only) y expandido en >=1024px, usando todo el ancho disponible.

### Pagina YouTube (`YouTubePage.tsx`)
- **Hero**: dividir en dos columnas; texto descriptivo `col-span-7` y tarjetas de metricas (`videos guardados`, `selecciones activas`) `col-span-5` para completar el ancho.
- **Bloque de filtros**: reorganizar el formulario como `grid-cols-12` (campos principales `col-span-8`, controles secundarios `col-span-4`). Mostrar filtros avanzados (idioma, orden) en un panel lateral que aparece cuando el viewport lo permite.
- **Resultados + seleccion**: reemplazar el `flex` actual por `grid grid-cols-12 gap-6 2xl:gap-8`, donde los resultados ocupan `col-span-8` y `SelectionPanel` `col-span-4` con `sticky top-28` y altura controlada.
- **Tarjetas**: ampliar `grid` a `md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4`. En pantallas grandes, reorganizar cada `YouTubeVideoCard` con layout horizontal (thumbnail fijo de 200px + cuerpo libre) para ocupar el ancho y mostrar metadatos (engagement, idioma) sin saltos.
- **Resumen contextual**: agregar una barra sobre la grilla con chips (`resultados totales`, `seleccionados`, `limite restante`) alineada a la derecha para llenar espacio ocioso.

### Pagina Pipeline (`HomePage.tsx`)
- **Cabecera**: `grid grid-cols-12` con storytelling `col-span-7` y KPIs (`ultimo brief`, `estado API`, `tiempo promedio`) `col-span-5` en tarjetas estrechas.
- **ExecutionForm + BriefView**: agrupar en una sola grilla; formulario `col-span-7` y `BriefView` `col-span-5` con alturas iguales y contenido scrollable. Esto permite visualizar parametros e inmediatamente el resultado anterior sin desplazarse.
- **ExecutionList**: convertir la lista en tabla full width con `overflow-y-auto max-h-[70vh]` y columnas alineadas a la grilla (uso completo del ancho para columnas "Seleccion", "Estado", "Duracion", "Archivos").
- **Acciones rapidas**: anadir un panel lateral con botones flotantes (descargar CSV, abrir Markdown) visible en >=1280px para reducir clicks.

### Pagina Ideas (`IdeasPage.tsx`)
- **Filtros**: reorganizar formulario en `grid-cols-12`; inputs principales `col-span-4`, select `col-span-3`, acciones `col-span-5` con alineacion derecha para ocupar todo el row.
- **Layout principal**: `grid grid-cols-12 gap-6`, tabla `col-span-8 2xl:col-span-9` y `IdeaDetailPanel` `col-span-4 2xl:col-span-3` con `sticky top-24`. Esto mantiene el detalle visible mientras se navega.
- **IdeasTable**: habilitar `overflow-x-auto` y `min-w-[1000px]` para aprovechar el ancho en desktop, mostrando columnas adicionales (categoria, brief-id, fecha) que hoy no aparecen por falta de espacio.
- **Panel de detalle**: dividir la informacion en tabs horizontales (Resumen, Mensajes clave, Acciones) y usar el ancho sobrante para mostrar listas en dos columnas.

### Componentes transversales
- **glass-panel**: exponer props `variant="spacious"` para aumentar padding automaticamente en `2xl` sin escribir multiples clases.
- **SelectionPanel** y `IdeaDetailPanel`: limite superior `max-h-[80vh]` + `overflow-y-auto` + `sticky top-28` para fijarlos cuando el viewport es amplio.
- **YouTubeVideoCard** y `ExecutionList` items: agregar `grid grid-cols-[auto_1fr_auto]` para alinear acciones y cifras a la derecha, utilizando todo el ancho disponible de cada fila.

## Roadmap de implementacion
1. **Fase 1 – Fundaciones**: actualizar tokens en `tailwind.config.ts`, revisar `index.css` (nuevos helpers, variantes) y limpiar utilidades redundantes.
2. **Fase 2 – Paginas de alto impacto**: aplicar el nuevo layout en `YouTubePage.tsx` y `HomePage.tsx`; validar interacciones de seleccion y pipeline en >=1440px.
3. **Fase 3 – Pagina Ideas y componentes**: ajustar `IdeasPage.tsx`, `IdeasTable.tsx`, `IdeaDetailPanel.tsx` y paneles compartidos.
4. **Fase 4 – QA y pulido**: pruebas responsive (1024, 1280, 1440, 1920), verificacion de accesibilidad (focus visible, contraste) y retroalimentacion con stakeholders.

## Metricas y validacion
- **Uso del viewport**: porcentaje de ancho ocupado por contenido principal en >=1440px (objetivo >90%).
- **Reduccion de scroll**: Pipeline y YouTube deben resolverse en <=2 pantallas a 1440px.
- **Eficiencia**: tiempo medio para guardar seleccion + ejecutar pipeline (objetivo -20% tras redisenar).
- **Calidad visual**: Lighthouse "Best Practices" + "Accessibility" > 90; test manual de legibilidad en 4 resoluciones.
