import {
  ChatToolCalls,
  type ChatToolCallItem,
  type ChatToolCallStatus,
} from "@astryxdesign/core";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useMemo, type ComponentProps } from "react";
import { ChatToolKindIcon, toolKindFromName } from "@/shared/ui/chat/chat-tool-kind";

/**
 * Lifecycle of a tool invocation as rendered in the trace. Mirrors the state
 * union the runtime event pipeline produces (own type, not a vendor import).
 */
export type ToolPartState =
  | "input-streaming"
  | "input-available"
  | "output-available"
  | "output-error";

export type ChatToolItem = {
  argsText?: string;
  /** Nested Tool Executions this call started, in start order. */
  children?: ChatToolItem[];
  /** Per-edit line counts; rendered as Astryx additions/deletions stats. */
  diffStat?: { additions: number; deletions: number };
  durationMs?: number;
  output?: string;
  state: ToolPartState;
  toolCallId?: string;
  toolName?: string;
};

/**
 * Display name for a tool call: `mcp__<server>__<tool>` reads as
 * `<server>/<tool>`, matching how Pi's TUI titles MCP calls. Anything else is
 * returned unchanged. Data layers keep the raw name; this is render-only.
 */
export function toolDisplayName(name: string | undefined): string | undefined {
  if (!name?.startsWith("mcp__")) {
    return name;
  }

  const rest = name.slice("mcp__".length);
  const separator = rest.indexOf("__");

  return separator === -1
    ? rest
    : `${rest.slice(0, separator)}/${rest.slice(separator + 2)}`;
}

const statusMap: Record<ToolPartState, ChatToolCallStatus> = {
  "input-streaming": "running",
  "input-available": "running",
  "output-available": "complete",
  "output-error": "error",
};

/** Argument keys that name what a tool acted on, most specific first. */
const TARGET_KEYS = [
  "path",
  "file_path",
  "filePath",
  "command",
  "cmd",
  "query",
  "pattern",
  "url",
  "name",
] as const;

const TARGET_MAX_LENGTH = 120;

export function toolTargetFromArgs(argsText: string | undefined): string | undefined {
  if (!argsText) {
    return undefined;
  }

  let args: unknown;
  try {
    args = JSON.parse(argsText);
  } catch {
    return undefined;
  }

  if (typeof args !== "object" || args === null) {
    return undefined;
  }

  for (const key of TARGET_KEYS) {
    const value = (args as Record<string, unknown>)[key];
    if (typeof value === "string" && value.length > 0) {
      return value.length > TARGET_MAX_LENGTH
        ? `${value.slice(0, TARGET_MAX_LENGTH)}…`
        : value;
    }
  }

  return undefined;
}

export function formatToolDuration(durationMs: number | undefined): string | undefined {
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs < 0) {
    return undefined;
  }

  return durationMs < 1000
    ? `${Math.round(durationMs)}ms`
    : `${(durationMs / 1000).toFixed(1)}s`;
}

class JsonNumberSource {
  constructor(readonly source: string) {}
}

/** Format a recognized tool response without mutating the stored result. */
export function formatStructuredToolResult(output: string): string | undefined {
  let parsed: unknown;
  let missingNumberSource = false;
  try {
    // The reviver's source preserves numbers that JS cannot represent exactly.
    // If the runtime lacks source support, keep the original result instead.
    parsed = JSON.parse(output, (_key: string, value: unknown, context?: { source?: string }) => {
      if (typeof value !== "number") return value;
      if (context?.source === undefined) {
        missingNumberSource = true;
        return value;
      }
      return new JsonNumberSource(context.source);
    });
  } catch {
    return undefined;
  }
  if (missingNumberSource || !parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined;
  const record = parsed as Record<string, unknown>;
  const content = record.content;
  const details = record.details;
  const hasContentBlocks = Array.isArray(content) && content.some((block: unknown) => {
    if (block === null || typeof block !== "object") return false;
    const candidate = block as { type?: unknown; text?: unknown; data?: unknown };
    return (candidate.type === "text" && typeof candidate.text === "string") ||
      (candidate.type === "image" && typeof candidate.data === "string");
  });
  const hasDiff = details !== null && typeof details === "object" && !Array.isArray(details) &&
    (typeof (details as { diff?: unknown }).diff === "string" ||
      typeof (details as { patch?: unknown }).patch === "string");
  if (!hasContentBlocks && !hasDiff) return undefined;

  const lines: string[] = [];
  const pending: Array<{ path: string; value: unknown }> = [{ path: "", value: parsed }];
  while (pending.length) {
    const { path, value } = pending.pop()!;
    if (value instanceof JsonNumberSource) {
      lines.push(`${path}: ${value.source}`);
    } else if (value !== null && typeof value === "object") {
      const entries = Object.entries(value);
      if (!entries.length) {
        lines.push(`${path}: ${Array.isArray(value) ? "[]" : "{}"}`);
      } else {
        for (let i = entries.length - 1; i >= 0; i--) {
          const [key, child] = entries[i];
          const property = /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)
            ? `${path ? "." : ""}${key}`
            : `[${JSON.stringify(key)}]`;
          const childPath = Array.isArray(value) ? `${path}[${key}]` : `${path}${property}`;
          pending.push({ path: childPath, value: child });
        }
      }
    } else if (typeof value === "string") {
      lines.push(value.includes("\n") ? `${path}:\n${value}` : `${path}: ${value}`);
    } else {
      lines.push(`${path}: ${JSON.stringify(value)}`);
    }
  }
  return lines.join("\n\n");
}

