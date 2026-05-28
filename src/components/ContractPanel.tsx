'use client';
import { useCallback, useRef, useState } from 'react';

interface Props {
  contractText: string;
  onContractChange: (text: string) => void;
  onStartReview: () => void;
  isRunning: boolean;
  hasStarted: boolean;
}

function wordCount(text: string): number {
  return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
}

export function ContractPanel({ contractText, onContractChange, onStartReview, isRunning, hasStarted }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadState, setUploadState] = useState<'idle' | 'uploading' | 'error'>('idle');
  const [uploadError, setUploadError] = useState('');
  const [uploadedFilename, setUploadedFilename] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const count = wordCount(contractText);
  const canStart = contractText.trim().length > 0 && !isRunning && !hasStarted;
  const isReadOnly = hasStarted;
  const hasFile = uploadedFilename !== '';

  const processFile = useCallback(async (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.pdf') && !ext.endsWith('.docx')) {
      setUploadError('Please upload a PDF or DOCX file.');
      setUploadState('error');
      return;
    }

    setUploadState('uploading');
    setUploadError('');

    const form = new FormData();
    form.append('file', file);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: form });
      const json = await res.json();
      if (!res.ok) {
        setUploadError(json.error ?? 'Upload failed.');
        setUploadState('error');
      } else {
        onContractChange(json.text);
        setUploadedFilename(json.filename);
        setUploadState('idle');
      }
    } catch {
      setUploadError('Network error. Please try again.');
      setUploadState('error');
    }
  }, [onContractChange]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }, [processFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  }, [processFile]);

  const clearFile = useCallback(() => {
    setUploadedFilename('');
    onContractChange('');
    setUploadState('idle');
    setUploadError('');
  }, [onContractChange]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-panel)' }}>

      {/* Header */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 10,
        background: 'var(--bg-panel)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: '14px 20px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)' }}>
          Contract
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {count > 0 && (
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {count.toLocaleString()} words
            </span>
          )}
          {hasFile && !hasStarted && (
            <button onClick={clearFile} style={{
              fontSize: 11, color: 'var(--text-muted)', background: 'none',
              border: '1px solid var(--border-default)', borderRadius: 4,
              padding: '2px 8px', cursor: 'pointer',
            }}>
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Upload strip — shown when no contract loaded and review not started */}
      {!hasStarted && !hasFile && (
        <div
          onDrop={handleDrop}
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onClick={() => fileInputRef.current?.click()}
          style={{
            margin: '16px 20px 0',
            padding: '14px 16px',
            border: `1.5px dashed ${isDragging ? 'var(--interactive)' : 'var(--border-default)'}`,
            borderRadius: 8,
            background: isDragging ? '#EEF3FA' : 'var(--bg-card)',
            display: 'flex', alignItems: 'center', gap: 10,
            cursor: uploadState === 'uploading' ? 'default' : 'pointer',
            transition: 'border-color 0.15s, background 0.15s',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: 18 }}>{uploadState === 'uploading' ? '⏳' : '📄'}</span>
          <div>
            <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
              {uploadState === 'uploading'
                ? 'Extracting text…'
                : 'Drop a PDF or DOCX, or click to upload'}
            </span>
            {uploadState === 'error' && (
              <div style={{ fontSize: 12, color: 'var(--risk-high)', marginTop: 2 }}>{uploadError}</div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            onChange={handleFileInput}
            style={{ display: 'none' }}
          />
        </div>
      )}

      {/* Uploaded file chip */}
      {hasFile && !hasStarted && (
        <div style={{
          margin: '12px 20px 0',
          padding: '8px 12px',
          background: 'var(--risk-low-bg)',
          border: '1px solid var(--risk-low-border)',
          borderRadius: 6,
          display: 'flex', alignItems: 'center', gap: 8,
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 14 }}>📄</span>
          <span style={{ fontSize: 12, color: 'var(--risk-low)', fontWeight: 500, flex: 1 }}>{uploadedFilename}</span>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{count.toLocaleString()} words extracted</span>
        </div>
      )}

      {/* Contract text preview — read-only, shown after file uploaded or review started */}
      {(hasFile || hasStarted) && (
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <textarea
            value={contractText}
            readOnly
            style={{
              flex: 1, width: '100%', resize: 'none', border: 'none', outline: 'none',
              padding: '16px 20px',
              fontSize: 13, lineHeight: 1.75,
              fontFamily: 'Georgia, "Times New Roman", serif',
              color: 'var(--text-primary)',
              background: 'var(--bg-card)',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}

      {/* Footer */}
      {!hasStarted && (
        <div style={{ padding: '16px 20px', borderTop: '1px solid var(--border-subtle)', background: 'var(--bg-panel)' }}>
          <button
            onClick={onStartReview}
            disabled={!canStart}
            style={{
              width: '100%', padding: '10px 24px', fontSize: 14, fontWeight: 600,
              borderRadius: 6, border: 'none',
              cursor: canStart ? 'pointer' : 'not-allowed',
              background: canStart ? 'var(--text-primary)' : 'var(--border-default)',
              color: canStart ? '#FFFFFF' : 'var(--text-muted)',
              transition: 'background 0.15s',
            }}
          >
            {isRunning ? 'Reviewing…' : 'Begin Review'}
          </button>
        </div>
      )}
    </div>
  );
}
