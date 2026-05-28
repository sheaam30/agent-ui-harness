import type { Agent } from '@earendil-works/pi-agent-core';
import { createGlobalOrchestratorAgent } from './agent/agents';
import { globalOrchestratorTools } from './agent/global-tools';

let _globalOrchestratorAgent: Agent | null = null;

export function getGlobalOrchestratorAgent(): Agent {
  if (!_globalOrchestratorAgent) {
    _globalOrchestratorAgent = createGlobalOrchestratorAgent(globalOrchestratorTools);
  }
  return _globalOrchestratorAgent;
}

// Clears the singleton so it rebuilds with the latest tools/prompt on next call.
// Call this after updating globalOrchestratorTools in development.
export function resetGlobalOrchestratorAgent(): void {
  _globalOrchestratorAgent = null;
}
