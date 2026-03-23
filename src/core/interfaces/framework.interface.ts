import { UUID, Result } from '../types/common.types';
import { FrameworkConfig, FrameworkHealthSnapshot, FrameworkState } from '../types/framework.types';
import { WorkflowDefinition, WorkflowRun } from '../types/workflow.types';
import { IBrowserManager } from './browser.interface';
import { IScraperEngine } from './scraper.interface';
import { IPluginRegistry } from './plugin.interface';

// ─── IFramework ───────────────────────────────────────────────────────────────

export interface IFramework {
  readonly id:      UUID;
  readonly state:   FrameworkState;
  readonly config:  FrameworkConfig;

  initialize(): Promise<Result<void>>;
  shutdown(): Promise<Result<void>>;

  /** Execute a workflow by file path or inline definition. */
  execute(workflowPathOrDef: string | WorkflowDefinition): Promise<Result<WorkflowRun>>;

  /** Access the managed browser subsystem. */
  getBrowserManager(): IBrowserManager;

  /** Access the scraper engine. */
  getScraperEngine(): IScraperEngine;

  /** Access the plugin registry. */
  getPluginRegistry(): IPluginRegistry;

  /** Aggregate health across all subsystems. */
  healthCheck(): Promise<Result<{ healthy: boolean; issues: string[] }>>;

  /** Full snapshot including per-module health and uptime. */
  getHealthSnapshot(): Promise<Result<FrameworkHealthSnapshot>>;
}
