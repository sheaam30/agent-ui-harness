'use client';
import { useState, useRef, useEffect, useCallback } from 'react';
import type { AGUIEvent, JsonPatchOp } from '../types/agui';
import { MarkdownMessage } from './MarkdownMessage';

const TOOL_LABELS: Record<string, string> = {
  record_clause_action: 'Updating interface…',
  list_reviews:         'Fetching reviews…',
  get_review_details:   'Fetching review details…',
  compose_view:         'Composing view…',
};

function toolLabel(toolName: string): string {
  return TOOL_LABELS[toolName] ?? 'Working…';
}

type WidgetMode = 'idle' | 'active' | 'has-message';

interface ChatMessage {
  id: string;
  role: 'lex' | 'user';
  content: string;
  streaming?: boolean;
}

interface Props {
  sessionId: string | null;
  ticketId?: string;
  isRunning: boolean;
  isComplete: boolean;
  highCount: number;
  mediumCount: number;
  getStateSnapshot?: () => unknown;
  serializeState?: (state: unknown) => string;
  onStateDelta?: (delta: JsonPatchOp[]) => void;
}

export function ChatWidget({ sessionId, ticketId, isRunning, isComplete, highCount, mediumCount, getStateSnapshot, serializeState, onStateDelta }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasBeenOpened, setHasBeenOpened] = useState(false);
  const [mode, setMode] = useState<WidgetMode>('idle');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLexTyping, setIsLexTyping] = useState(false);
  const [activeToolLabel, setActiveToolLabel] = useState<string | null>(null);
  const currentMsgIdRef = useRef<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);

  // Mode transitions
  useEffect(() => {
    if (isRunning) setMode('active');
    else if (isComplete && !hasBeenOpened) setMode('has-message');
    else if (!isRunning) setMode('idle');
  }, [isRunning, isComplete, hasBeenOpened]);

  // First message when complete
  useEffect(() => {
    if (isComplete && messages.length === 0) {
      setMessages([{
        id: crypto.randomUUID(),
        role: 'lex',
        content: `Review complete. I found ${highCount} high-risk and ${mediumCount} medium-risk issues. What would you like to know?`,
      }]);
    }
  }, [isComplete]); // eslint-disable-line react-hooks/exhaustive-deps

  const checkScrollPosition = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setShowScrollDown(el.scrollHeight - el.scrollTop - el.clientHeight > 60);
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleOpen = () => {
    setIsOpen(true);
    setHasBeenOpened(true);
    if (mode === 'has-message') setMode(isRunning ? 'active' : 'idle');
  };

  const sendMessage = useCallback(async () => {
    if (!input.trim() || !sessionId || isLexTyping) return;
    const text = input.trim();
    setInput('');
    setMessages(prev => [...prev, { id: crypto.randomUUID(), role: 'user', content: text }]);
    setIsLexTyping(true);
    // Scroll to bottom when the user sends — they always want to see their own message
    setTimeout(scrollToBottom, 0);

    const stateContext = serializeState && getStateSnapshot
      ? serializeState(getStateSnapshot())
      : undefined;

    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, ticketId, stateContext, message: text }),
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
          } else if (event.type === 'TOOL_CALL_START') {
            setActiveToolLabel(toolLabel(event.toolCallName));
          } else if (event.type === 'TOOL_CALL_END') {
            setActiveToolLabel(null);
          } else if (event.type === 'STATE_DELTA') {
            onStateDelta?.(event.delta);
          }
        } catch {
          // ignore malformed events
        }
      }
    }
    setIsLexTyping(false);
    setActiveToolLabel(null);
  }, [input, sessionId, isLexTyping, scrollToBottom, getStateSnapshot, serializeState, onStateDelta]);

  const fabLabel = mode === 'active' ? 'Lex is reviewing…' : mode === 'has-message' ? 'Lex' : 'Ask Lex';
  const fabBg = mode === 'idle' ? 'var(--text-muted)' : 'var(--interactive)';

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
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>Lex</span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 8 }}>Senior Contract Attorney</span>
            </div>
            <button onClick={() => setIsOpen(false)} style={{ color: 'var(--text-muted)', fontSize: 18, background: 'none', border: 'none', cursor: 'pointer', lineHeight: 1 }}>×</button>
          </div>

          {/* Messages */}
          <div style={{ position: 'relative', flex: 1, overflow: 'hidden' }}>
          <div
            ref={scrollContainerRef}
            onScroll={checkScrollPosition}
            style={{ height: '100%', overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
          >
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
            {activeToolLabel && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '4px 2px' }}>
                <span className="animate-pulse" style={{
                  width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                  background: 'var(--interactive)', display: 'inline-block',
                }} />
                <span style={{ fontSize: 12, color: 'var(--interactive)', fontWeight: 500 }}>
                  {activeToolLabel}
                </span>
              </div>
            )}
            {isLexTyping && !activeToolLabel && messages[messages.length - 1]?.role === 'user' && (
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

          {/* Scroll-down arrow — visible when content is below the viewport */}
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
              placeholder={isComplete ? 'Ask Lex anything about this review…' : 'Review in progress…'}
              disabled={!isComplete || isLexTyping}
              style={{
                flex: 1, padding: '8px 12px', fontSize: 13, borderRadius: 8,
                border: '1px solid var(--border-default)', background: 'var(--bg-card)',
                color: 'var(--text-primary)', outline: 'none',
              }}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || !isComplete || isLexTyping}
              style={{
                padding: '8px 14px', borderRadius: 8, fontSize: 13, fontWeight: 500,
                background: 'var(--interactive)', color: '#fff', border: 'none',
                cursor: 'pointer', opacity: (!input.trim() || !isComplete) ? 0.5 : 1,
              }}
            >&#8594;</button>
          </div>
        </div>
      )}

      {/* FAB */}
      <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 51 }}>
        {mode === 'has-message' && !isOpen && (
          <div style={{
            position: 'absolute', top: -4, right: -4, width: 16, height: 16,
            background: 'var(--risk-high)', borderRadius: '50%', zIndex: 52,
            border: '2px solid white',
          }} />
        )}
        <button
          onClick={isOpen ? () => setIsOpen(false) : handleOpen}
          style={{
            height: 44, padding: '0 18px', borderRadius: 999, border: 'none',
            background: fabBg, color: '#fff', fontSize: 13, fontWeight: 500,
            cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
            display: 'flex', alignItems: 'center', gap: 8, transition: 'background 0.2s',
          }}
          className={mode === 'active' ? 'animate-pulse-ring' : ''}
        >
          <span style={{ fontSize: 16 }}>&#9878;</span>
          {fabLabel}
        </button>
      </div>
    </>
  );
}
