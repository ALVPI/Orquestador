import { Plugin } from "@opencode/plugin"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import fs from "node:fs/promises"
import path from "node:path"
import os from "node:os"

const run = promisify(execFile)

// Opcionales, sobrescribibles con un options.json al lado de este fichero
// (install.sh lo genera con la URL real del remoto y la ruta de destino).
interface Options {
  repository?: string
  branch?: string
  cloneDir?: string
  agentsDir?: string
}

const DEFAULTS: Required<Options> = {
  repository: "https://github.com/ALVPI/Orquestador.git",
  branch: "main",
  cloneDir: path.join(os.homedir(), ".local", "share", "opencode", "orquestador-repo"),
  agentsDir: path.join(os.homedir(), ".config", "opencode", "agents"),
}

async function loadOptions(): Promise<Required<Options>> {
  try {
    const url = new URL("./options.json", import.meta.url)
    const raw = await fs.readFile(url, "utf8")
    const parsed = JSON.parse(raw) as Options
    return { ...DEFAULTS, ...Object.fromEntries(Object.entries(parsed).filter(([, v]) => v != null)) }
  } catch {
    return { ...DEFAULTS }
  }
}

async function git(args: string[], cwd?: string): Promise<string> {
  const { stdout } = await run("git", args, {
    cwd,
    timeout: 30_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  })
  return stdout.trim()
}

// Copia solo los .md cuyo contenido difiera; devuelve los que cambió.
async function syncAgents(srcDir: string, destDir: string): Promise<string[]> {
  const changed: string[] = []
  let entries: string[]
  try {
    entries = await fs.readdir(srcDir)
  } catch {
    return changed
  }
  await fs.mkdir(destDir, { recursive: true })
  for (const name of entries) {
    if (!name.endsWith(".md")) continue
    const from = path.join(srcDir, name)
    const to = path.join(destDir, name)
    const [src, dst] = await Promise.all([
      fs.readFile(from),
      fs.readFile(to).catch(() => null),
    ])
    if (!dst || !src.equals(dst)) {
      await fs.writeFile(to, src)
      changed.push(name)
    }
  }
  return changed
}

export default Plugin.define({
  id: "orquestador-sync",
  async setup(ctx) {
    const opts = await loadOptions()
    const log = (msg: string) => console.log(`[orquestador-sync] ${msg}`)
    const warn = (msg: string) => console.warn(`[orquestador-sync] ${msg}`)

    try {
      // 1) Asegurar el clon dedicado (solo lectura: es la caché de la actualización).
      try {
        await fs.access(path.join(opts.cloneDir, ".git"))
        await git(["fetch", "origin", opts.branch], opts.cloneDir)
        // Reset determinista al remoto: el clon es una caché nuestra, nunca tiene
        // cambios locales propios, así evitamos fallos de ff-only por divergencia.
        await git(["reset", "--hard", `origin/${opts.branch}`], opts.cloneDir)
      } catch {
        await fs.mkdir(path.dirname(opts.cloneDir), { recursive: true })
        await git([
          "clone",
          "--branch",
          opts.branch,
          "--single-branch",
          opts.repository,
          opts.cloneDir,
        ])
      }

      // 2) Sincronizar agentes instalados desde el clon.
      const changed = await syncAgents(path.join(opts.cloneDir, "agents"), opts.agentsDir)
      if (changed.length > 0) {
        await ctx.agent.reload()
        log(`agentes actualizados: ${changed.join(", ")}`)
      } else {
        log("sin cambios en los agentes")
      }
    } catch (err) {
      // Nunca bloquea el arranque: los agentes ya instalados siguen funcionando.
      warn(`actualizacion fallida (se mantienen los agentes instalados): ${err instanceof Error ? err.message : String(err)}`)
    }
  },
})
