/**
 * AtlasBurn MCP — tool definitions (public contract).
 *
 * All tools are workspace-scoped (the workspace comes from the verified OAuth token,
 * never from arguments) and content-blind. The data tools are read-only and label every
 * result with the workspace it came from. switch_workspace changes only which workspace
 * of the user's own organization this connection reads. The two integration tools
 * (request_integration_key / get_setup_code) can only START a key request: nothing is
 * created until the user approves it in the browser with a fresh sign-in, and the key
 * itself is delivered only to the AtlasBurn CLI, never to the assistant or the chat.
 *
 * This module is exactly what `tools/list` advertises (name, description,
 * inputSchema, outputSchema, annotations). It is generated from the hosted server's
 * tool file with the data handlers removed; those run inside the hosted AtlasBurn
 * service and are not part of this repository.
 */

export interface McpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /**
   * JSON Schema for the tool's result (MCP `outputSchema`, spec 2025-06-18). Lets a
   * client/model understand the SHAPE of what comes back, not just what to send. When
   * present, the server also returns the result as `structuredContent`.
   */
  outputSchema?: Record<string, unknown>;
  /** MCP tool annotations (also required by OpenAI's Apps SDK submission). */
  annotations?: {
    title?: string;
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
}

/** Read-only, non-destructive, idempotent, the caller's own data only. */
const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/** Integration tools write a pending request / one-time code, nothing destructive. */
const KEY_FLOW = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
} as const;

/** switch_workspace: changes only which workspace this connection reads. */
const SWITCH = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const windowSchema = {
  type: "object",
  properties: {
    windowDays: {
      type: "integer",
      minimum: 1,
      maximum: 365,
      description: "Look-back window in days (default 30).",
    },
  },
  additionalProperties: false,
};

const noArgsSchema = { type: "object", properties: {}, additionalProperties: false };

const setupSchema = {
  type: "object",
  description: "Present only when this workspace has never received usage data: how to start sending it.",
  properties: {
    status: { type: "string", enum: ["no_telemetry"] },
    message: { type: "string" },
    setupPrompt: { type: "string", description: "The one line to say to a coding assistant that has the AtlasBurn connector." },
    codingAssistant: { type: "boolean", description: "Whether this connection is a coding assistant that can change the user's project." },
    connectThisProject: { type: "string", description: "What to do next with this kind of assistant." },
    howItWorks: { type: "array", items: { type: "string" }, description: "Steps of the automatic setup; the user only approves the key." },
    whatIsTracked: { type: "string", description: "Which AI usage AtlasBurn can see (and what it can't)." },
    manualSetup: { type: "string", description: "Setting it up by hand (Node.js / TypeScript)." },
    otherLanguages: { type: "string", description: "Setup for Python and every other language (proxy)." },
    preview: { type: "string", description: "How to look at sample data before connecting." },
    docsUrl: { type: "string" },
  },
  required: ["status", "message", "setupPrompt", "codingAssistant", "connectThisProject", "howItWorks", "whatIsTracked", "manualSetup", "otherLanguages", "preview", "docsUrl"],
  additionalProperties: false,
} as const;

const costSummaryOutput = {
  type: "object",
  properties: {
    windowDays: { type: "integer", description: "Look-back window in days." },
    connected: { type: "boolean", description: "Whether AtlasBurn has an active connection for this org." },
    hasEvents: { type: "boolean", description: "Whether any usage events exist in the window." },
    lastEventAt: { type: ["string", "null"], description: "ISO timestamp of the most recent event, or null." },
    totalCostUsd: { type: "number", description: "Total AI spend in USD over the window." },
    promptTokens: { type: "integer", description: "Total prompt/input tokens." },
    completionTokens: { type: "integer", description: "Total completion/output tokens." },
    requests: { type: "integer", description: "Total request count." },
    requestsPerSecond: { type: "number", description: "Average requests/second over the active window." },
    setup: setupSchema,
  },
  required: ["windowDays", "connected", "hasEvents", "lastEventAt", "totalCostUsd", "promptTokens", "completionTokens", "requests", "requestsPerSecond"],
  additionalProperties: false,
};

const modelUsageShape = {
  type: "object",
  properties: {
    cost: { type: "number" },
    promptTokens: { type: "integer" },
    completionTokens: { type: "integer" },
    requests: { type: "integer" },
    avgLatencyMs: { type: "number" },
  },
};

const featureUsageShape = {
  type: "object",
  properties: {
    cost: { type: "number" },
    requests: { type: "integer" },
    riskContribution: { type: "number" },
    status: { type: "string", enum: ["PROTECTED", "BREACHED"] },
    trend: { type: "number", description: "Cost trend ratio; >2.0 flags a burn surge." },
    costPerRequest: { type: "number" },
  },
};

