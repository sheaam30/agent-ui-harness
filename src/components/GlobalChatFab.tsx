'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import type { AGUIEvent, ComposeViewPayload } from '../types/agui';
import { MarkdownMessage } from './MarkdownMessage';

// ── Component registry ────────────────────────────────────────────────────────
// Agent-declared views reference components by name. Add new components here.

interface ContractSummaryProps {
  filename?: string;
  contractType?: string;
  parties?: { provider: string; client: string };
  overallRisk?: 'high' | 'medium' | 'low';
  findingsCount?: number;
  clauseActions?: Record<string, 'accepted' | 'redline' | 'escalated'>;
  [key: string]: unknown;
}

function ContractSummary({ filename, contractType, parties, overallRisk, findingsCount, clauseActions }: ContractSummaryProps) {
  const riskColors = {
    high:   { bg: 'var(--risk-high-bg)',   border: 'var(--risk-high-border)',   text: 'var(--risk-high)' },
    medium: { bg: 'var(--risk-medium-bg)', border: 'var(--risk-medium-border)', text: 'var(--risk-medium)' },
    low:    { bg: 'var(--risk-low-bg)',    border: 'var(--risk-low-border)',    text: 'var(--risk-low)' },
  };
  const r = overallRisk ? riskColors[overallRisk] : null;
  const actionCounts = clauseActions ? Object.values(clauseActions).reduce<Record<string, number>>((acc, v) => {
    acc[v] = (acc[v] ?? 0) + 1; return acc;
  }, {}) : {};

  return (
    <div style={{
      background: 'var(--bg-panel)', border: '1px solid var(--border-subtle)',
      borderRadius: 8, padding: '12px 14px', minWidth: 200, flex: 1,
      display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {filename ?? 'Unknown file'}
      </div>
      {contractType && (
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{contractType}</div>
      )}
      {parties && (
        <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
          {parties.provider} → {parties.client}
        </div>
      )}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
        {r && overallRisk && (
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.05em', padding: '2px 7px', borderRadius: 4, background: r.bg, border: `1px solid ${r.border}`, color: r.text }}>
            {overallRisk.toUpperCase()} RISK
          </span>
        )}
        {findingsCount !== undefined && (
          <span style={{ fontSize: 10, color: 'var(--text-muted)', padding: '2px 7px', borderRadius: 4, background: 'var(--bg-card)', border: '1px solid var(--border-subtle)' }}>
            {findingsCount} issues
          </span>
        )}
      </div>
      {Object.keys(actionCounts).length > 0 && (
        <div style={{ fontSize: 10, color: 'var(--text-muted)', borderTop: '1px solid var(--border-subtle)', paddingTop: 6 }}>
          {actionCounts.accepted ? `${actionCounts.accepted} accepted` : ''}
          {actionCounts.redline ? ` · ${actionCounts.redline} redlined` : ''}
          {actionCounts.escalated ? ` · ${actionCounts.escalated} escalated` : ''}
        </div>
      )}
    </div>
  );
}

const COMPONENT_REGISTRY: Record<string, React.ComponentType<Record<string, unknown>>> = {
  ContractSummary: ContractSummary as React.ComponentType<Record<string, unknown>>,
};

// ── ComposedView ──────────────────────────────────────────────────────────────

function ComposedView({ payload, onDismiss }: { payload: ComposeViewPayload; onDismiss: () => void }) {
  return (
    <div style={{
      borderBottom: '1px solid var(--border-subtle)',
      padding: '12px 14px', background: 'var(--bg-card)',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        {payload.title && (
          <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)' }}>
            {payload.title}
          </span>
        )}
        <button onClick={onDismiss} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 14, lineHeight: 1 }}>×</button>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {payload.components.map((c, i) => {
          const Component = COMPONENT_REGISTRY[c.type];
          if (!Component) return (
            <div key={i} style={{ fontSize: 11, color: 'var(--text-muted)', padding: '4px 8px', background: 'var(--bg-panel)', borderRadius: 4, border: '1px solid var(--border-subtle)' }}>
              Unknown component: {c.type}
            </div>
          );
          return <Component key={i} {...c.props} />;
        })}
      </div>
    </div>
  );
}

interface ChatMessage {
  id: string;
  role: 'lex' | 'user';
  content: string;
  streaming?: boolean;
}

interface GlobalChatFabProps {
  getStateSnapshot?: () => unknown;
  serializeState?: (state: unknown) => string;
}

export function GlobalChatFab({ getStateSnapshot, serializeState }: GlobalChatFabProps = {}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [composedView, setComposedView] = useState<ComposeViewPayload | null>(null);
  const [input, setInput] = useState('');
  const [isLexTyping, setIsLexTyping] = useState(false);
  const currentMsgIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);

  const checkScrollPosition = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 60);
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || isLexTyping) return;
    const text = input.trim();
    setInput('');
    setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'user', content: text }]);
    setIsLexTyping(true);
    setTimeout(scrollToBottom, 0);

    const stateContext = serializeState && getStateSnapshot
      ? serializeState(getStateSnapshot())
      : undefined;

    const res = await fetch('/api/orchestrator', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, stateContext }),
    });

    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        try {
          const event = JSON.parse(line.slice(6)) as AGUIEvent;
          if (event.type === 'TEXT_MESSAGE_START') {
            currentMsgIdRef.current = event.messageId;
            setMessages(prev => [...prev, { id: event.messageId, role: 'lex', content: '', streaming: true }]);
          } else if (event.type === 'TEXT_MESSAGE_CONTENT') {
            const msgId = currentMsgIdRef.current;
            setMessages(prev => prev.map(m =>
              m.id === msgId ? { ...m, content: m.content + event.delta } : m
            ));
          } else if (event.type === 'TEXT_MESSAGE_END') {
            setMessages(prev => prev.map(m =>
              m.id === currentMsgIdRef.current ? { ...m, streaming: false } : m
            ));
            currentMsgIdRef.current = null;
          } else if (event.type === 'CUSTOM_EVENT' && event.name === 'compose_view') {
            setComposedView(event.value);
          }
        } catch {
          // ignore malformed events
        }
      }
    }
    setIsLexTyping(false);
  }, [input, isLexTyping, getStateSnapshot, serializeState]);

  return (
    <>
      {/* Chat Panel */}
      {isOpen && (
        <div style={{
          position: 'fixed', bottom: 96, right: 24, width: 456, height: 576,
          background: 'var(--bg-panel)', border: '1px solid var(--border-subtle)',
          borderRadius: 12, boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
          display: 'flex', flexDirection: 'column', zIndex: 50,
        }} className="animate-slide-up">
          {/* Header */}
          <div style={{
            padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <div>
              <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>Lex</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>Contract Review Assistant</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              style={{ color: 'var(--text-muted)', fontSize: 18, background: 'none', border: 'none', cursor: 'pointer', lineHeight: 1 }}
            >
              ×
            </button>
          </div>

          {/* Agent-composed view — rendered natively, not as text */}
          {composedView && (
            <ComposedView payload={composedView} onDismiss={() => setComposedView(null)} />
          )}

          {/* Messages */}
          <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
          <div
            ref={scrollContainerRef}
            onScroll={checkScrollPosition}
            style={{ height: '100%', overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            {messages.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', marginTop: 32 }}>
                Ask Lex about contracts in your queue, risks across reviews, or anything about your pipeline.
              </div>
            )}
            {messages.map(m => (
              <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                <div style={{
                  maxWidth: '85%', padding: '8px 12px', borderRadius: 10,
                  background: m.role === 'user' ? 'var(--interactive)' : 'var(--bg-card)',
                  border: m.role === 'lex' ? '1px solid var(--border-subtle)' : 'none',
                }}>
                  {m.content
                    ? <MarkdownMessage content={m.content} role={m.role === 'user' ? 'user' : 'agent'} />
                    : m.streaming && <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>…</span>
                  }
                </div>
              </div>
            ))}
            {isLexTyping && messages[messages.length - 1]?.role === 'user' && (
              <div style={{ display: 'flex', gap: 4, padding: '4px 0' }}>
                {[0, 1, 2].map(i => (
                  <div key={i} className="dot-blink" style={{
                    width: 6, height: 6, borderRadius: '50%',
                    background: 'var(--text-muted)', animationDelay: `${i * 0.15}s`,
                  }} />
                ))}
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {showScrollDown && (
            <button
              onClick={scrollToBottom}
              style={{
                position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)',
                height: 28, width: 28, borderRadius: '50%', border: '1px solid var(--border-default)',
                background: 'var(--bg-panel)', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1,
              }}
              aria-label="Scroll to bottom"
            >
              ↓
            </button>
          )}
          </div>

          {/* Input */}
          <div style={{ padding: 12, borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 8 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              placeholder="Ask Lex anything about your reviews…"
              disabled={isLexTyping}
              style={{
                flex: 1, padding: '8px 12px', fontSize: 13, borderRadius: 8,
                border: '1px solid var(--border-default)', background: 'var(--bg-card)',
                color: 'var(--text-primary)', outline: 'none',
              }}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || isLexTyping}
              style={{
                padding: '8px 14px', borderRadius: 8, fontSize: 13, fontWeight: 500,
                background: 'var(--interactive)', color: '#fff', border: 'none',
                cursor: 'pointer', opacity: !input.trim() || isLexTyping ? 0.5 : 1,
              }}
            >
              &#8594;
            </button>
          </div>
        </div>
      )}

      {/* FAB */}
      <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 51 }}>
        <button
          onClick={() => setIsOpen(prev => !prev)}
          style={{
            height: 44, padding: '0 18px', borderRadius: 999, border: 'none',
            background: 'var(--interactive)', color: '#fff', fontSize: 13, fontWeight: 500,
            cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
            display: 'flex', alignItems: 'center', gap: 8, transition: 'background 0.2s',
          }}
        >
          <span style={{ fontSize: 16 }}>&#9878;</span>
          Ask Lex
        </button>
      </div>
    </>
  );
}
