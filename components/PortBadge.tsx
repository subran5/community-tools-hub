'use client'

import {
  Image as ImageIcon,
  Braces,
  AudioWaveform,
  FileCode2,
  Type,
  Hash,
  Video,
} from 'lucide-react'
import { PORT_META, type PortType } from '@/lib/types'

export function PortSymbol({ type, className = 'h-3.5 w-3.5' }: { type: PortType; className?: string }) {
  switch (type) {
    case 'image':
      return <ImageIcon className={className} />
    case 'json':
      return <Braces className={className} />
    case 'audio':
      return <AudioWaveform className={className} />
    case 'video':
      return <Video className={className} />
    case 'number':
    case 'tuple':
      return <Hash className={className} />
    case 'code':
      return <FileCode2 className={className} />
    case 'text':
    default:
      return <Type className={className} />
  }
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
    size === 'xs' ? 'h-4 w-4' : size === 'md' ? 'h-6 w-6' : 'h-5 w-5'
  const iconClass = size === 'xs' ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'

  return (
    <span
      style={{ backgroundColor: meta.solid, color: meta.ink }}
      className={`flex shrink-0 items-center justify-center rounded-full shadow-md ${sizeClass}`}
      title={title ?? meta.label}
    >
      <PortSymbol type={type} className={iconClass} />
    </span>
  )
}