const costBreakdownOutput = {
  type: "object",
  properties: {
    windowDays: { type: "integer" },
    byModel: { type: "object", description: "Per-model spend, keyed by model id.", additionalProperties: modelUsageShape },
    byFeature: { type: "object", description: "Per-feature spend + risk, keyed by featureId.", additionalProperties: featureUsageShape },
    setup: setupSchema,
  },
  required: ["windowDays", "byModel", "byFeature"],
  additionalProperties: false,
};

const runwayForecastOutput = {
  type: "object",
  properties: {
    windowDays: { type: "integer" },
    ready: { type: "boolean", description: "True when enough economic inputs exist for a full forecast." },
    note: { type: "string", description: "Present only when not ready — what's missing." },
    economics: {
      type: "object",
      description: "Unit economics; fields are absent until the inputs/history exist.",
      properties: {
        mrr: { type: "number" },
        currentDailyBurn: { type: "number" },
        burnVolatility: { type: "number" },
        churnRate: { type: "number" },
        monthlyGrowthRate: { type: "number" },
        capitalReserves: { type: "number" },
        projectedMonthlyBill: { type: "number" },
        budgetRunwayDays: { type: "number" },
      },
    },
    systemicRisk: {
      type: "object",
      properties: {
        outageProb: { type: "number" },
        retryCascadeProb: { type: "number" },
        scenarioImpactUsd: { type: "number" },
        spikeAlerts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              featureId: { type: "string" },
              severity: { type: "string", enum: ["CRITICAL", "WARNING"] },
              message: { type: "string" },
              costImpact: { type: "number" },
            },
          },
        },
      },
    },
    setup: setupSchema,
  },
  required: ["windowDays", "ready", "economics", "systemicRisk"],
  additionalProperties: false,
};

const guardrailStatusOutput = {
  type: "object",
  properties: {
    enabled: { type: "boolean" },
    mode: { type: ["string", "null"], description: "e.g. alert / soft_stop / hard_stop." },
    status: { type: ["string", "null"], description: "Live org-wide enforcement status, resolved like the SDK gate: ACTIVE | THROTTLED | SUSPENDED. An expired cut reads ACTIVE; recentBreaches is history and does not imply current enforcement." },
    dailyBudgetUsd: { type: ["number", "null"] },
    hourlyBudgetUsd: { type: ["number", "null"] },
    featureBudgets: {
      type: "array",
      description: "Per-feature dollar limits. Crossing one cuts only that feature (per the mode).",
      items: {
        type: "object",
        properties: {
          featureId: { type: "string" },
          dailyUsd: { type: ["number", "null"], description: "Limit per UTC day." },
          hourlyUsd: { type: ["number", "null"], description: "Limit per rolling 60 minutes." },
        },
      },
    },
    pausedFeatures: {
      type: "array",
      description: "Features paused on their own after a runaway loop or a per-feature budget breach in that feature. Everything else keeps running.",
      items: {
        type: "object",
        properties: {
          featureId: { type: "string" },
          status: { type: "string", description: "THROTTLED | SUSPENDED" },
          triggerType: { type: "string" },
          enforcedUntil: { type: "string", description: "ISO time the feature auto-resumes." },
        },
      },
    },
    recentBreaches: {
      type: "array",
      description: "Up to 5 most recent breach events, newest first.",
      items: {
        type: "object",
        properties: {
          triggerType: { type: "string" },
          observedValue: { type: "number" },
          thresholdValue: { type: "number" },
          action: { type: "string" },
          actionTaken: { type: "string" },
          featureId: { type: "string", description: "Set when only this feature was cut." },
          timestamp: { type: "string" },
        },
      },
    },
    setup: setupSchema,
  },
  required: ["enabled", "mode", "status", "dailyBudgetUsd", "hourlyBudgetUsd", "recentBreaches"],
  additionalProperties: false,
};

const runtimeSignalsOutput = {
  type: "object",
  properties: {
    windowDays: { type: "integer" },
    signals: {
      type: ["object", "null"],
      description: "Behavioral signals, or null when none are available for the window yet.",
      properties: {
        tokenVolume: { type: "number" },
        requestRate: { type: "number" },
        retryRate: { type: "number" },
        loopProbability: { type: "number", description: "0–1 probability the traffic looks like a runaway/looping agent." },
        contextExpansionRate: { type: "number" },
        modelMix: { type: "object", additionalProperties: { type: "number" }, description: "Share of requests per model (0–1)." },
      },
    },
    note: { type: "string" },
    setup: setupSchema,
  },
  required: ["windowDays", "signals"],
  additionalProperties: false,
};

const nullableString = { anyOf: [{ type: "string" }, { type: "null" }] };

