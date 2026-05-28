'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import type { Ticket } from '../lib/ticket-store';
import type { AGUIEvent } from '../types/agui';
import type { PipelineStage, Finding } from '../lib/agui-client';
import type { LexComponent } from '../lib/a2ui/types';
import { PipelineStatus } from './PipelineStatus';
import { FindingsFeed } from './FindingsFeed';
import { ChatWidget } from './ChatWidget';
import { usePageAgentState } from '../lib/use-page-state';
import { serializeReviewState } from '../lib/state-schemas';
import type { ReviewSessionState } from '../lib/state-schemas';

const INITIAL_STAGES: PipelineStage[] = [
  { id: 'classify', label: 'Reading the contract', status: 'pending' },
  { id: 'extract', label: 'Pulling out key terms', status: 'pending' },
  { id: 'analyze', label: 'Checking for risks', status: 'pending' },
  { id: 'synthesize', label: 'Writing your memo', status: 'pending' },
];

function stagesFromTicketStatus(status: Ticket['status']): PipelineStage[] {
  const stages = INITIAL_STAGES.map(s => ({ ...s }));
  switch (status) {
    case 'queued':
      // all pending
      break;
    case 'classifying':
      stages[0] = { ...stages[0], status: 'running' };
      break;
    case 'reviewing':
      stages[0] = { ...stages[0], status: 'complete' };
      stages[1] = { ...stages[1], status: 'running' };
      stages[2] = { ...stages[2], status: 'running' };
      break;
    case 'synthesizing':
      stages[0] = { ...stages[0], status: 'complete' };
      stages[1] = { ...stages[1], status: 'complete' };
      stages[2] = { ...stages[2], status: 'complete' };
      stages[3] = { ...stages[3], status: 'running' };
      break;
    case 'complete':
      return stages.map(s => ({ ...s, status: 'complete' }));
    case 'needs_input':
      // Show current stage as running
      stages[0] = { ...stages[0], status: 'complete' };
      stages[1] = { ...stages[1], status: 'running' };
      break;
    case 'error':
      // Show first non-complete stage as error
      stages[0] = { ...stages[0], status: 'error' };
      break;
  }
  return stages;
}

interface Props {
  ticketId: string;
}

