# Orquestación multi-agente para OpenCode

Paquete reutilizable con un agente orquestador + 8 subagentes especializados,
basado en la configuración global (V2) de OpenCode.

## Contenido

```text
.
├── install.sh                        ← instalación en tu config global (~/.config/opencode/) (Linux/macOS)
├── install.ps1                       ← instalación en tu config global (Windows)
├── opencode-global.example.json      ← plantilla de opencode.json (referencia / instalación limpia)
├── plugin/                           ← plugin de auto-actualización (solo instalación global)
│   └── index.ts                      ← hace git pull del repo y recarga los agentes al abrir OpenCode
├── agents/                           ← orquestador + 8 subagentes compartidos por ambos usos
├── AGENTS.md                         ← guía de trabajo para las sesiones de OpenCode en este repo
├── LICENSE
└── proyecto/
    └── .opencode/                    ← cópialo tal cual a la raíz de un repositorio de equipo
        ├── opencode.json
        └── agents/
```

| Agente | Rol |
|---|---|
| `orchestrator` | Agente principal (`primary`): clasifica la tarea y delega |
| `code` | Programación: implementa, refactoriza, pruebas |
| `debug` | Diagnóstico y corrección de errores |
| `research` | Investigación y fuentes |
| `review` | Auditoría de código |
| `architect` | Diseño y planificación |
| `latex` | Documentación: redacta y edita informes en LaTeX (.tex) |
| `teacher` | Enseñanza: explica conceptos de forma didáctica a partir de un fichero de referencia, recurriendo a fuentes oficiales (Google Scholar, etc.) si falta información |
| `pdf2md` | Conversión: pasa un PDF a Markdown para que el resto de agentes lo interprete |

Los 8 subagentes llevan `steps` en el frontmatter (60 para `code`, `debug`
y `latex`, 30 para `research`, `review`, `architect`, `teacher` y `pdf2md`) para acotar su
esfuerzo, y todos incluyen las secciones de **directorio de trabajo** (ámbito
de lecturas, búsquedas y cambios) y de **ahorro de tokens (RTK)**. El
orquestador añade además sus secciones de contexto de directorio activo y de
reintento de subagentes.

Los cuatro agentes de solo lectura (`research`, `review`, `architect`, `teacher`) deniegan
además `shell` salvo una allowlist de solo lectura (`git status`, `git diff`,
`git log`, `git branch`, `ls`): así no pueden crear ni modificar ficheros por
la vía `shell` (el `edit: deny` solo cubre las herramientas de edición).

El agente `latex` es el único que puede escribir archivos (`.tex` y auxiliares
como `.bib`, `.sty`, `.cls`) además de `code` y `debug`; además tiene
permitidas las operaciones `git clone`, `git pull`, `git push` y `git remote`,
pero **únicamente** sobre el repositorio `https://github.com/ALVPI/PlantillaLaTeX`
(plantilla base para nuevos documentos; la autenticación es responsabilidad del
entorno).

## Opción A — Proyecto de equipo (sin instalar nada)

Copia `proyecto/.opencode/` a la raíz de tu repositorio y haz commit:

```sh
cp -R proyecto/.opencode /ruta/al/repo/
cd /ruta/al/repo && git add .opencode && git commit -m "Añade orquestación multi-agente de OpenCode"
```

Todo el que clone el repo y abra OpenCode ahí recibe los agentes y la config
automáticamente. No toca la configuración personal de nadie.

## Opción B — Config global personal (para cualquier directorio)

### Linux / macOS

```sh
git clone <este-repo> opencode-multiagente
cd opencode-multiagente && ./install.sh
```

El instalador:

1. Copia los agentes a `~/.config/opencode/agents/` (backup previo si sobrescribe).
2. Si no tienes `opencode.json`, la crea desde la plantilla.
3. Si ya la tienes: **respeta tu modelo, tu agente por defecto y tus permisos
   existentes**. Coloca el bloque del paquete **delante** de tus reglas y añade
   las que falten (deduplicadas): OpenCode aplica la última regla que
   coincide, así que las tuyas siguen ganando y el paquete no pierde su
   postura `ask`. Nunca borra ni debilita nada de lo que ya tengas.
4. Instala el **plugin de auto-actualización** en
   `~/.config/opencode/plugins/orquestador-sync/` con un `options.json` que
   apunta al remoto real de tu clon y a tu carpeta de agentes.

