// 轻量级 HTTP 状态服务，随 MCP Server 一起启动
// 提供执行状态的 REST API 供前端可视化消费
import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { readdir, readFile, writeFile, unlink, mkdir } from "fs/promises";
import { join, resolve } from "path";

const EXECUTIONS_DIR = resolve(process.env.EXECUTIONS_DIR ?? join(process.cwd(), "..", "executions"));
const WORKFLOWS_DIR = resolve(process.env.WORKFLOWS_DIR ?? join(process.cwd(), "..", "workflows"));
const SKILLS_DIR = resolve(process.env.SKILLS_DIR ?? join(process.cwd(), "..", "skills"));
const PORT = parseInt(process.env.STATUS_PORT ?? "3001", 10);

function setCors(res: ServerResponse): void {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function json(res: ServerResponse, data: unknown, status = 200): void {
  setCors(res);
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

/** 读取请求体 JSON */
function readBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => { body += chunk; });
    req.on("end", () => {
      try { resolve(JSON.parse(body)); } catch { reject(new Error("Invalid JSON")); }
    });
    req.on("error", reject);
  });
}

export function startStatusServer(): void {
  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === "OPTIONS") {
      setCors(res);
      res.writeHead(204);
      res.end();
      return;
    }

    const url = req.url ?? "/";

    // GET / — 健康检查
    if (url === "/" || url === "/health") {
      json(res, { status: "ok", service: "workflow-status-server" });
      return;
    }

    // GET /executions — 列出所有执行实例（按更新时间倒序）
    if (url === "/executions") {
      try {
        const files = await readdir(EXECUTIONS_DIR);
        const executions = await Promise.all(
          files
            .filter((f) => f.endsWith(".json"))
            .map(async (f) => {
              try {
                const raw = await readFile(join(EXECUTIONS_DIR, f), "utf-8");
                const data = JSON.parse(raw) as Record<string, unknown>;
                return {
                  executionId: data.executionId,
                  workflowId: data.workflowId,
                  status: data.status,
                  currentNodeId: data.currentNodeId,
                  completedNodes: (data.completedNodes as string[]) ?? [],
                  failedNodes: (data.failedNodes as string[]) ?? [],
                  startedAt: data.startedAt,
                  updatedAt: data.updatedAt,
                };
              } catch {
                return null;
              }
            })
        );
        const valid = executions
          .filter(Boolean)
          .sort(
            (a, b) =>
              new Date(b!.updatedAt as string).getTime() -
              new Date(a!.updatedAt as string).getTime()
          );
        json(res, { executions: valid });
      } catch {
        json(res, { executions: [] });
      }
      return;
    }

    // GET /executions/:id — 获取完整执行状态
    const match = url.match(/^\/executions\/([^/?]+)$/);
    if (match) {
      const id = match[1];
      try {
        const raw = await readFile(join(EXECUTIONS_DIR, `${id}.json`), "utf-8");
        json(res, JSON.parse(raw));
      } catch {
        json(res, { error: "Not found" }, 404);
      }
      return;
    }

    // GET /workflows/:id — 获取工作流定义（供执行监控显示完整节点列表）
    const wfMatch = url.match(/^\/workflows\/([^/?]+)$/);
    if (wfMatch) {
      const id = wfMatch[1];

      // POST /workflows/:id 或 PUT /workflows/:id — 保存工作流到磁盘
      if (req.method === "POST" || req.method === "PUT") {
        try {
          const body = await readBody(req) as Record<string, unknown>;
          // 校验基本结构
          if (!body.id || !Array.isArray(body.nodes)) {
            json(res, { error: "Invalid workflow: missing id or nodes" }, 400);
            return;
          }
          const filePath = join(WORKFLOWS_DIR, `${id}.json`);
          await writeFile(filePath, JSON.stringify(body, null, 2), "utf-8");
          json(res, { ok: true, id, path: filePath });
        } catch (e) {
          json(res, { error: String(e) }, 500);
        }
        return;
      }

      // DELETE /workflows/:id — 从磁盘删除工作流
      if (req.method === "DELETE") {
        try {
          await unlink(join(WORKFLOWS_DIR, `${id}.json`));
          json(res, { ok: true, id });
        } catch {
          json(res, { error: "Not found" }, 404);
        }
        return;
      }

      // GET /workflows/:id
      try {
        const raw = await readFile(join(WORKFLOWS_DIR, `${id}.json`), "utf-8");
        json(res, JSON.parse(raw));
      } catch {
        json(res, { error: "Not found" }, 404);
      }
      return;
    }

    // GET /workflows — 列出所有工作流
    if (url === "/workflows") {
      try {
        const files = await readdir(WORKFLOWS_DIR);
        const workflows = await Promise.all(
          files.filter((f) => f.endsWith(".json")).map(async (f) => {
            try {
              const raw = await readFile(join(WORKFLOWS_DIR, f), "utf-8");
              const wf = JSON.parse(raw) as Record<string, unknown>;
              return { id: wf.id, name: wf.name, description: wf.description, nodeCount: (wf.nodes as unknown[])?.length ?? 0 };
            } catch { return null; }
          })
        );
        json(res, { workflows: workflows.filter(Boolean) });
      } catch {
        json(res, { workflows: [] });
      }
      return;
    }

    // POST /skills/:name — 将技能包内容写入磁盘（供 MCP Server 执行时读取）
    const skillWriteMatch = url.match(/^\/skills\/([^/?]+)$/);
    if (skillWriteMatch && (req.method === "POST" || req.method === "PUT")) {
      const name = skillWriteMatch[1];
      try {
        const body = await readBody(req) as Record<string, unknown>;
        if (typeof body.content !== "string") {
          json(res, { error: "Missing content field" }, 400);
          return;
        }
        const skillDir = join(SKILLS_DIR, name);
        await mkdir(skillDir, { recursive: true });
        await writeFile(join(skillDir, "SKILL.md"), body.content as string, "utf-8");
        json(res, { ok: true, name, path: join(skillDir, "SKILL.md") });
      } catch (e) {
        json(res, { error: String(e) }, 500);
      }
      return;
    }

    // DELETE /skills/:name — 删除技能包目录中的 SKILL.md
    if (skillWriteMatch && req.method === "DELETE") {
      const name = skillWriteMatch![1];
      try {
        await unlink(join(SKILLS_DIR, name, "SKILL.md"));
        json(res, { ok: true, name });
      } catch {
        json(res, { error: "Not found" }, 404);
      }
      return;
    }
  });

  server.listen(PORT, "127.0.0.1", () => {
    process.stderr.write(`[workflow-status] HTTP server listening on http://localhost:${PORT}\n`);
  });

  server.on("error", (err: Error) => {
    process.stderr.write(`[workflow-status] Server error: ${err.message}\n`);
  });
}
