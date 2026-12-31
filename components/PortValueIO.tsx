'use client'

import { useState } from 'react'
import { Check, Copy, Download, Upload } from 'lucide-react'
import { PORT_META, type PortDef, type PortType } from '@/lib/types'
import { PortDot } from './PortBadge'

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Failed to read file.'))
    reader.readAsDataURL(file)
  })
}

export function PortInputControl({
  port,
  value,
  onChange,
  compact = false,
}: {
  port: PortDef
  value: unknown
  onChange: (next: unknown) => void
  compact?: boolean
}) {
  const stringVal =
    value === undefined || value === null
      ? port.defaultValue !== undefined && port.defaultValue !== null
        ? String(port.defaultValue)
        : ''
      : typeof value === 'object'
        ? JSON.stringify(value, null, 2)
        : String(value)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const url = await readFileAsDataUrl(file)
    onChange(url)
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PortDot type={port.type} size="xs" />
          <label className="text-xs font-semibold tracking-wide">
            {port.label || port.name}
          </label>
          <span
            style={{ color: 'var(--text-secondary)' }}
            className="text-[11px] font-mono"
          >
            {port.name}: {port.type}
          </span>
        </div>
        {port.required && (
          <span style={{ color: 'var(--accent-orange)' }} className="text-[10px] font-semibold uppercase">
            req
          </span>
        )}
      </div>

      {(port.type === 'image' || port.type === 'audio' || port.type === 'video') && (
        <div className="space-y-2">
          <label
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
            }}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-xs font-medium transition-opacity hover:opacity-90"
          >
            <Upload className="h-3.5 w-3.5" style={{ color: 'var(--purple-muted)' }} />
            <span>
              {stringVal.startsWith('data:')
                ? `Replace ${port.type} file`
                : `Upload ${port.type} file`}
            </span>
            <input
              type="file"
              accept={`${port.type}/*`}
              onChange={handleFile}
              className="sr-only"
            />
          </label>
          {stringVal.startsWith('data:image/') && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={stringVal}
              alt={port.label || port.name}
              className={`${compact ? 'max-h-24' : 'max-h-40'} rounded-lg border object-contain`}
              style={{ borderColor: 'var(--border-subtle)' }}
            />
          )}
          {stringVal.startsWith('data:audio/') && (
            <audio src={stringVal} controls className="w-full" />
          )}
          {stringVal.startsWith('data:video/') && (
            <video src={stringVal} controls className={`${compact ? 'max-h-28' : 'max-h-48'} w-full rounded-lg`} />
          )}
        </div>
      )}

      {port.type === 'number' && (
        <input
          type="number"
          step="any"
          value={stringVal}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          placeholder="0"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          className="w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
        />
      )}

      {port.type === 'tuple' && (
        <input
          type="text"
          value={stringVal}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. 400, 300"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          className="w-full rounded-lg border px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)]"
        />
      )}

      {(port.type === 'text' || port.type === 'json' || port.type === 'code') && (
        <textarea
          rows={compact ? 2 : 4}
          value={stringVal}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            port.type === 'json'
              ? '{"key": "value"}'
              : port.type === 'code'
                ? 'function example() {}'
                : 'Enter text...'
          }
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
          className={`w-full rounded-lg border px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--purple-muted)] ${
            port.type === 'text' ? '' : 'font-mono'
          }`}
        />
      )}
    </div>
  )
}

export function PortOutputPreview({
  port,
  value,
  compact = false,
}: {
  port: { name: string; type: PortType; label?: string }
  value: unknown
  compact?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const meta = PORT_META[port.type]

  const isDataUrl = typeof value === 'string' && value.startsWith('data:')
  const displayText =
    value === undefined || value === null
      ? ''
      : typeof value === 'object'
        ? JSON.stringify(value, null, 2)
        : String(value)

  async function handleCopy() {
    if (!displayText) return
    await navigator.clipboard.writeText(displayText)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--bg-input)',
        borderColor: 'var(--border-subtle)',
      }}
      className="space-y-2 rounded-xl border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PortDot type={port.type} size="xs" />
          <span className="text-xs font-semibold">{port.label || port.name}</span>
          <span
            style={{ backgroundColor: meta.solid, color: meta.ink }}
            className="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase"
          >
            {meta.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {isDataUrl && (
            <a
              href={value}
              download={`${port.name}.${port.type === 'audio' ? 'wav' : port.type === 'video' ? 'mp4' : 'png'}`}
              style={{ color: 'var(--purple-muted)' }}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium hover:opacity-80"
            >
              <Download className="h-3 w-3" />
              <span>Save</span>
            </a>
          )}
          {!isDataUrl && displayText && (
            <button
              type="button"
              onClick={handleCopy}
              style={{ color: 'var(--purple-muted)' }}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 text-[11px] font-medium hover:opacity-80"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>
      </div>

      {value === undefined ? (
        <p style={{ color: 'var(--text-secondary)' }} className="text-xs italic">
          No output yet. Run to compute.
        </p>
      ) : port.type === 'image' && typeof value === 'string' && value.startsWith('data:image/') ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt={port.label || port.name}
          className={`${compact ? 'max-h-36' : 'max-h-80'} mx-auto rounded-lg object-contain`}
        />
      ) : port.type === 'audio' && typeof value === 'string' && value.startsWith('data:audio/') ? (
        <audio src={value} controls className="w-full" />
      ) : port.type === 'video' && typeof value === 'string' && value.startsWith('data:video/') ? (
        <video src={value} controls className={`${compact ? 'max-h-36' : 'max-h-72'} w-full rounded-lg`} />
      ) : port.type === 'number' ? (
        <div className="py-1 text-2xl font-bold tracking-tight font-mono">{displayText}</div>
      ) : (
        <pre
          className={`${
            compact ? 'max-h-32' : 'max-h-72'
          } overflow-auto whitespace-pre-wrap break-words rounded-lg p-2 text-xs font-mono leading-relaxed`}
          style={{ backgroundColor: 'rgba(0,0,0,0.16)' }}
        >
          {displayText}
        </pre>
      )}
    </div>
  )
}
