import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { buildAnalyzeSessionOutput } from "../core/report.js";
export { buildAnalyzeSessionOutput } from "../core/report.js";
import {
  readClaudeCodeSessionUsage,
  ClaudeCodeLogsError,
} from "../session/claudeCodeLogs.js";
import { analyzeSessionInputShape } from "../types/index.js";
export function registerAnalyzeSessionTool(server: McpServer): void {
  server.registerTool(
    "analyze_claude_code_session",
    {
      title: "Analisar sessao do Claude Code",
      description:
        "Le os logs locais do Claude Code e calcula a pegada ecologica com os " +
        "tokens REAIS registrados na sessao, em vez de numeros estimados.",
      inputSchema: analyzeSessionInputShape,
    },
    async (args) => {
      const projectPath = args.project_path ?? process.cwd();

      let usage;
      try {
        usage = await readClaudeCodeSessionUsage({
          projectPath,
          sessionId: args.session_id,
          since: args.since,
        });
      } catch (error) {
        // Erros inesperados podem conter caminhos do sistema: o detalhe vai
        // para stderr e o assistente recebe so uma mensagem generica.
        console.error("analyze_claude_code_session: erro inesperado", error);
        const message =
          error instanceof ClaudeCodeLogsError
            ? error.message
            : "falha inesperada ao ler os logs.";
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text: `Erro ao ler logs do Claude Code: ${message}`,
            },
          ],
        };
      }

      if (usage.sessions_read.length === 0) {
        return {
          isError: true,
          content: [
            {
              type: "text" as const,
              text:
                "Nenhuma sessao encontrada para este projeto. Verifique project_path, " +
                "session_id e se ~/.claude/projects (ou CLAUDE_CONFIG_DIR) existe.",
            },
          ],
        };
      }

      const output = buildAnalyzeSessionOutput(usage, {
        cooling_system: args.cooling_system,
        region: args.region,
      });

      return {
        content: [
          { type: "text" as const, text: JSON.stringify(output, null, 2) },
        ],
      };
    },
  );
}
