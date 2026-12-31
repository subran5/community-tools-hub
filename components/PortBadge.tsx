'use client'

import {
  Image as ImageIcon,
  Table2,
  AudioWaveform,
  FileCode2,
  Type,
  Hash,
  Video,
  Ruler,
} from 'lucide-react'
import { PORT_META, type PortType } from '@/lib/types'

export function PortSymbol({
  type,
  className = 'h-3.5 w-3.5',
}: {
  type: PortType
  className?: string
}) {
  switch (type) {
    case 'image':
      return <ImageIcon className={className} />
    case 'json':
      return <Table2 className={className} />
    case 'audio':
      return <AudioWaveform className={className} />
    case 'video':
      return <Video className={className} />
    case 'number':
      return <Hash className={className} />
    case 'tuple':
      return <Ruler className={className} />
    case 'code':
      return <FileCode2 className={className} />
    case 'text':
    default:
      return <Type className={className} />
  }
}

export function PortPill({
  type,
  label,
  size = 'sm',
}: {
  type: PortType
  label?: string
  size?: 'xs' | 'sm'
}) {
  const meta = PORT_META[type]
  const padding = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
  return (
    <span
      style={{ backgroundColor: meta.bg, color: meta.text }}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium ${padding}`}
    >
      <PortSymbol type={type} className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span>{label ?? meta.label}</span>
    </span>
  )
}

export function PortDot({
  type,
  title,
  size = 'sm',
}: {
  type: PortType
  title?: string
  size?: 'xs' | 'sm' | 'md'
}) {
  const meta = PORT_META[type]
  const sizeClass =
    size === 'xs' ? 'h-5 w-5' : size === 'md' ? 'h-8 w-8' : 'h-6 w-6'
  const iconClass =
    size === 'xs' ? 'h-3 w-3' : size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5'

  return (
    <span
      style={{ backgroundColor: meta.bg, color: meta.text }}
      className={`flex shrink-0 items-center justify-center rounded-full ${sizeClass}`}
      title={title ?? meta.label}
    >
      <PortSymbol type={type} className={iconClass} />
    </span>
  )
}
