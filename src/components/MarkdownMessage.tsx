'use client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { Components } from 'react-markdown';

interface Props {
  content: string;
  role: 'agent' | 'user';
}

export function MarkdownMessage({ content, role }: Props) {
  const isUser = role === 'user';

  const textColor    = isUser ? '#fff'                        : 'var(--text-primary)';
  const mutedColor   = isUser ? 'rgba(255,255,255,0.75)'      : 'var(--text-muted)';
  const codeBg       = isUser ? 'rgba(255,255,255,0.15)'      : 'var(--bg-card)';
  const codeBorder   = isUser ? 'rgba(255,255,255,0.2)'       : 'var(--border-subtle)';
  const hrColor      = isUser ? 'rgba(255,255,255,0.2)'       : 'var(--border-subtle)';
  const tableBorder  = isUser ? 'rgba(255,255,255,0.25)'      : 'var(--border-subtle)';
  const tableHeadBg  = isUser ? 'rgba(255,255,255,0.12)'      : 'var(--bg-card)';
  const tableRowHover= isUser ? 'rgba(255,255,255,0.06)'      : 'var(--bg-card)';

  const components: Components = {
    p({ children }) {
      return (
        <p style={{ margin: '0 0 8px 0', lineHeight: 1.6, color: textColor, fontSize: 13 }}>
          {children}
        </p>
      );
    },
    strong({ children }) {
      return <strong style={{ fontWeight: 600, color: textColor }}>{children}</strong>;
    },
    em({ children }) {
      return <em style={{ fontStyle: 'italic', color: mutedColor }}>{children}</em>;
    },
    ul({ children }) {
      return (
        <ul style={{ margin: '2px 0 8px 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {children}
        </ul>
      );
    },
    ol({ children }) {
      return (
        <ol style={{ margin: '2px 0 8px 0', paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {children}
        </ol>
      );
    },
    li({ children }) {
      return (
        <li style={{ fontSize: 13, lineHeight: 1.55, color: textColor }}>
          {children}
        </li>
      );
    },
    h1({ children }) {
      return (
        <p style={{ fontWeight: 700, fontSize: 14, color: textColor, margin: '10px 0 4px 0', letterSpacing: '-0.01em' }}>
          {children}
        </p>
      );
    },
    h2({ children }) {
      return (
        <p style={{ fontWeight: 700, fontSize: 13, color: textColor, margin: '10px 0 4px 0' }}>
          {children}
        </p>
      );
    },
    h3({ children }) {
      return (
        <p style={{ fontWeight: 600, fontSize: 13, color: textColor, margin: '8px 0 3px 0' }}>
          {children}
        </p>
      );
    },

    // ── Tables ──────────────────────────────────────────────────────────────
    table({ children }) {
      return (
        <div style={{ overflowX: 'auto', margin: '6px 0 10px 0' }}>
          <table style={{
            width: '100%', borderCollapse: 'collapse',
            fontSize: 12, lineHeight: 1.5,
            border: `1px solid ${tableBorder}`, borderRadius: 6,
          }}>
            {children}
          </table>
        </div>
      );
    },
    thead({ children }) {
      return (
        <thead style={{ background: tableHeadBg }}>
          {children}
        </thead>
      );
    },
    tbody({ children }) {
      return <tbody>{children}</tbody>;
    },
    tr({ children }) {
      return (
        <tr style={{
          borderBottom: `1px solid ${tableBorder}`,
          transition: 'background 0.1s',
        }}
          onMouseEnter={e => (e.currentTarget.style.background = tableRowHover)}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          {children}
        </tr>
      );
    },
    th({ children }) {
      return (
        <th style={{
          padding: '7px 10px', textAlign: 'left',
          fontWeight: 600, color: textColor,
          borderRight: `1px solid ${tableBorder}`,
          whiteSpace: 'nowrap',
        }}>
          {children}
        </th>
      );
    },
    td({ children }) {
      return (
        <td style={{
          padding: '6px 10px', color: textColor,
          borderRight: `1px solid ${tableBorder}`,
          verticalAlign: 'top',
        }}>
          {children}
        </td>
      );
    },

    // ── Code ────────────────────────────────────────────────────────────────
    pre({ children }) {
      return (
        <pre style={{
          background: codeBg, border: `1px solid ${codeBorder}`,
          borderRadius: 6, padding: '8px 10px', margin: '4px 0 8px 0',
          overflowX: 'auto', fontSize: 12, lineHeight: 1.5,
        }}>
          {children}
        </pre>
      );
    },
    code({ children, className }) {
      const isBlock = !!className?.startsWith('language-');
      if (isBlock) {
        return <code style={{ color: textColor, fontFamily: 'monospace' }}>{children}</code>;
      }
      return (
        <code style={{
          background: codeBg, border: `1px solid ${codeBorder}`,
          borderRadius: 3, padding: '1px 5px',
          fontSize: 12, fontFamily: 'monospace', color: textColor,
        }}>
          {children}
        </code>
      );
    },

    blockquote({ children }) {
      return (
        <blockquote style={{
          borderLeft: `3px solid ${hrColor}`,
          margin: '4px 0 8px 0', paddingLeft: 10,
          color: mutedColor, fontStyle: 'italic',
        }}>
          {children}
        </blockquote>
      );
    },
    hr() {
      return <hr style={{ border: 'none', borderTop: `1px solid ${hrColor}`, margin: '8px 0' }} />;
    },
    a({ href, children }) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: isUser ? 'rgba(255,255,255,0.9)' : 'var(--interactive)', textDecoration: 'underline' }}
        >
          {children}
        </a>
      );
    },
  };

  return (
    <div style={{ fontSize: 13, lineHeight: 1.55 }}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
