import type { AIBackend, AIRequest, AIResult } from "./types";
import { AIError } from "./types";

/**
 * DEVELOPER TESTING ONLY. Runs the local `claude` CLI (Claude Code) in print
 * mode so features can be tried on a Claude subscription without API costs.
 * Desktop only; needs Claude Code installed and logged in.
 */
export interface ClaudeCodeOptions {
  path?: string;
  model?: string;
  timeoutMs?: number;
}

const URL_RE = /https?:\/\/[^\s)\]>"']+/g;

/** Parse `claude -p --output-format json` output. */
export function parseClaudeCodeOutput(stdout: string): AIResult {
  let data: any;
  try {
    data = JSON.parse(stdout.trim().split("\n").filter(Boolean).pop() ?? "");
  } catch {
    throw new AIError("Claude Code returned unexpected output: " + stdout.slice(0, 200));
  }
  if (data.is_error || data.subtype?.startsWith("error")) {
    throw new AIError("Claude Code error: " + (data.result ?? data.subtype));
  }
  const text = String(data.result ?? "").trim();
  const urls = Array.from(new Set(text.match(URL_RE) ?? []));
  return { text, sources: urls.map((url) => ({ title: url, url })) };
}

async function exists(path: string): Promise<boolean> {
  try {
    return await IOUtils.exists(path);
  } catch {
    return false;
  }
}

declare const IOUtils: any;
declare const PathUtils: any;

export async function findClaudeBinary(configured?: string): Promise<string> {
  if (configured) {
    if (await exists(configured)) return configured;
    throw new AIError(`Claude Code not found at ${configured}`);
  }
  const home = PathUtils.homeDir;
  const candidates = [
    `${home}/.local/bin/claude`,
    `${home}/.claude/local/claude`,
    "/opt/homebrew/bin/claude",
    "/usr/local/bin/claude",
    "/usr/bin/claude",
  ];
  for (const c of candidates) if (await exists(c)) return c;
  throw new AIError("Could not find the `claude` CLI. Set its full path in Settings → AI Features (run `which claude` in Terminal).");
}

export class ClaudeCodeBackend implements AIBackend {
  readonly name = "Local Claude Code (developer)";

  constructor(private opts: ClaudeCodeOptions) {}

  async complete(req: AIRequest): Promise<AIResult> {
    const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
    const command = await findClaudeBinary(this.opts.path);
    const home = PathUtils.homeDir;
    const dir = command.slice(0, command.lastIndexOf("/"));
    // GUI apps on macOS don't inherit the shell PATH; `claude` may need `node` on it.
    const PATH = [dir, `${home}/.local/bin`, "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin",
      Services.env.get("PATH")].filter(Boolean).join(":");

    const args = ["-p", "--output-format", "json", "--system-prompt", req.system,
      "--disallowedTools", "Bash,Edit,Write,NotebookEdit,Task"];
    if (req.webSearch) args.push("--allowedTools", "WebSearch,WebFetch");
    if (this.opts.model) args.push("--model", this.opts.model);

    const proc = await Subprocess.call({
      command,
      arguments: args,
      environment: { PATH },
      environmentAppend: true,
      stderr: "pipe",
      workdir: PathUtils.tempDir,
    });
    const timer = setTimeout(() => proc.kill(), this.opts.timeoutMs ?? 5 * 60_000);
    const onAbort = () => proc.kill();
    req.signal?.addEventListener("abort", onAbort);
    try {
      await proc.stdin.write(req.prompt);
      await proc.stdin.close();
      let stdout = "";
      let stderr = "";
      const readAll = async (pipe: any, push: (s: string) => void) => {
        let chunk: string;
        while ((chunk = await pipe.readString())) push(chunk);
      };
      await Promise.all([readAll(proc.stdout, (s) => (stdout += s)), readAll(proc.stderr, (s) => (stderr += s))]);
      const { exitCode } = await proc.wait();
      if (exitCode !== 0 && !stdout.trim()) {
        throw new AIError(`Claude Code exited with code ${exitCode}: ${stderr.slice(0, 300)}`);
      }
      return parseClaudeCodeOutput(stdout);
    } finally {
      clearTimeout(timer);
      req.signal?.removeEventListener("abort", onAbort);
    }
  }
}