export function hasToolDetail(tool: ChatToolItem) {
  return tool.argsText != null || tool.output != null || (tool.children?.length ?? 0) > 0;
}

/**
 * The args and output panes of one call. Rendered inside the Astryx row when
 * it expands, and directly by a single-call ChatToolStep, whose own row
 * already names the call — a second header there would only cost a click.
 * Nested Tool Executions sit between args and result, in the same per-call
 * row shape a multi-call ChatToolStep uses.
 */
export type ChatToolDetailProps = Omit<ComponentProps<"div">, "children"> & {
  tool: ChatToolItem;
};

export function ChatToolDetail({ tool, className, ...rest }: ChatToolDetailProps) {
  const formattedOutput = useMemo(
    () => tool.output === undefined ? undefined : formatStructuredToolResult(tool.output),
    [tool.output],
  );
  return (
    <div className={className} {...rest}>
      {tool.argsText != null ? (
        <pre className="chat-tool__section" data-slot="chat-tool-args">
          {tool.argsText}
        </pre>
      ) : null}
      {tool.children?.length ? (
        <ol className="chat-tool-step__list" data-slot="chat-tool-children">
          {tool.children.map((child, index) => (
            <li key={child.toolCallId ?? index} className="chat-tool-step__item">
              <ChatToolKindIcon kind={toolKindFromName(child.toolName)} />
              <ChatToolGroup tools={[child]} />
            </li>
          ))}
        </ol>
      ) : null}
      {tool.output !== undefined ? (
        <>
          <pre className="chat-tool__section" data-slot="chat-tool-result">
            {formattedOutput ?? tool.output}
          </pre>
          {formattedOutput !== undefined ? (
            <Collapsible trigger="Original result" defaultIsOpen={false}>
              <pre className="chat-tool__section" data-slot="chat-tool-result-original">{tool.output}</pre>
            </Collapsible>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function toAstryxCall(tool: ChatToolItem, index: number): ChatToolCallItem {
  const resultDetail = hasToolDetail(tool) ? <ChatToolDetail tool={tool} /> : undefined;

  return {
    name: toolDisplayName(tool.toolName) ?? "tool",
    status: statusMap[tool.state],
    target: toolTargetFromArgs(tool.argsText),
    ...(tool.diffStat
      ? { additions: tool.diffStat.additions, deletions: tool.diffStat.deletions }
      : {}),
    duration: formatToolDuration(tool.durationMs),
    errorMessage: tool.state === "output-error" ? tool.output : undefined,
    key: tool.toolCallId ?? `tool-${index}`,
    resultDetail,
  };
}

/**
 * Adapter over Astryx ChatToolCalls. One call renders as an inline row;
 * several collapse into the "N tool calls" summary Astryx provides. The
 * wrapper div carries the data-slot contract page tests assert on.
 */
export type ChatToolGroupProps = Omit<ComponentProps<"div">, "children"> & {
  tools: ChatToolItem[];
};

export function ChatToolGroup({
  tools,
  className = "",
  ...rest
}: ChatToolGroupProps) {
  if (!tools.length) {
    return null;
  }

  return (
    <div
      className={`chat-tool ${className}`.trim()}
      data-slot="chat-tool-group"
      data-tool-count={tools.length}
      // Single-call groups keep the per-tool state contract on the wrapper.
      data-state={tools.length === 1 ? tools[0].state : undefined}
      {...rest}
    >
      <ChatToolCalls calls={tools.map(toAstryxCall)} />
    </div>
  );
}

/**
 * Single-call sugar over ChatToolGroup, keeping the original data-slot and
 * data-state contract (detail stays unmounted while collapsed — Astryx
 * native behavior).
 */
export type ChatToolProps = Omit<ComponentProps<"div">, keyof ChatToolItem | "children"> &
  ChatToolItem;

export function ChatTool({
  argsText,
  children,
  diffStat,
  durationMs,
  output,
  state,
  toolCallId,
  toolName,
  className = "",
  ...rest
}: ChatToolProps) {
  return (
    <div
      className={`chat-tool ${className}`.trim()}
      data-slot="chat-tool"
      data-state={state}
      data-tool-call-id={toolCallId}
      {...rest}
    >
      <ChatToolCalls
        calls={[
          toAstryxCall(
            { argsText, children, diffStat, durationMs, output, state, toolCallId, toolName },
            0,
          ),
        ]}
      />
    </div>
  );
}
