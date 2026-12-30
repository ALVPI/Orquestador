# AGENTS.md

Guía de trabajo para sesiones de OpenCode en este repositorio. Contenido en español: mantén ese idioma en los ficheros del paquete.

## Qué es este repo

No es una aplicación: es un **bundle de configuración** para OpenCode V2 (orquestador + 8 subagentes). No hay builds, tests, CI ni toolchain.

- `agents/` — 9 ficheros `.md` con frontmatter (`description`, `mode`, `model`, `steps`, `permissions`): `orchestrator` (`mode: primary`, sin `model` ni `steps`: hereda el modelo de la config) + `code`, `debug`, `research`, `review`, `architect`, `latex`, `teacher`, `pdf2md` (todos `mode: subagent`; `steps` 60 para `code`/`debug`/`latex` y 30 para los otros cinco; `research`/`review`/`architect`/`teacher` deniegan `edit` y `shell` salvo allowlist de solo lectura — `git status/diff/log/branch`, `ls` — para que no puedan escribir por la vía `shell`; `latex` puede editar `.tex` y auxiliares; `pdf2md` puede editar y ejecutar solo las herramientas de conversión — `markitdown`/`pdftotext`/`pandoc`/`pdfinfo`/`file`/`wc`/`command -v`/`ls`).
- `plugin/index.ts` — plugin `orquestador-sync` de auto-actualización: al arrancar OpenCode hace fetch/reset de un clon dedicado del repo, copia los `.md` de `agents/` que hayan cambiado a la config global y llama a `ctx.agent.reload()`. Si el git falla, avisa en el log y mantiene los agentes instalados. `install.sh`/`install.ps1` lo copian a `<config>/plugins/orquestador-sync/` junto a un `options.json` con el remoto real del clon y `agentsDir` destino. Solo aplica a la instalación global (Opción B); la Opción de proyecto de equipo se actualiza con el propio git del repo.
- `proyecto/.opencode/` — variante que se copia tal cual a la raíz de un repo de equipo: `opencode.json` + copia de los agentes.
- `opencode-global.example.json` — plantilla para instalación en config global.
- `install.sh` / `install.ps1` — instalación en `~/.config/opencode/` (Linux/macOS y Windows).

## Sincronización obligatoria (lo más fácil de olvidar)

Existen **dos copias** de cada agente y de la configuración; al editar uno hay que aplicar el cambio importándolo de su origen:

- `agents/*.md` ↔ `proyecto/.opencode/agents/*.md` (idénticos hoy; verificar con `diff -rq agents proyecto/.opencode/agents`).
- `opencode-global.example.json` ↔ `proyecto/.opencode/opencode.json` (idénticos hoy).
- `~/.config/opencode/agents/*.md` es una **tercera copia** (lo que realmente se ejecuta cuando abres OpenCode en cualquier sitio). Si editas ahí directamente o instalas con `install.sh`, arrastra ese cambio a `agents/` y a `proyecto/.opencode/agents/` antes de terminar: es exactamente así como quedaron fuera del repo las secciones de contexto de directorio, RTK y reintentos del orquestador.

Tras cualquier cambio, ejecuta esas comparaciones y aplica la edición en ambas copias antes de terminar. Además, el enrutado de modelos es dinámico (regla MODEL ROUTER en `agents/orchestrator.md`): los 5 subagentes NO fijan `model` en su frontmatter — el orquestador pasa el modelo en cada delegación (con fallback a `opencode/iceman-free` y, si esa cuota también se agota, `opencode/big-pickle`) —; el campo `model` de ambos `opencode.json` solo fija el modelo del orquestador. Los IDs de los tiers gratuitos cambian a menudo: verifica el catálogo actual (`tools.opencode.models` filtrando coste 0) antes de editar la matriz. Además, el orquestador auto-valida y auto-reconstruye la matriz en PHASE 0 de cada sesión (sección 3 → "Validación y reconstrucción de la matriz"), sustituyendo los modelos retirados por candidatos activos y notificando los cambios.

## Config y permisos

- La config es **OpenCode V2**: `permissions` es una lista `{action, resource, effect}`. No uses claves deprecadas de V1.
- `default_agent: orchestrator`; `edit` en `allow` y `shell` en `ask` con allowlist de solo lectura (`git status/diff/log/branch`, `ls`); ambos heredan el cwd del proyecto invocado; `external_directory` y `webfetch` en `ask`.
- La delegación a subagentes es automática: `subagent` está en `allow` (no hay prompt de permiso), y el orquestador solo anuncia agente y modelo antes de delegar (reglas completas en `agents/orchestrator.md` §4). Siguen pidiendo aprobación las operaciones destructivas, `git` de escritura y las escrituras fuera del directorio activo.
- OpenCode recarga la config automáticamente al guardar; no hace falta reiniciar.

## Probar install.sh sin tocar tu config real

```sh
OPENCODE_CONFIG_DIR=/tmp/test-opencode ./install.sh
```

Nunca lo ejecutes contra un `~/.config/opencode` de desarrollo sin querer: el instalador sobrescribe agentes (hace backup, pero igualmente). Su comportamiento de merge respeta `default_agent` y el modelo existentes del usuario, coloca el bloque de permisos del paquete **delante** de los suyos (gana la última regla que coincide: sus reglas siguen aplicándose y el `ask` del paquete no se pierde) y deduplica.

## Testing

- Las pruebas se realizan en `/tmp/` (y su equivalente canónico `/private/tmp/` en macOS). No escribas ficheros de prueba dentro del repo ni en rutas del usuario.
- El acceso a `/tmp/*` y `/private/tmp/*` está permitido sin verificación (`external_directory` → `allow`), para que `mkdir`, `touch`, `head`, `tail`, `npm` y otros comandos típicos de prueba no requieran aprobación cuando operen dentro de esas rutas.
- Los comandos que accedan a otras rutas siguen sujetos a las reglas de permisos habituales.

## Contexto persistente (Obsidian / vault)

- Este repo puede abrirse como vault de Obsidian (Obsidian Sync) para sincronizar contexto entre PCs. `.obsidian/` está en `.gitignore`.
- Carpeta de contexto (ruta relativa al workspace, sin rutas personales): `contexto-opencode/`.
  - `contexto-opencode/estado.md` — estado y decisiones vigentes.
  - `contexto-opencode/preferencias.md` — preferencias del usuario.
  - `contexto-opencode/sesiones/` — resúmenes de sesión (`YYYY-MM-DD-<tema>.md`).
- El orquestador (PHASE 0) lee `estado.md` y `preferencias.md` si existen; al cerrar tareas relevantes (PHASE 7) actualiza estado/preferencias y puede crear un resumen de sesión. No se guardan secretos ni rutas personales.

## Reglas del paquete

- Jamás incluir credenciales, rutas personales ni el `opencode.json` personal completo; compartir solo la plantilla o pasar por el merge del instalador.
- Los comandos de uso e instalación documentados en `README.md` son la fuente de verdad; mantén el README y estos ficheros coherentes.
