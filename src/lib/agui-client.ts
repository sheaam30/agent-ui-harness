'use client';
import { useState, useCallback, useRef } from 'react';
import type { AGUIEvent } from '../types/agui';
import type { LexComponent } from './a2ui/types';

export type PipelineStage = {
  id: 'classify' | 'extract' | 'analyze' | 'synthesize';
  label: string;
  status: 'pending' | 'running' | 'complete' | 'error';
  message?: string;
};

export type Finding =
  | { kind: 'clause'; id: string; component: Extract<LexComponent, { type: 'ClauseCard' }> }
  | { kind: 'clarification'; id: string; component: Extract<LexComponent, { type: 'ClarificationRequest' }> }
  | { kind: 'memo'; id: string; component: Extract<LexComponent, { type: 'ReviewMemo' }> }
  | { kind: 'text'; id: string; content: string };

const INITIAL_STAGES: PipelineStage[] = [
  { id: 'classify', label: 'Reading the contract', status: 'pending' },
  { id: 'extract', label: 'Pulling out key terms', status: 'pending' },
  { id: 'analyze', label: 'Checking for risks', status: 'pending' },
  { id: 'synthesize', label: 'Writing your memo', status: 'pending' },
];

export function useLegalReview() {
  const [stages, setStages] = useState<PipelineStage[]>(INITIAL_STAGES.map(s => ({ ...s })));
  const [findings, setFindings] = useState<Finding[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [pendingClarification, setPendingClarification] = useState<Extract<LexComponent, { type: 'ClarificationRequest' }> | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [clauseActions, setClauseActions] = useState<Record<string, 'accepted' | 'redline' | 'escalated'>>({});
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const currentTextIdRef = useRef<string | null>(null);

  // Use a ref for handleEvent to avoid stale closures in processStream
  const handleEventRef = useRef<(event: AGUIEvent) => void>(null!);

  const resetState = useCallback(() => {
    setStages(INITIAL_STAGES.map(s => ({ ...s })));
    setFindings([]);
    setIsRunning(false);
    setPendingClarification(null);
    setIsComplete(false);
    setClauseActions({});
    setSessionId(null);
    sessionIdRef.current = null;
    currentTextIdRef.current = null;
  }, []);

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
          } else if (c.type === 'ClauseCard') {
            setFindings(prev => [...prev, { kind: 'clause', id: crypto.randomUUID(), component: c }]);
          } else if (c.type === 'ClarificationRequest') {
            setPendingClarification(c);
            setFindings(prev => [...prev, { kind: 'clarification', id: c.id, component: c }]);
          } else if (c.type === 'ReviewMemo') {
            setIsComplete(true);
            setFindings(prev => [...prev, { kind: 'memo', id: crypto.randomUUID(), component: c }]);
          }
        }
        break;
      case 'RUN_FINISHED':
        setIsRunning(false);
        break;
      case 'RUN_ERROR':
        setIsRunning(false);
        break;
    }
  }, []);

  // Keep the ref current so processStream can always access latest handleEvent
  handleEventRef.current = handleEvent;

  const processStream = useCallback((response: Response) => {
    const sid = response.headers.get('X-Session-Id');
    if (sid) {
      sessionIdRef.current = sid;
      setSessionId(sid);
    }

    const reader = response.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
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
    pump();
  }, []);

  const startReview = useCallback(async (contractText: string) => {
    resetState();
    setIsRunning(true);
    const res = await fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contractText, sessionId: null }),
    });
    processStream(res);
  }, [resetState, processStream]);

  const answerClarification = useCallback(async (clarificationId: string, answer: string) => {
    setPendingClarification(null);
    setIsRunning(true);
    const res = await fetch('/api/clarify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: sessionIdRef.current, questionId: clarificationId, answer }),
    });
    processStream(res);
  }, [processStream]);

  const sendAction = useCallback(async (action: string, payload: Record<string, unknown>) => {
    // Optimistically update UI for clause actions
    if (action === 'clause_accepted' && payload.clauseType) {
      setClauseActions(prev => ({ ...prev, [payload.clauseType as string]: 'accepted' }));
    } else if (action === 'clause_redline' && payload.clauseType) {
      setClauseActions(prev => ({ ...prev, [payload.clauseType as string]: 'redline' }));
    } else if (action === 'clause_escalated' && payload.clauseType) {
      setClauseActions(prev => ({ ...prev, [payload.clauseType as string]: 'escalated' }));
    }

    setIsRunning(true);
    const res = await fetch('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: sessionIdRef.current,
        action,
        payload,
      }),
    });
    processStream(res);
  }, [processStream]);

  const highCount = findings.filter(f => f.kind === 'clause' && f.component.risk === 'high').length;
  const mediumCount = findings.filter(f => f.kind === 'clause' && f.component.risk === 'medium').length;

  return {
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
    hasStarted: stages.some(s => s.status !== 'pending'),
  };
}
