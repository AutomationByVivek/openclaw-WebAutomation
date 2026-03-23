import { UUID, JsonObject } from './common.types';

// ─── Workflow definition (mirrors YAML schema) ────────────────────────────────

export interface WorkflowDefinition {
  id:          UUID;
  name:        string;
  version:     string;
  description?: string;
  trigger?:    WorkflowTrigger;
  variables?:  Record<string, unknown>;
  steps:       WorkflowStep[];
  onError?:    'fail' | 'continue' | 'retry';
  timeout?:    number;
}

export interface WorkflowTrigger {
  type:    'manual' | 'schedule' | 'event' | 'webhook';
  cron?:   string;
  event?:  string;
  config?: JsonObject;
}

export interface WorkflowStep {
  id:          string;
  name:        string;
  type:        'browser' | 'scrape' | 'action' | 'condition' | 'loop' | 'parallel' | 'plugin';
  plugin?:     string;
  tool?:       string;
  params?:     JsonObject;
  depends_on?: string[];
  retries?:    number;
  timeout?:    number;
  condition?:  string;    // JS expression evaluated against workflow context
  output?:     string;    // variable name to store result
}

// ─── Runtime state ────────────────────────────────────────────────────────────

export enum WorkflowRunStatus {
  PENDING   = 'PENDING',
  RUNNING   = 'RUNNING',
  PAUSED    = 'PAUSED',
  COMPLETED = 'COMPLETED',
  FAILED    = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export interface WorkflowRun {
  runId:       UUID;
  workflowId:  UUID;
  status:      WorkflowRunStatus;
  startedAt:   number;
  finishedAt?: number;
  variables:   Record<string, unknown>;
  stepResults: Record<string, StepResult>;
  error?:      string;
}

export interface StepResult {
  stepId:     string;
  status:     'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  output?:    unknown;
  error?:     string;
  startedAt:  number;
  finishedAt?: number;
  retries:    number;
}
