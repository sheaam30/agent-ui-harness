'use client';
import { useState, useCallback } from 'react';
import { useLegalReview } from '../lib/agui-client';
import { ContractPanel } from './ContractPanel';
import { PipelineStatus } from './PipelineStatus';
import { FindingsFeed } from './FindingsFeed';
import { ChatWidget } from './ChatWidget';

export function ReviewShell() {
  const [contractText, setContractText] = useState('');
  const {
    stages,
    findings,
    isRunning,
    pendingClarification,
    isComplete,
    startReview,
    answerClarification,
    sendAction,
    clauseActions,
    highCount,
    mediumCount,
    sessionId,
    hasStarted,
  } = useLegalReview();

  const handleStartReview = useCallback(() => {
    if (contractText.trim()) {
      startReview(contractText);
    }
  }, [contractText, startReview]);

  const handleStartNew = useCallback(() => {
    setContractText('');
    // The hook's resetState is called internally on next startReview
    // But we need to reload state — simplest is to reload the page or use a key reset
    window.location.reload();
  }, []);

  const clauseCount = findings.filter(f => f.kind === 'clause').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-page)' }}>
      {/* Header */}
      <header
        style={{
          background: 'var(--bg-panel)',
          borderBottom: '1px solid var(--border-subtle)',
          padding: '0 24px',
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '-0.02em',
            }}
          >
            Lex Bridge
          </span>
          <span
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
            }}
          >
            Contract Review
          </span>
        </div>

        {hasStarted && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 12 }}>
            {highCount > 0 && (
              <span style={{ color: 'var(--risk-high)', fontWeight: 600 }}>
                {highCount} high risk
              </span>
            )}
            {mediumCount > 0 && (
              <span style={{ color: 'var(--risk-medium)', fontWeight: 600 }}>
                {mediumCount} medium risk
              </span>
            )}
            {isComplete && (
              <span style={{ color: 'var(--status-complete)', fontWeight: 600 }}>
                Review complete
              </span>
            )}
          </div>
        )}
      </header>

      {/* Main split layout */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left: Contract panel */}
        <div
          style={{
            width: '44%',
            borderRight: '1px solid var(--border-subtle)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <ContractPanel
              contractText={contractText}
              onContractChange={setContractText}
              onStartReview={handleStartReview}
              isRunning={isRunning}
              hasStarted={hasStarted}
            />
          </div>
        </div>

        {/* Right: Pipeline + Findings */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* Sticky pipeline status */}
          <div style={{ flexShrink: 0 }}>
            <PipelineStatus stages={stages} findingsCount={clauseCount} />
          </div>

          {/* Scrollable findings feed */}
          <div style={{ flex: 1, overflowY: 'auto' }}>
            <FindingsFeed
              findings={findings}
              onAnswer={answerClarification}
              pendingClarification={pendingClarification}
              isRunning={isRunning}
              onStartNew={handleStartNew}
              onAction={sendAction}
              clauseActions={clauseActions}
            />
          </div>
        </div>
      </div>

      <ChatWidget
        sessionId={sessionId}
        isRunning={isRunning}
        isComplete={isComplete}
        highCount={highCount}
        mediumCount={mediumCount}
      />
    </div>
  );
}