const connectionInfoOutput = {
  type: "object",
  properties: {
    connected: { type: "boolean" },
    organization: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { ...nullableString, description: "Company name set in AtlasBurn; null if none is set." },
      },
      required: ["id", "name"],
    },
    workspace: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
        environment: { type: "string", enum: ["production", "staging", "development", "other"] },
        isMain: { type: "boolean", description: "True for the organization's main (Production) workspace." },
      },
      required: ["id", "name", "environment", "isMain"],
    },
    connection: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["active"] },
        scope: { type: "string", enum: ["workspace"], description: "The other tools read this one workspace, not the whole organization." },
        canSwitch: { type: "boolean", description: "Whether switch_workspace can move this connection to another workspace of the organization." },
        note: { type: "string" },
      },
      required: ["status", "scope"],
    },
  },
  required: ["connected", "organization", "workspace", "connection"],
  additionalProperties: false,
};

const environmentEnum = { type: "string", enum: ["production", "staging", "development", "other"] };

const workspaceRefSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    environment: environmentEnum,
    isMain: { type: "boolean", description: "True for the organization's main (Production) workspace." },
  },
  required: ["id", "name", "environment", "isMain"],
};

/** Part of every data tool's result: which workspace the numbers are from. */
const workspaceLabelSchema = {
  ...workspaceRefSchema,
  description: "The workspace these numbers are from. Numbers from different workspaces (e.g. Staging and Production) are separate.",
  properties: {
    ...workspaceRefSchema.properties,
    notice: { type: "string", description: "Present when the connection had to fall back to the main workspace." },
  },
};

const listWorkspacesOutput = {
  type: "object",
  properties: {
    active: { ...workspaceRefSchema, description: "The workspace the other tools read right now." },
    workspaces: {
      type: "array",
      description: "Workspaces of your own organization this connection can read, main first.",
      items: { ...workspaceRefSchema, properties: { ...workspaceRefSchema.properties, isActive: { type: "boolean" } } },
    },
    canSwitch: { type: "boolean", description: "False on connections made before switching existed (reconnect to enable)." },
    note: { type: "string" },
  },
  required: ["active", "workspaces", "canSwitch", "note"],
  additionalProperties: false,
};

const switchWorkspaceOutput = {
  type: "object",
  properties: {
    switched: { type: "boolean", description: "False when the connection was already on that workspace." },
    workspace: { ...workspaceRefSchema, description: "The workspace every tool reads from now on." },
    previous: { anyOf: [workspaceRefSchema, { type: "null" }], description: "The workspace read before this switch." },
    note: { type: "string" },
  },
  required: ["switched", "workspace", "previous", "note"],
  additionalProperties: false,
};