export function ReviewDetailShell({ ticketId }: Props) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [stages, setStages] = useState<PipelineStage[]>(INITIAL_STAGES.map(s => ({ ...s })));
  const [findings, setFindings] = useState<Finding[]>([]);
  const [pendingClarification, setPendingClarification] = useState<Extract<LexComponent, { type: 'ClarificationRequest' }> | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const currentTextIdRef = useRef<string | null>(null);

  const initialSessionState: ReviewSessionState = {
    ticketId,
    filename: '',
    status: 'queued',
    findingsCount: 0,
    highRiskCount: 0,
    mediumRiskCount: 0,
    clauseActions: {},
  };

  const { state: sessionState, patchState, applyDelta, getSnapshot } = usePageAgentState<ReviewSessionState>(initialSessionState);

  // Keep a ref for handleEvent to avoid stale closures
  const handleEventRef = useRef<(event: AGUIEvent) => void>(null!);

  const handleEvent = useCallback((event: AGUIEvent) => {
    switch (event.type) {
      case 'RUN_STARTED':
        setIsRunning(true);
        break;
      case 'TEXT_MESSAGE_START':
        currentTextIdRef.current = event.messageId;
        break;
      case 'TEXT_MESSAGE_CONTENT': {
        const msgId = currentTextIdRef.current ?? crypto.randomUUID();
        setFindings(prev => {
          const last = prev[prev.length - 1];
          if (last?.kind === 'text' && last.id === msgId) {
            return [...prev.slice(0, -1), { ...last, content: last.content + event.delta }];
          }
          return [...prev, { kind: 'text', id: msgId, content: event.delta }];
        });
        break;
      }
      case 'TEXT_MESSAGE_END':
        currentTextIdRef.current = null;
        break;
      case 'CUSTOM_EVENT':
        if (event.name === 'a2ui') {
          const c = event.value;
          if (c.type === 'StageUpdate') {
            setStages(prev => prev.map(s =>
              s.id === c.stage ? { ...s, status: c.status, message: c.message } : s
            ));
            patchState({ currentStage: c.stage });
          } else if (c.type === 'ClauseCard') {
            setFindings(prev => [...prev, { kind: 'clause', id: crypto.randomUUID(), component: c }]);
            // Update counts in session state
            const snap = getSnapshot();
            const newFindingsCount = snap.findingsCount + 1;
            const newHighCount = snap.highRiskCount + (c.risk === 'high' ? 1 : 0);
            const newMediumCount = snap.mediumRiskCount + (c.risk === 'medium' ? 1 : 0);
            patchState({
              findingsCount: newFindingsCount,
              highRiskCount: newHighCount,
              mediumRiskCount: newMediumCount,
            });
          } else if (c.type === 'ClarificationRequest') {
            setPendingClarification(c);
            setFindings(prev => [...prev, { kind: 'clarification', id: c.id, component: c }]);
          } else if (c.type === 'ReviewMemo') {
            setIsComplete(true);
            setFindings(prev => [...prev, { kind: 'memo', id: crypto.randomUUID(), component: c }]);
            patchState({ status: 'complete', overallRisk: c.overallRisk });
          }
        }
        break;
      case 'RUN_FINISHED':
        setIsRunning(false);
        if (event.outcome.type === 'interrupt') {
          patchState({ status: 'needs_input' });
        }
        break;
      case 'STATE_DELTA':
        applyDelta(event.delta);
        break;
      case 'RUN_ERROR':
        setIsRunning(false);
        break;
    }
  }, [patchState, applyDelta, getSnapshot]);

  handleEventRef.current = handleEvent;

  // Initial fetch
  useEffect(() => {
    fetch(`/api/tickets/${ticketId}`)
      .then(res => res.json())
      .then(({ ticket: t }: { ticket: Ticket }) => {
        setTicket(t);
        setStages(stagesFromTicketStatus(t.status));

        // Sync identity fields into session state
        patchState({
          filename: t.filename ?? '',
          status: t.status as ReviewSessionState['status'],
          contractType: t.contractType,
          parties: t.parties,
          agreementType: t.agreementType,
        });

        // For complete tickets, pre-populate findings from stored data
        if (t.status === 'complete') {
          setIsComplete(true);
          setIsRunning(false);
          const initial: Finding[] = t.findings.map(f => ({
            kind: 'clause' as const,
            id: crypto.randomUUID(),
            component: { type: 'ClauseCard' as const, ...f },
          }));
          if (t.memo) {
            initial.push({
              kind: 'memo' as const,
              id: crypto.randomUUID(),
              component: {
                type: 'ReviewMemo' as const,
                contractType: t.memo.contractType,
                parties: t.memo.parties,
                agreementType: t.memo.agreementType,
                overallRisk: t.memo.overallRisk,
                executiveSummary: t.memo.executiveSummary,
                keyIssues: t.memo.keyIssues,
                recommendations: t.memo.recommendations,
              },
            });
          }
          setFindings(initial);

          // Sync complete-ticket state
          const highCount = t.findings.filter(f => f.risk === 'high').length;
          const mediumCount = t.findings.filter(f => f.risk === 'medium').length;
          patchState({
            status: 'complete',
            overallRisk: t.overallRisk,
            findingsCount: t.findingsCount ?? t.findings.length,
            highRiskCount: highCount,
            mediumRiskCount: mediumCount,
            clauseActions: t.clauseActions ?? {},
          });
        } else if (t.status !== 'error' && t.status !== 'queued') {
          // Active ticket — connect to SSE event stream
          setIsRunning(true);
        }
      })
      .catch(console.error);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId]);

  // SSE connection for non-complete tickets
  useEffect(() => {
    if (!ticket) return;
    if (ticket.status === 'complete' || ticket.status === 'error') return;

    const controller = new AbortController();
    let buffer = '';

    fetch(`/api/tickets/${ticketId}/events`, { signal: controller.signal })
      .then(res => {
        const reader = res.body!.getReader();
        const decoder = new TextDecoder();

        const pump = async () => {
          while (true) {
            let result: ReadableStreamReadResult<Uint8Array>;
            try {
              result = await reader.read();
            } catch {
              break;
            }
            if (result.done) break;
            buffer += decoder.decode(result.value, { stream: true });
            const lines = buffer.split('\n\n');
            buffer = lines.pop() ?? '';
            for (const line of lines) {
              if (!line.startsWith('data: ')) continue;
              const raw = line.slice(6).trim();
              if (!raw) continue;
              try {
                handleEventRef.current(JSON.parse(raw) as AGUIEvent);
              } catch {
                // ignore malformed events
              }
            }
          }
          setIsRunning(false);
        };

        pump().catch(() => setIsRunning(false));
      })
      .catch(() => {
        // ignore abort errors
      });

    return () => {
      controller.abort();
    };
  }, [ticket, ticketId]);

  const answerClarification = useCallback(async (clarificationId: string, answer: string) => {
    setPendingClarification(null);
    setIsRunning(true);
    await fetch(`/api/tickets/${ticketId}/clarify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answer }),
    });
    // Pipeline resumes and emits events via SSE
  }, [ticketId]);

  const sendAction = useCallback(async (action: string, payload: Record<string, unknown>) => {
    const actionMap: Record<string, 'accepted' | 'redline' | 'escalated'> = {
      clause_accepted: 'accepted',
      clause_redline: 'redline',
      clause_escalated: 'escalated',
    };
    const clauseAction = actionMap[action];
    const clauseType = payload.clauseType as string | undefined;
    if (clauseAction && clauseType) {
      patchState({ clauseActions: { ...getSnapshot().clauseActions, [clauseType]: clauseAction } });
      // Persist to ticket so the orchestrator can see user decisions without being told in chat
      fetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clauseActions: { [clauseType]: clauseAction } }),
      }).catch(console.error);
    }
  }, [ticketId, patchState, getSnapshot]);

  const clauseCount = findings.filter(f => f.kind === 'clause').length;
  const highCount = findings.filter(f => f.kind === 'clause' && f.component.risk === 'high').length;
  const mediumCount = findings.filter(f => f.kind === 'clause' && f.component.risk === 'medium').length;

  const sessionId = ticket?.sessionId ?? null;
  const filename = ticket?.filename ?? '';

  // The live risk badge reads from sessionState.overallRisk when running
  const liveRisk = sessionState.overallRisk ?? null;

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Link
            href="/"
            style={{
              fontSize: 13,
              color: 'var(--text-muted)',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            ← Queue
          </Link>
          <div style={{ width: 1, height: 16, background: 'var(--border-default)' }} />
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
            {filename && (
              <span style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {filename}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12 }}>
          {/* Live risk badge — updates via STATE_DELTA as agent finds risky clauses */}
          {liveRisk && isRunning && (() => {
            const colors = {
              high:   { bg: 'var(--risk-high-bg)',   border: 'var(--risk-high-border)',   dot: 'var(--risk-high)',   label: 'HIGH RISK' },
              medium: { bg: 'var(--risk-medium-bg)', border: 'var(--risk-medium-border)', dot: 'var(--risk-medium)', label: 'MEDIUM RISK' },
              low:    { bg: 'var(--risk-low-bg)',    border: 'var(--risk-low-border)',    dot: 'var(--risk-low)',    label: 'LOW RISK' },
            }[liveRisk];
            return (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '4px 10px', borderRadius: 999,
                background: colors.bg, border: `1px solid ${colors.border}`,
              }}>
                <span className="animate-pulse" style={{
                  width: 6, height: 6, borderRadius: '50%',
                  background: colors.dot, display: 'inline-block', flexShrink: 0,
                }} />
                <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: colors.dot }}>
                  {colors.label}
                </span>
              </div>
            );
          })()}
          {highCount > 0 && (
            <span style={{ color: 'var(--risk-high)', fontWeight: 600 }}>
              {highCount} high
            </span>
          )}
          {mediumCount > 0 && (
            <span style={{ color: 'var(--risk-medium)', fontWeight: 600 }}>
              {mediumCount} medium
            </span>
          )}
          {isComplete && (
            <span style={{ color: 'var(--status-complete)', fontWeight: 600 }}>
              Review complete
            </span>
          )}
        </div>
      </header>

      {/* Main split layout */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left: Contract info panel */}
        <div
          style={{
            width: '44%',
            borderRight: '1px solid var(--border-subtle)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--bg-panel)',
          }}
        >
          <div style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border-subtle)',
          }}>
            <span style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
              Contract
            </span>
          </div>

          {ticket ? (
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
              {/* File info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{
                    width: 40, height: 40, borderRadius: 6,
                    background: filename.toLowerCase().endsWith('.pdf') ? '#FDF2F1' : '#EEF3FA',
                    border: `1px solid ${filename.toLowerCase().endsWith('.pdf') ? 'var(--risk-high-border)' : 'var(--border-default)'}`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 20, flexShrink: 0,
                  }}>
                    {filename.toLowerCase().endsWith('.pdf') ? '📄' : '📝'}
                  </div>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {filename}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      Submitted {new Date(ticket.submittedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>

              {/* Classification info */}
              {(ticket.contractType || ticket.parties) && (
                <div style={{
                  padding: '14px 16px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 8,
                  display: 'flex', flexDirection: 'column', gap: 10,
                }}>
                  <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
                    Classification
                  </div>
                  {ticket.contractType && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Type</span>
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)' }}>{ticket.contractType}</span>
                    </div>
                  )}
                  {ticket.agreementType && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Direction</span>
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', textTransform: 'capitalize' }}>{ticket.agreementType}</span>
                    </div>
                  )}
                  {ticket.parties && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Provider</span>
                        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)' }}>{ticket.parties.provider}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Client</span>
                        <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)' }}>{ticket.parties.client}</span>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Summary stats */}
              {ticket.status === 'complete' && (
                <div style={{
                  padding: '14px 16px',
                  background: ticket.overallRisk === 'high' ? 'var(--risk-high-bg)' : ticket.overallRisk === 'medium' ? 'var(--risk-medium-bg)' : 'var(--risk-low-bg)',
                  border: `1px solid ${ticket.overallRisk === 'high' ? 'var(--risk-high-border)' : ticket.overallRisk === 'medium' ? 'var(--risk-medium-border)' : 'var(--risk-low-border)'}`,
                  borderRadius: 8,
                  display: 'flex', flexDirection: 'column', gap: 6,
                }}>
                  <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
                    Summary
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Overall risk</span>
                    <span style={{
                      fontSize: 12, fontWeight: 600, textTransform: 'uppercase',
                      color: ticket.overallRisk === 'high' ? 'var(--risk-high)' : ticket.overallRisk === 'medium' ? 'var(--risk-medium)' : 'var(--risk-low)',
                    }}>
                      {ticket.overallRisk}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Issues found</span>
                    <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)' }}>{ticket.findingsCount}</span>
                  </div>
                </div>
              )}

              {ticket.status === 'error' && ticket.error && (
                <div style={{
                  padding: '12px 16px',
                  background: 'var(--risk-high-bg)',
                  border: '1px solid var(--risk-high-border)',
                  borderRadius: 8,
                  fontSize: 13, color: 'var(--risk-high)',
                }}>
                  Error: {ticket.error}
                </div>
              )}
            </div>
          ) : (
            <div style={{ padding: 20, fontSize: 13, color: 'var(--text-muted)' }}>
              Loading...
            </div>
          )}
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
              onAction={sendAction}
              clauseActions={sessionState.clauseActions}
            />
          </div>
        </div>
      </div>

      <ChatWidget
        sessionId={sessionId}
        ticketId={ticketId}
        isRunning={isRunning}
        isComplete={isComplete}
        highCount={highCount}
        mediumCount={mediumCount}
        getStateSnapshot={getSnapshot}
        serializeState={serializeReviewState as (state: unknown) => string}
        onStateDelta={applyDelta}
      />
    </div>
  );
}