### Auto-actualización al abrir OpenCode

El plugin `orquestador-sync` se ejecuta cada vez que arranca OpenCode:

1. Hace `git fetch` + `git reset --hard` del repo en un clon dedicado
   (`~/.local/share/opencode/orquestador-repo`).
2. Copia a tu carpeta de agentes solo los `.md` cuyo contenido haya cambiado
   y llama a `ctx.agent.reload()`: los agentes nuevos se aplican sin
   reiniciar.

Notas:

- Si el `git pull` falla (sin red, repo privado sin auth), el plugin avisa en
  el log y **mantiene los agentes ya instalados**: nunca bloquea el arranque.
- El remoto por defecto es `https://github.com/ALVPI/Orquestador.git`; puedes
  sobrescribirlo editando `options.json` (`repository`, `branch`, `cloneDir`,
  `agentsDir`).
- Los cambios en los agentes del repo llegan así automáticamente. Los cambios
  en `install.sh`/`install.ps1` o en la plantilla de config sí requieren
  volver a ejecutar el instalador.
- Para desactivarlo: borra `~/.config/opencode/plugins/orquestador-sync/`.

### Windows

Instalación automática con PowerShell (compatible con Windows PowerShell 5.1
y PowerShell 7+):

```powershell
git clone <este-repo> opencode-multiagente
cd opencode-multiagente
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\install.ps1
```

> Si la ejecución de scripts está bloqueada, el `Set-ExecutionPolicy -Scope Process`
> anterior la habilita solo para esa sesión (no cambia la configuración del sistema).

Instalación manual (PowerShell):

```powershell
$src = (Resolve-Path .).Path
$config = if ($env:OPENCODE_CONFIG_DIR) { $env:OPENCODE_CONFIG_DIR } elseif (Test-Path "$env:APPDATA\opencode") { "$env:APPDATA\opencode" } else { "$env:USERPROFILE\.config\opencode" }
New-Item -ItemType Directory -Force -Path "$config\agents" | Out-Null
Copy-Item "$src\agents\*.md" "$config\agents\" -Force
if (-not (Test-Path "$config\opencode.json")) {
    Copy-Item "$src\opencode-global.example.json" "$config\opencode.json"
}
```

> Nota sobre la ruta de configuración en Windows: por defecto se usa
> `$env:APPDATA\opencode` si existe, y si no `$env:USERPROFILE\.config\opencode`
> (espejo de Unix). Puedes forzar una ruta con la variable de entorno
> `OPENCODE_CONFIG_DIR` o pasando `-ConfigDir` a `install.ps1`:
>
> ```powershell
> .\install.ps1 -ConfigDir "C:\ruta\a\config\opencode"
> ```

## Requisitos para quien lo usa

- OpenCode V2 (la config usa `permissions`, no las claves deprecadas de V1).
- Autenticar su propia cuenta de OpenCode una vez, para que el proveedor
  `opencode` (modelos de tier gratuito; el agente orquestador los enruta
  dinámicamente por tarea, ve MODEL ROUTER en `agents/orchestrator.md`,
  con fallback a `iceman-free` —y `big-pickle` si esa cuota también se
  agota— si el tier gratuito falla) esté disponible.
  El paquete **no incluye credenciales** y no debe incluirlas nunca.

## Seguridad

- No se comparte nunca tu `opencode.json` personal completo: borrarías la
  configuración del otro. Comparte la plantilla o usa el merge del instalador.
- Revisa el contenido antes de publicar el bundle: nada de rutas personales
  ni secretos. Reglas del paquete: `edit` en `allow` (operando sobre el cwd
  del proyecto invocado); `shell` en `ask`, con excepciones de solo lectura
  (`git status`, `git diff`, `git log`, `git branch`, `ls`) para no
  entorpecer el flujo; `subagent` en `allow` (delegación automática, solo se
  anuncia agente y modelo); `webfetch` y `external_directory` en
  `ask`. Ese bloque va **delante** de tus reglas propias: como OpenCode aplica
  la última regla que coincide, una regla tuya más concreta (`git push *` en
  `deny`, `edit` en `ask`…) sigue aplicándose y no se toca. El paquete **no**
  añade reglas `read` en blanco, así que la protección `.env` integrada de
  OpenCode sigue activa. En `shell`, la opción "Allow always" guarda prefijos
  de comando por proyecto.