const RAW_TOOLS: McpTool[] = [
  {
    name: "get_cost_summary",
    annotations: { title: "Cost summary", ...READ_ONLY },
    description:
      "Total AI spend and token usage for this AtlasBurn organization over a window (default 30 days): cost, prompt/completion tokens, request count, and requests/second.",
    inputSchema: windowSchema,
    outputSchema: costSummaryOutput,
  },
  {
    name: "get_cost_breakdown",
    annotations: { title: "Cost breakdown", ...READ_ONLY },
    description:
      "AI spend attribution for this organization, broken down by model and by product feature, over a window (default 30 days). Shows where the cost is actually going.",
    inputSchema: windowSchema,
    outputSchema: costBreakdownOutput,
  },
  {
    name: "get_runway_forecast",
    annotations: { title: "Runway forecast", ...READ_ONLY },
    description:
      "Capital runway and burn economics for this organization: projected monthly bill, current daily burn, capital reserves, budget runway (days), MRR, burn volatility, and systemic-risk probabilities. Fields may be null until enough economic inputs/history exist.",
    inputSchema: windowSchema,
    outputSchema: runwayForecastOutput,
  },
  {
    name: "get_guardrail_status",
    annotations: { title: "Guardrail status", ...READ_ONLY },
    description:
      "Current safety-guardrail state for this organization: whether guardrails are enabled, the mode, the authoritative enforcement status (ACTIVE / THROTTLED / SUSPENDED), any individual features paused after a runaway loop, configured daily/hourly budgets, and the most recent breach events.",
    inputSchema: noArgsSchema,
    outputSchema: guardrailStatusOutput,
  },
  {
    name: "get_runtime_signals",
    annotations: { title: "Runtime signals", ...READ_ONLY },
    description:
      "Behavioral runtime signals for this organization over a window (default 30 days): request rate, retry rate, loop probability, context-expansion rate, token volume, and model mix. Use this to tell whether anything looks like a runaway/looping agent.",
    inputSchema: windowSchema,
    outputSchema: runtimeSignalsOutput,
  },
  {
    name: "get_connection_info",
    annotations: { title: "Connection info", ...READ_ONLY },
    description:
      "Which AtlasBurn organization and workspace this connection is signed in to, and the environment of that workspace (Production, Staging, Development). Every other AtlasBurn tool reads exactly this one workspace, not the whole organization. Use it to answer \"which workspace / organization is this data from?\". Returns an error if the connection is no longer authorized.",
    inputSchema: noArgsSchema,
    outputSchema: connectionInfoOutput,
  },
  {
    name: "list_workspaces",
    annotations: { title: "List workspaces", ...READ_ONLY },
    description:
      "The workspaces of your AtlasBurn organization this connection can read (for example Production, Staging, Development), and which one the other tools read right now. Workspaces are separate environments: their spend, keys and guardrails are not mixed.",
    inputSchema: noArgsSchema,
    outputSchema: listWorkspacesOutput,
  },
  {
    name: "switch_workspace",
    annotations: { title: "Switch workspace", ...SWITCH },
    description:
      'Change which workspace of your own AtlasBurn organization this connection reads, for example from Production to Staging. Every AtlasBurn tool reads the new workspace until it is switched again. workspace: a workspace name or id from list_workspaces, an environment ("production", "staging", "development"), "main" for the main workspace, or "previous" to go back to the one before. Changes nothing inside the workspaces themselves.',
    inputSchema: {
      type: "object",
      properties: {
        workspace: {
          type: "string",
          maxLength: 80,
          description: 'Workspace name or id, an environment (production / staging / development), "main", or "previous".',
        },
      },
      required: ["workspace"],
      additionalProperties: false,
    },
    outputSchema: switchWorkspaceOutput,
  },
  {
    name: "request_integration_key",
    annotations: { title: "Request an integration key", ...KEY_FLOW },
    description:
      "Start connecting the user's project to AtlasBurn. Creates a one-time request for a NEW ingest key in the workspace this connection reads (see list_workspaces) and returns an approval link. Nothing is created until the user opens the link, signs in again and approves; existing keys are never revoked. Give the user the approvalUrl, wait until they say they've approved, then call get_setup_code with the requestId. method: \"sdk\" for Node.js/TypeScript apps (the CLI installs and wires the SDK) or \"proxy\" for any language (AI calls are routed through proxy.atlasburn.com).",
    inputSchema: {
      type: "object",
      properties: {
        method: { type: "string", enum: ["sdk", "proxy"], description: "\"sdk\" (Node.js/TypeScript) or \"proxy\" (any language)." },
      },
      required: ["method"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        requestId: { type: "string" },
        approvalUrl: { type: "string" },
        expiresAt: { type: "string" },
        workspace: { type: "string", description: "Name of the workspace the new key will send data to (the one this connection reads)." },
        nextStep: { type: "string" },
      },
      required: ["requestId", "approvalUrl", "expiresAt", "workspace", "nextStep"],
      additionalProperties: false,
    },
  },
  {
    name: "get_setup_code",
    annotations: { title: "Get setup code", ...KEY_FLOW },
    description:
      "After the user has approved an integration request, returns a one-time setup code (single use, valid 10 minutes) plus the exact commands to run in the root of the user's project. The CLI exchanges the code for the ingest key and writes it to the project's env file itself; the key never appears here. Use the code only in those commands; don't repeat it to the user or save it anywhere else. status \"pending\" means the user hasn't approved yet. For method \"proxy\", after the command runs, update the app's AI client to use the printed proxy base URL and send the AtlasBurn-API-Key header from process.env.ATLASBURN_KEY (or the language's equivalent).",
    inputSchema: {
      type: "object",
      properties: {
        requestId: { type: "string", description: "The requestId returned by request_integration_key." },
      },
      required: ["requestId"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["pending", "issued"] },
        method: { type: "string", enum: ["sdk", "proxy"] },
        setupCode: { type: "string" },
        commands: { type: "array", items: { type: "string" } },
        expiresAt: { type: "string" },
        nextStep: { type: "string" },
      },
      required: ["status", "expiresAt", "nextStep"],
      additionalProperties: false,
    },
  },
];

/** Data tools that also return `workspace` (where the numbers came from). */
const LABELS_WORKSPACE = new Set([
  "get_cost_summary",
  "get_cost_breakdown",
  "get_runway_forecast",
  "get_guardrail_status",
  "get_runtime_signals",
]);

export const TOOLS: McpTool[] = RAW_TOOLS.map((t) => {
  if (!LABELS_WORKSPACE.has(t.name) || !t.outputSchema) return t;
  const schema = t.outputSchema as { properties: Record<string, unknown>; required?: string[] };
  return {
    ...t,
    outputSchema: {
      ...schema,
      properties: { ...schema.properties, workspace: workspaceLabelSchema },
      required: [...(schema.required ?? []), "workspace"],
    },
  };
});

export const TOOLS_BY_NAME: Record<string, McpTool> = Object.fromEntries(
  TOOLS.map((t) => [t.name, t])
);
