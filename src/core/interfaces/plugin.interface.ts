import { UUID, Result } from '../types/common.types';
import { PluginMetadata, PluginContext, ToolDefinition, Capability } from '../types/plugin.types';

// ─── IPlugin contract ─────────────────────────────────────────────────────────
// All lifecycle methods return Promise<Result<void>> — NOT Promise<void>.
// Implementations must wrap their logic in try/catch and return via createSuccess/createFailure.

export interface IPlugin {
  readonly metadata: PluginMetadata;

  /** Called once when the framework loads the plugin. Inject shared services here. */
  init(context: PluginContext): Promise<Result<void>>;

  /** Enable the plugin — subscribe to events, start background work, etc. */
  enable(): Promise<Result<void>>;

  /** Disable the plugin — unsubscribe, stop background work, release resources. */
  disable(): Promise<Result<void>>;

  /** Called before the framework shuts down. */
  destroy(): Promise<Result<void>>;

  /** Return the tools this plugin exposes to workflows. */
  getTools(): ToolDefinition[];

  /** Return the capabilities this plugin requires. */
  getCapabilities(): Capability[];

  /** Health probe called periodically by the framework. */
  healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>>;
}

// ─── Plugin registry ──────────────────────────────────────────────────────────

export interface IPluginRegistry {
  register(plugin: IPlugin): Promise<Result<void>>;
  unregister(pluginId: UUID): Promise<Result<void>>;
  get(pluginId: UUID): IPlugin | undefined;
  getAll(): IPlugin[];
  getByCapability(cap: Capability): IPlugin[];
  enableAll(): Promise<Result<void>>;
  disableAll(): Promise<Result<void>>;
}
