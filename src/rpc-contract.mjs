// RPC-контракт opencode-prompt-fixer (id: "u-prompt-fixer").
// Чистые данные без зависимостей: используется в src/rpc.ts, src/index.ts и тестах.
export const RPC_ID = "u-prompt-fixer"
export const RPC_VERSION = 3
export const RPC_METHODS = ["status", "analyze", "resolve", "history", "settings", "dictionaries", "ai"]

const EMPTY_INPUT = { type: "object", additionalProperties: false }
const OBJECT_OUTPUT = { type: "object" }
const MODEL_SCHEMA = {
  type: "object",
  properties: {
    providerID: { type: "string", maxLength: 120 },
    id: { type: "string", maxLength: 200 },
    variant: { type: "string", maxLength: 120 },
  },
  required: ["providerID", "id"],
  additionalProperties: false,
}

export const RPC_DEFINITION = {
  id: RPC_ID,
  methods: {
    status: { input: EMPTY_INPUT, output: OBJECT_OUTPUT },
    analyze: {
      input: {
        type: "object",
        properties: {
          text: { type: "string", maxLength: 20000 },
          maxIssues: { type: "number", minimum: 1, maximum: 200 },
          extraWords: { type: "array", items: { type: "string", maxLength: 64 }, maxItems: 300 },
          customFixes: {
            type: "array",
            maxItems: 100,
            items: {
              type: "object",
              properties: {
                from: { type: "string", minLength: 1, maxLength: 64 },
                to: { type: "string", minLength: 1, maxLength: 64 },
              },
              required: ["from", "to"],
              additionalProperties: false,
            },
          },
        },
        required: ["text"],
        additionalProperties: false,
      },
      output: OBJECT_OUTPUT,
    },
    history: {
      input: {
        type: "object",
        properties: {
          limit: { type: "number", minimum: 1, maximum: 20 },
        },
        additionalProperties: false,
      },
      output: OBJECT_OUTPUT,
    },
    resolve: {
      input: {
        type: "object",
        properties: {
          text: { type: "string", maxLength: 20000 },
          items: {
            type: "array",
            maxItems: 12,
            items: {
              type: "object",
              properties: {
                id: { type: "string", maxLength: 32 },
                start: { type: "number", minimum: 0 },
                end: { type: "number", minimum: 0 },
                original: { type: "string", maxLength: 200 },
                candidates: {
                  type: "array",
                  items: { type: "string", maxLength: 120 },
                  minItems: 2,
                  maxItems: 6,
                },
              },
              required: ["id", "original", "candidates"],
              additionalProperties: false,
            },
          },
          model: MODEL_SCHEMA,
        },
        required: ["text", "items"],
        additionalProperties: false,
      },
      output: OBJECT_OUTPUT,
    },
    settings: {
      input: {
        type: "object",
        properties: {
          autoFixOnSend: { type: "boolean" },
          fixAmbiguous: { type: "boolean" },
          allowSendWithErrors: { type: "boolean" },
        },
        additionalProperties: false,
      },
      output: OBJECT_OUTPUT,
    },
    dictionaries: {
      input: {
        type: "object",
        properties: {
          action: {
            type: "string",
            enum: ["list", "reload", "addPaths", "addSpec", "disable", "enable", "removeSpec"],
          },
          paths: { type: "array", items: { type: "string", maxLength: 2048 }, maxItems: 32 },
          spec: { type: "string", maxLength: 160 },
          id: { type: "string", maxLength: 256 },
          name: { type: "string", maxLength: 64 },
        },
        required: ["action"],
        additionalProperties: false,
      },
      output: OBJECT_OUTPUT,
    },
    ai: {
      input: {
        type: "object",
        properties: {
          text: { type: "string", maxLength: 20000 },
          request: { type: "string", minLength: 1, maxLength: 4000 },
          model: MODEL_SCHEMA,
        },
        required: ["text", "request"],
        additionalProperties: false,
      },
      output: OBJECT_OUTPUT,
    },
  },
  events: {},
}
