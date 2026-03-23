import { UUID, JsonObject } from './common.types';

// ─── Capability enum ──────────────────────────────────────────────────────────
// Use enum members in plugin declarations, NOT raw strings.

export enum Capability {
  BROWSER          = 'browser',
  AI_VISION        = 'ai.vision',
  AI_TEXT          = 'ai.text',
  AI_AUDIO         = 'ai.audio',
  SHELL            = 'shell',
  FILESYSTEM       = 'filesystem',
  NETWORK          = 'network',
  MESSAGING        = 'messaging',
  DATABASE         = 'database',
  CAPTCHA          = 'captcha',
  SCHEDULER        = 'scheduler',
  QUEUE            = 'queue',
  STORAGE          = 'storage',
  NOTIFICATION     = 'notification',
}

// ─── Action parameter shapes ──────────────────────────────────────────────────

// ActionParams is an open-ended params bag.
// We use [key: string]: unknown (not JsonValue) so optional typed fields are allowed
// without violating the index signature — JsonValue excludes undefined.
export interface ActionParams {
  url?:      string;
  selector?: string;
  value?:    string;
  timeout?:  number;
  waitFor?:  string;
  [key: string]: unknown;
}

// ─── Plugin tool definitions ──────────────────────────────────────────────────

export interface ToolSchema {
  type:        'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  required?:   boolean;
  default?:    unknown;
  enum?:       unknown[];
  items?:      ToolSchema;
  properties?: Record<string, ToolSchema>;
}

export interface ToolExample {
  description: string;
  params:      ActionParams;
  expected?:   string;
}

export interface ToolDefinition {
  name:        string;
  description: string;
  schema:      Record<string, ToolSchema>;
  examples:    ToolExample[];
  execute:     (params: ActionParams, context: PluginContext) => Promise<unknown>;
}

// ─── Plugin context ───────────────────────────────────────────────────────────
// Injected by the framework on init — gives the plugin access to shared services.

export interface PluginContext {
  pluginId:   UUID;
  logger:     PluginLogger;
  config:     JsonObject;
  services:   PluginServices;
}

export interface PluginLogger {
  debug(message: string, meta?: JsonObject): void;
  info(message: string,  meta?: JsonObject): void;
  warn(message: string,  meta?: JsonObject): void;
  error(message: string, meta?: JsonObject): void;
}

export interface PluginServices {
  getBrowserPage?(): Promise<unknown>;
  getCache?():       unknown;
  getQueue?():       unknown;
  emit(event: string, payload?: unknown): void;
}

// ─── Plugin metadata ──────────────────────────────────────────────────────────

export interface PluginMetadata {
  id:           UUID;
  name:         string;
  version:      string;
  description:  string;
  author?:      string;
  capabilities: Capability[];
  tools:        ToolDefinition[];
  enabled:      boolean;
}
