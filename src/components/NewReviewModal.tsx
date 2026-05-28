'use client';
import { useCallback, useRef, useState } from 'react';

interface Props {
  onClose: () => void;
  onStart: (file: File) => void;
}

type UploadState = 'idle' | 'uploading' | 'ready' | 'error';

export function NewReviewModal({ onClose, onStart }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>('idle');
  const [uploadError, setUploadError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptFile = useCallback((f: File) => {
    const ext = f.name.toLowerCase();
    if (!ext.endsWith('.pdf') && !ext.endsWith('.docx')) {
      setUploadError('Only PDF or DOCX files are accepted.');
      setUploadState('error');
      return;
    }
    setFile(f);
    setUploadState('ready');
    setUploadError('');
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) acceptFile(f);
  }, [acceptFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) acceptFile(f);
    e.target.value = '';
  }, [acceptFile]);

  const handleStart = useCallback(() => {
    if (!file) return;
    setUploadState('uploading');
    onStart(file);
  }, [file, onStart]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const canStart = uploadState === 'ready' && !!file;

  return (
    <div
      onClick={handleBackdropClick}
      style={{
        position: 'fixed', inset: 0, zIndex: 50,
        background: 'rgba(26, 25, 22, 0.55)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div
        className="animate-slide-up"
        style={{
          width: 480,
          background: 'var(--bg-panel)',
          borderRadius: 12,
          padding: 24,
          boxShadow: '0 12px 40px rgba(26,25,22,0.18)',
          border: '1px solid var(--border-subtle)',
          display: 'flex', flexDirection: 'column', gap: 20,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
            New Contract Review
          </h2>
          <button
            onClick={onClose}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-muted)', fontSize: 18, lineHeight: 1,
              padding: '2px 6px', borderRadius: 4,
            }}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Drop zone */}
        {uploadState !== 'ready' && uploadState !== 'uploading' && (
          <div
            onDrop={handleDrop}
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => fileInputRef.current?.click()}
            style={{
              height: 200,
              border: `2px dashed ${isDragging ? 'var(--interactive)' : uploadState === 'error' ? 'var(--risk-high)' : 'var(--border-default)'}`,
              borderRadius: 8,
              background: isDragging ? '#EEF3FA' : uploadState === 'error' ? 'var(--risk-high-bg)' : 'var(--bg-card)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              gap: 10, cursor: 'pointer',
              transition: 'border-color 0.15s, background 0.15s',
            }}
          >
            <span style={{ fontSize: 32 }}>📄</span>
            <div style={{ textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)' }}>
                Drop a PDF or DOCX here
              </p>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                or click to browse
              </p>
              {uploadState === 'error' && (
                <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--risk-high)', fontWeight: 500 }}>
                  {uploadError}
                </p>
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

        {/* Uploading state */}
        {uploadState === 'uploading' && (
          <div style={{
            height: 200,
            border: '2px dashed var(--border-default)',
            borderRadius: 8,
            background: 'var(--bg-card)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10,
          }}>
            <span style={{ fontSize: 32 }}>⏳</span>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 500, color: 'var(--text-secondary)' }}>
              Extracting text
              <span className="dot-1" style={{ display: 'inline-block', width: 4, height: 4, borderRadius: '50%', background: 'var(--text-secondary)', marginLeft: 3, verticalAlign: 'middle' }} />
              <span className="dot-2" style={{ display: 'inline-block', width: 4, height: 4, borderRadius: '50%', background: 'var(--text-secondary)', marginLeft: 3, verticalAlign: 'middle' }} />
              <span className="dot-3" style={{ display: 'inline-block', width: 4, height: 4, borderRadius: '50%', background: 'var(--text-secondary)', marginLeft: 3, verticalAlign: 'middle' }} />
            </p>
          </div>
        )}

        {/* Ready state — file chip */}
        {uploadState === 'ready' && file && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{
              padding: '12px 16px',
              background: 'var(--risk-low-bg)',
              border: '1px solid var(--risk-low-border)',
              borderRadius: 8,
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <span style={{ fontSize: 20 }}>{file.name.endsWith('.pdf') ? '📄' : '📝'}</span>
              <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--risk-low)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {file.name}
              </span>
              <button
                onClick={() => { setFile(null); setUploadState('idle'); }}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', fontSize: 14, padding: '2px 4px', borderRadius: 4,
                }}
              >
                ✕
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)', textAlign: 'center' }}>
              Ready to review. Click "Start Review" to begin.
            </p>
          </div>
        )}

        {/* Footer */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10,
          paddingTop: 4, borderTop: '1px solid var(--border-subtle)',
        }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px', fontSize: 13, fontWeight: 500,
              background: 'none', border: 'none', cursor: 'pointer',
              color: 'var(--text-secondary)', borderRadius: 6,
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleStart}
            disabled={!canStart}
            style={{
              padding: '8px 20px', fontSize: 13, fontWeight: 600,
              borderRadius: 6, border: 'none',
              cursor: canStart ? 'pointer' : 'not-allowed',
              background: canStart ? 'var(--text-primary)' : 'var(--border-default)',
              color: canStart ? '#FFFFFF' : 'var(--text-muted)',
              transition: 'background 0.15s, color 0.15s',
            }}
          >
            Start Review
          </button>
        </div>
      </div>
    </div>
  );
}
