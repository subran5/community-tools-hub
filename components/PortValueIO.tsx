'use client'

import { useState } from 'react'
import { Check, Copy, Download, Upload } from 'lucide-react'
import { PORT_META, type PortDef, type PortType } from '@/lib/types'
import { PortPill } from './PortBadge'

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('Could not open that file.'))
    reader.readAsDataURL(file)
  })
}

export function PortInputControl({
  port,
  value,
  onChange,
  compact = false,
  showTypeTag = false,
}: {
  port: PortDef
  value: unknown
  onChange: (next: unknown) => void
  compact?: boolean
  showTypeTag?: boolean
}) {
  const meta = PORT_META[port.type]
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

  const friendlyPlaceholder =
    port.type === 'tuple'
      ? 'Example: 400, 300 (width, height)'
      : port.type === 'number'
        ? 'Type a number...'
        : port.type === 'json'
          ? 'Paste your list or details here...'
          : port.type === 'code'
            ? 'Paste your code here...'
            : 'Type or paste your text here...'

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-[var(--ink)]">
          {port.label || port.name}
        </label>
        {showTypeTag && <PortPill type={port.type} size="xs" />}
      </div>

      {(port.type === 'image' || port.type === 'audio' || port.type === 'video') && (
        <div className="space-y-2.5">
          <label
            style={{
              backgroundColor: 'var(--surface-subtle)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink)',
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed text-center transition-colors hover:bg-[var(--accent-soft)] hover:border-[var(--accent-border)] ${
              compact ? 'px-3 py-4' : 'px-4 py-7'
            }`}
          >
            <span
              style={{ backgroundColor: meta.bg, color: meta.text }}
              className="flex h-10 w-10 items-center justify-center rounded-full"
            >
              <Upload className="h-5 w-5" />
            </span>
            <span className="text-sm font-semibold">
              {stringVal.startsWith('data:')
                ? `Choose a different ${meta.label.toLowerCase()}`
                : `Choose a ${meta.label.toLowerCase()} from your device`}
            </span>
            <span className="text-xs text-[var(--ink-muted)]">
              Stays private on your device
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
              className={`${compact ? 'max-h-28' : 'max-h-48'} rounded-xl border border-[var(--border)] bg-white object-contain`}
            />
          )}
          {stringVal.startsWith('data:audio/') && (
            <audio src={stringVal} controls className="w-full" />
          )}
          {stringVal.startsWith('data:video/') && (
            <video
              src={stringVal}
              controls
              className={`${compact ? 'max-h-32' : 'max-h-56'} w-full rounded-xl border border-[var(--border)]`}
            />
          )}
        </div>
      )}

      {port.type === 'number' && (
        <input
          type="number"
          step="any"
          value={stringVal}
          onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          placeholder={friendlyPlaceholder}
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--ink)',
          }}
          className="w-full rounded-xl border px-3.5 py-2.5 text-base focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
        />
      )}

      {port.type === 'tuple' && (
        <div className="space-y-1">
          <input
            type="text"
            value={stringVal}
            onChange={(e) => onChange(e.target.value)}
            placeholder={friendlyPlaceholder}
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--ink)',
            }}
            className="w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
          />
          <p className="text-xs text-[var(--ink-muted)]">
            Enter two numbers separated by a comma, like 400, 300.
          </p>
        </div>
      )}

      {(port.type === 'text' || port.type === 'json' || port.type === 'code') && (
        <textarea
          rows={compact ? 3 : 4}
          value={stringVal}
          onChange={(e) => onChange(e.target.value)}
          placeholder={friendlyPlaceholder}
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--ink)',
          }}
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed focus:border-[var(--accent)] focus:outline-none focus:ring-3 focus:ring-[var(--accent-soft)]"
        />
      )}
    </div>
  )
}

function tryFormatPaletteSwatches(value: unknown): Array<{ hex: string; percent: number }> | null {
  if (!Array.isArray(value) || value.length === 0) return null
  const valid = value.every(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof (item as Record<string, unknown>).hex === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(String((item as Record<string, unknown>).hex))
  )
  if (!valid) return null
  return value.map((item) => ({
    hex: String((item as Record<string, unknown>).hex),
    percent: Number((item as Record<string, unknown>).percent ?? 0),
  }))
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
  const swatches = port.type === 'json' ? tryFormatPaletteSwatches(value) : null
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
    window.setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--surface-subtle)',
        borderColor: 'var(--border)',
      }}
      className="space-y-3 rounded-2xl border p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--ink)]">
            {port.label || meta.label}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isDataUrl && (
            <a
              href={value}
              download={`${port.name}.${port.type === 'audio' ? 'wav' : port.type === 'video' ? 'mp4' : 'png'}`}
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--border-strong)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Save to device</span>
            </a>
          )}
          {!isDataUrl && displayText && (
            <button
              type="button"
              onClick={handleCopy}
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border)',
                color: 'var(--ink)',
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--border-strong)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          )}
        </div>
      </div>

      {value === undefined ? (
        <p className="py-2 text-sm text-[var(--ink-muted)]">
          Your result will appear here after you press Run.
        </p>
      ) : swatches ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {swatches.map((s) => (
            <div
              key={s.hex}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-white p-2"
            >
              <span
                className="h-9 w-9 shrink-0 rounded-lg border border-black/10"
                style={{ backgroundColor: s.hex }}
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold uppercase text-[var(--ink)]">
                  {s.hex}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">{s.percent}%</p>
              </div>
            </div>
          ))}
        </div>
      ) : port.type === 'image' && typeof value === 'string' && value.startsWith('data:image/') ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt={port.label || port.name}
          className={`${compact ? 'max-h-48' : 'max-h-96'} mx-auto rounded-xl border border-[var(--border)] bg-white object-contain`}
        />
      ) : port.type === 'audio' && typeof value === 'string' && value.startsWith('data:audio/') ? (
        <audio src={value} controls className="w-full" />
      ) : port.type === 'video' && typeof value === 'string' && value.startsWith('data:video/') ? (
        <video
          src={value}
          controls
          className={`${compact ? 'max-h-48' : 'max-h-80'} w-full rounded-xl`}
        />
      ) : port.type === 'number' ? (
        <div className="py-2 text-4xl font-bold tracking-tight text-[var(--ink)]">
          {displayText}
        </div>
      ) : (
        <pre
          className={`${
            compact ? 'max-h-44' : 'max-h-80'
          } overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[var(--border)] bg-white p-3.5 text-sm leading-relaxed text-[var(--ink)]`}
        >
          {displayText}
        </pre>
      )}
    </div>
  )
}
