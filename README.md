# OpenClaw Web Automation Framework

<div align="center">

**Industrial-grade web automation framework built on OpenClaw**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![Node](https://img.shields.io/badge/Node.js-18+-green)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

</div>

---

## 📋 Overview

This framework provides a comprehensive, production-ready foundation for building industrial web automation systems using OpenClaw. It includes:

- **Browser Engine** - AI-enhanced browser automation with Playwright/CDP support
- **Scraper Pipeline** - Multi-strategy data extraction and transformation
- **Workflow Engine** - YAML-based workflow orchestration
- **Plugin System** - Extensible architecture with 5400+ skills ecosystem
- **Scheduler** - Cron-based job scheduling
- **Queue System** - Distributed task processing with BullMQ/Redis

## 🏗️ Project Structure

```
openclaw-framework/
├── src/
│   ├── core/                    # Core types, interfaces, and errors
│   │   ├── types/              # TypeScript type definitions
│   │   │   ├── common.types.ts
│   │   │   ├── browser.types.ts
│   │   │   ├── scraper.types.ts
│   │   │   ├── workflow.types.ts
│   │   │   ├── plugin.types.ts
│   │   │   └── scheduler.types.ts
│   │   ├── interfaces/         # Core interface definitions
│   │   │   ├── browser.interface.ts
│   │   │   ├── scraper.interface.ts
│   │   │   ├── workflow.interface.ts
│   │   │   ├── plugin.interface.ts
│   │   │   ├── scheduler.interface.ts
│   │   │   └── framework.interface.ts
│   │   └── errors/             # Error classes
│   │
│   ├── modules/                # Module implementations
│   │   ├── base/              # Base abstract classes
│   │   ├── browser/           # Browser automation
│   │   ├── scraper/           # Data extraction
│   │   ├── actions/           # Action execution
│   │   ├── workflow/          # Workflow orchestration
│   │   ├── scheduler/         # Job scheduling
│   │   ├── queue/             # Task queues
│   │   ├── state/             # State management
│   │   └── output/            # Output handling
│   │
│   ├── plugins/               # Plugin system
│   │   ├── base/             # Plugin infrastructure
│   │   ├── essential/        # Essential plugins
│   │   └── examples/         # Example plugins
│   │
│   ├── utils/                 # Utility functions
│   ├── config/                # Configuration management
│   └── index.ts               # Main entry point
│
├── examples/                   # Example workflows and usage
│   └── price-monitor.workflow.yaml
│
├── tests/                      # Test files
│   ├── unit/
│   └── integration/
│
├── docs/                       # Documentation
│
├── package.json
├── tsconfig.json
└── README.md
```

## 🚀 Quick Start

### Installation

```bash
# Clone or copy the framework
cd openclaw-framework

# Install dependencies
npm install

# Build the framework
npm run build
```

### Basic Usage

```typescript
import { Framework } from 'openclaw-automation-framework';

// Create framework instance
const framework = new Framework();

// Initialize with configuration
await framework.initialize({
  browser: {
    enabled: true,
    default: {
      mode: 'playwright',
      headless: true,
    },
  },
  scraper: {
    enabled: true,
  },
  workflow: {
    enabled: true,
  },
});

// Start the framework
await framework.start();

// Use the framework
const browser = framework.getBrowserManager();
const scraper = framework.getScraperEngine();

// Shutdown when done
await framework.shutdown();
```

### Define a Workflow

```yaml
# my-workflow.yaml
name: product-scraper
description: Scrape product information

trigger:
  type: schedule
  params:
    cron: "0 9 * * *"  # Daily at 9 AM

steps:
  - id: navigate
    type: action
    action: browser.navigate
    params:
      url: "https://example.com/products"

  - id: extract
    type: action
    action: scraper.extract
    params:
      schema:
        name: products
        fields:
          - name: title
            selector: ".product-title"
            type: string
          - name: price
            selector: ".price"
            type: number

  - id: save
    type: action
    action: output.save
    params:
      format: json
      path: ./output/products.json
```

## 📚 Core Modules

### Browser Engine

Manages browser instances with support for:
- Playwright and Chrome DevTools Protocol (CDP)
- Browser pooling and resource management
- Stealth mode for undetectable automation
- Session persistence

### Scraper Pipeline

Multi-strategy data extraction:
- CSS/XPath selectors
- AI-enhanced extraction
- Visual recognition
- API interception
- Pagination handling

### Workflow Engine

YAML-based workflow orchestration:
- Sequential and parallel execution
- Conditional branching
- Loops and iterations
- Error handling and retries
- State management

### Plugin System

Extensible architecture:
- Custom tools and actions
- Lifecycle hooks
- Capability-based permissions
- Hot-loading plugins

## 🔧 Configuration

### Environment Variables

```bash
# Basic settings
OPENCLAW_ENV=production
OPENCLAW_DEBUG=false
OPENCLAW_LOG_LEVEL=info

# Browser settings
OPENCLAW_BROWSER_MODE=playwright
OPENCLAW_BROWSER_HEADLESS=true

# Database settings
OPENCLAW_DB_TYPE=postgresql
OPENCLAW_DB_URL=postgresql://user:pass@localhost:5432/openclaw

# Redis settings
OPENCLAW_REDIS_URL=redis://localhost:6379
```

### Configuration File

```yaml
# config.yaml
name: My Automation Framework
environment: production
logLevel: info

browser:
  enabled: true
  default:
    mode: playwright
    headless: true
    pool:
      maxInstances: 5
      minInstances: 1

scraper:
  enabled: true
  default:
    defaultStrategy: css

workflow:
  enabled: true
  maxConcurrent: 10

scheduler:
  enabled: true

plugins:
  directories:
    - ./plugins
  autoDiscover: true
```

## 🧩 Creating Plugins

```typescript
import { IPlugin, PluginManifest, PluginContext, ITool } from 'openclaw-automation-framework';

const manifest: PluginManifest = {
  name: 'my-plugin',
  version: '1.0.0',
  description: 'My custom plugin',
  tools: [
    {
      name: 'my_action',
      description: 'My custom action',
      parameters: {
        type: 'object',
        properties: {
          input: { type: 'string' },
        },
        required: ['input'],
      },
    },
  ],
};

class MyPlugin implements IPlugin {
  manifest = manifest;
  state = PluginState.UNLOADED;

  async init(context: PluginContext): Promise<void> {
    // Initialize plugin
  }

  async enable(): Promise<void> {
    this.state = PluginState.ENABLED;
  }

  async disable(): Promise<void> {
    this.state = PluginState.DISABLED;
  }

  getTool(name: string): ITool | undefined {
    // Return tool by name
  }

  getTools(): ITool[] {
    // Return all tools
  }
}

export default MyPlugin;
```

## 📖 API Reference

### Core Types

| Type | Description |
|------|-------------|
| `Result<T>` | Operation result (success/failure) |
| `Selector` | Element selector (CSS/XPath/AI) |
| `WorkflowConfig` | Workflow configuration |
| `PluginManifest` | Plugin definition |

### Core Interfaces

| Interface | Description |
|-----------|-------------|
| `IFramework` | Main framework interface |
| `IBrowserManager` | Browser instance management |
| `IScraperEngine` | Data extraction engine |
| `IWorkflowEngine` | Workflow orchestration |
| `IPluginManager` | Plugin management |

## 🛠️ Development

```bash
# Development mode
npm run dev

# Build
npm run build

# Test
npm run test

# Lint
npm run lint

# Format
npm run format

# Generate docs
npm run docs
```

## 📝 License

MIT License - see LICENSE file for details.

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

---

## Next Steps

This framework structure is **Phase 1 complete**. The following phases will implement:

1. **Phase 2** - Core module implementations (Browser, Scraper, Actions)
2. **Phase 3** - Advanced features (AI-enhanced interactions, Stealth mode)
3. **Phase 4** - Production readiness (Scheduler, Queue, Monitoring)

See `FRAMEWORK_DESIGN.md` for the complete architecture blueprint.
