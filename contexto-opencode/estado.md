# Estado del proyecto

> Contexto persistente para sesiones de OpenCode. Actualizar al cerrar tareas relevantes.

## Estado actual

- Configurado vault Obsidian para persistir contexto entre PCs (Obsidian Sync).
- Estructura `contexto-opencode/` creada (estado, preferencias, sesiones).
- Orquestador actualizado (PHASE 0/PHASE 7) para leer/actualizar contexto persistente.

## Decisiones vigentes

- El repo se usa como vault de Obsidian (carpeta abierta como vault) y se sincroniza con Obsidian Sync.
- `contexto-opencode/` es la ruta relativa de contexto (portátil, sin rutas personales).
- Comportamiento versionado en git; contexto sincronizado por Obsidian Sync (evitar ediciones simultáneas en dos PCs sobre los mismos ficheros).
- `.obsidian/` ignorado por git.

## Pendientes

- En cada PC nuevo: instalar Obsidian + OpenCode, activar Obsidian Sync sobre este vault, clonar/actualizar el repo y ejecutar `install.sh` (o Opción A).
- Confirmar en Obsidian que el vault está registrado en Obsidian Sync.
