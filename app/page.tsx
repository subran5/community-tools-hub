'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent, WheelEvent } from 'react'
import {
  Search,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Braces,
  AudioWaveform,
  FileCode2,
  Type,
  Hash,
  Video,
  Play,
} from 'lucide-react'

type PortType = 'image' | 'text' | 'json' | 'audio' | 'video' | 'number' | 'code' | 'tuple'

type ToolItem = {
  id: string
  name: string
  description: string
  details: string
  author: string
  runs: string
  inputs: PortType[]
  outputs: PortType[]
  recent?: boolean
}

type RectBox = {
  top: number
  left: number
  width: number
  height: number
}

const PORT_META: Record<PortType, { label: string; solid: string; ink: string }> = {
  image: { label: 'image', solid: '#facc15', ink: '#181304' },
  tuple: { label: 'tuple', solid: '#991b1b', ink: '#ffffff' },
  text: { label: 'text', solid: '#38bdf8', ink: '#071924' },
  json: { label: 'json', solid: '#a855f7', ink: '#ffffff' },
  audio: { label: 'audio', solid: '#f43f5e', ink: '#ffffff' },
  video: { label: 'video', solid: '#10b981', ink: '#051b14' },
  number: { label: 'number', solid: '#fb923c', ink: '#1d0d03' },
  code: { label: 'code', solid: '#6366f1', ink: '#ffffff' },
}

const TOOLS: ToolItem[] = [
  {
    id: 'crop-image',
    name: 'Crop image',
    description: 'Crop an image to a designated size, using a tuple',
    details:
      'Runs client-side with precision bounds and tuple dimensions (width, height) so you can trim media cleanly and pass the image straight into downstream steps.',
    author: '@cropper',
    runs: '1234',
    inputs: ['image', 'tuple'],
    outputs: ['image'],
    recent: true,
  },
  {
    id: 'json-sculptor',
    name: 'JSON Sculptor',
    description: 'Shape and validate nested JSON from text',
    details:
      'Parses raw text or JSON strings, verifies structure, and outputs normalized JSON ready for workflows.',
    author: '@kdev',
    runs: '4200',
    inputs: ['text', 'json'],
    outputs: ['json'],
    recent: true,
  },
  {
    id: 'tone-synth',
    name: 'Tone Synth',
    description: 'Generate an audio wave from a number',
    details: 'Synthesizes clean audio waveforms driven by numeric frequency values.',
    author: '@synthlab',
    runs: '1920',
    inputs: ['number'],
    outputs: ['audio'],
    recent: true,
  },
  {
    id: 'frame-grabber',
    name: 'Frame Grabber',
    description: 'Pull a frame image from a video clip',
    details: 'Extracts still frames from video inputs for downstream image inspection or cropping.',
    author: '@reeltools',
    runs: '3110',
    inputs: ['video', 'number'],
    outputs: ['image'],
    recent: true,
  },
  {
    id: 'code-formatter',
    name: 'Code Formatter',
    description: 'Format code or text into clean output',
    details: 'Applies consistent formatting across code and text blocks.',
    author: '@syntax',
    runs: '5480',
    inputs: ['code', 'text'],
    outputs: ['code'],
    recent: true,
  },
  {
    id: 'table-forge',
    name: 'Table Forge',
    description: 'Convert structured JSON into text tables',
    details: 'Transforms JSON records into readable plain or Markdown text.',
    author: '@docsmith',
    runs: '2760',
    inputs: ['json'],
    outputs: ['text'],
  },
  {
    id: 'color-sampler',
    name: 'Color Sampler',
    description: 'Extract dominant swatches from an image',
    details: 'Samples representative colors from an image and outputs a JSON color list.',
    author: '@swatch',
    runs: '1690',
    inputs: ['image'],
    outputs: ['json'],
  },
  {
    id: 'text-counter',
    name: 'Token & Line Count',
    description: 'Count lines and words from text',
    details: 'Measures text length and returns numeric counts for downstream checks.',
    author: '@metrics',
    runs: '890',
    inputs: ['text'],
    outputs: ['number'],
  },
]

const CATEGORIES: ('all' | PortType)[] = [
  'all',
  'image',
  'tuple',
  'text',
  'json',
  'audio',
  'video',
  'number',
  'code',
]

const INITIAL_VISIBLE_COUNT = 5
const SHOW_MORE_STEP = 5

function PortSymbol({ type }: { type: PortType }) {
  switch (type) {
    case 'image':
      return <ImageIcon className="h-3.5 w-3.5" />
    case 'json':
      return <Braces className="h-3.5 w-3.5" />
    case 'audio':
      return <AudioWaveform className="h-3.5 w-3.5" />
    case 'video':
      return <Video className="h-3.5 w-3.5" />
    case 'number':
    case 'tuple':
      return <Hash className="h-3.5 w-3.5" />
    case 'code':
      return <FileCode2 className="h-3.5 w-3.5" />
    case 'text':
    default:
      return <Type className="h-3.5 w-3.5" />
  }
}

function handleHorizontalWheel(e: WheelEvent<HTMLDivElement>) {
  if (e.deltaY !== 0 && e.currentTarget.scrollWidth > e.currentTarget.clientWidth) {
    e.preventDefault()
    e.currentTarget.scrollLeft += e.deltaY
  }
}

function ToolModuleCard({
  tool,
  hidden,
  onSelect,
}: {
  tool: ToolItem
  hidden: boolean
  onSelect: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  return (
    <div
      className={`relative h-52 w-56 shrink-0 transition-opacity duration-150 ${
        hidden ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Centered left input nodes on box edge */}
      <div className="pointer-events-none z-10 absolute inset-y-0 -left-2.5 my-auto flex h-fit flex-col items-center justify-center gap-2">
        {tool.inputs.map((inp) => {
          const m = PORT_META[inp]
          return (
            <span
              key={inp}
              style={{ backgroundColor: m.solid, color: m.ink }}
              className="flex h-5 w-5 items-center justify-center rounded-full shadow-md"
              title={`Input: ${m.label}`}
            >
              <PortSymbol type={inp} />
            </span>
          )
        })}
      </div>

      {/* Centered right output nodes on box edge */}
      <div className="pointer-events-none z-10 absolute inset-y-0 -right-2.5 my-auto flex h-fit flex-col items-center justify-center gap-2">
        {tool.outputs.map((out) => {
          const m = PORT_META[out]
          return (
            <span
              key={out}
              style={{ backgroundColor: m.solid, color: m.ink }}
              className="flex h-5 w-5 items-center justify-center rounded-full shadow-md"
              title={`Output: ${m.label}`}
            >
              <PortSymbol type={out} />
            </span>
          )
        })}
      </div>

      <button
        type="button"
        onClick={onSelect}
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
        }}
        className="module-chamfer module-3d module-3d-interactive pixel-blur flex h-full w-full flex-col justify-between p-4 text-left cursor-pointer"
      >
        <div className="space-y-2">
          <h3 className="text-lg font-bold tracking-tight">{tool.name}</h3>
          <div style={{ borderColor: 'var(--border-strong)' }} className="border-t" />
          <p
            style={{ color: 'var(--text-secondary)' }}
            className="text-xs font-medium leading-snug"
          >
            {tool.description}
          </p>
        </div>

        <div className="space-y-2">
          <div style={{ borderColor: 'var(--border-strong)' }} className="border-t" />
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>{tool.author}</span>
            <span className="inline-flex items-center gap-1">
              <Play className="h-3 w-3 fill-current" />
              <span>{tool.runs}</span>
            </span>
          </div>
        </div>
      </button>
    </div>
  )
}

export default function HomePage() {
  const recentScrollRef = useRef<HTMLDivElement>(null)
  const categoryScrollRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState('')
  const [selectedPort, setSelectedPort] = useState<'all' | PortType>('all')
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT)

  const [activeTool, setActiveTool] = useState<ToolItem | null>(null)
  const [activeInstanceKey, setActiveInstanceKey] = useState<string | null>(null)
  const [originRect, setOriginRect] = useState<RectBox | null>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeExpandedTool()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function openExpandedTool(tool: ToolItem, instanceKey: string, e: MouseEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    setOriginRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    })
    setActiveTool(tool)
    setActiveInstanceKey(instanceKey)
    setExpanded(false)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setExpanded(true)
      })
    })
  }

    function closeExpandedTool() {
      setExpanded(false)
      setTimeout(() => {
        setActiveInstanceKey(null)
      }, 240)
      setTimeout(() => {
        setActiveTool(null)
        setOriginRect(null)
      }, 280)
    }

  const isFiltering = query.trim().length > 0 || selectedPort !== 'all'
  const recentTools = useMemo(() => TOOLS.filter((t) => t.recent), [])

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase()

    return TOOLS.filter((tool) => {
      const matchesPort =
        selectedPort === 'all' ||
        tool.inputs.includes(selectedPort) ||
        tool.outputs.includes(selectedPort)

      if (!matchesPort) return false
      if (!q) return true

      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.author.toLowerCase().includes(q) ||
        tool.inputs.some((p) => p.includes(q)) ||
        tool.outputs.some((p) => p.includes(q))
      )
    })
  }, [query, selectedPort])

  const shownTools = useMemo(
    () => filteredTools.slice(0, visibleCount),
    [filteredTools, visibleCount]
  )
  const hasMore = visibleCount < filteredTools.length

  function scrollRecentRight() {
    recentScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })
  }

  function getCardAnimationStyle(): React.CSSProperties {
    if (!originRect || typeof window === 'undefined') return {}

    const targetW = Math.min(896, window.innerWidth - 48)
    const targetH = Math.min(500, window.innerHeight - 88)
    const targetLeft = (window.innerWidth - targetW) / 2
    const targetTop = Math.max(72, (window.innerHeight - targetH) / 2)

    if (expanded) {
      return {
        top: `${targetTop}px`,
        left: `${targetLeft}px`,
        width: `${targetW}px`,
        height: `${targetH}px`,
        opacity: 1,
      }
    }

    return {
      top: `${originRect.top}px`,
      left: `${originRect.left}px`,
      width: `${originRect.width}px`,
      height: `${originRect.height}px`,
      opacity: 0,
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col pt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'radial-gradient(circle at 18% 12%, var(--purple-soft), transparent 48%), radial-gradient(circle at 82% 38%, var(--purple-soft), transparent 52%), radial-gradient(circle at 50% 92%, var(--accent-orange-soft), transparent 45%)',
        }}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-12 px-6 py-6 sm:px-12 sm:py-8 lg:px-20 xl:px-28">
        {/* 1. RECENTLY VIEWED Horizontal Strip */}
        <section className="space-y-2">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-widest uppercase sm:text-sm">
              <Clock style={{ color: 'var(--purple-muted)' }} className="h-4 w-4" />
              <span>RECENTLY VIEWED</span>
            </div>
            <button
              type="button"
              onClick={scrollRecentRight}
              aria-label="Scroll recently viewed right"
              style={{ color: 'var(--purple-muted)' }}
              className="rounded-md p-1 transition-transform hover:translate-x-0.5 cursor-pointer"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          <div
            ref={recentScrollRef}
            onWheel={handleHorizontalWheel}
            className="h-wheel-scroll flex gap-8 px-4 py-3"
          >
            {recentTools.map((tool) => {
              const instanceKey = `recent-${tool.id}`
              return (
                <ToolModuleCard
                  key={instanceKey}
                  tool={tool}
                  hidden={activeInstanceKey === instanceKey}
                  onSelect={(e) => openExpandedTool(tool, instanceKey, e)}
                />
              )
            })}
          </div>
        </section>

        {/* 2. SEARCH & Category Strip */}
        <section className="space-y-4">
          <div className="mx-auto w-full max-w-xl">
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              className="pixel-blur flex items-center gap-3 rounded-xl border-2 px-4 py-2.5"
            >
              <Search style={{ color: 'var(--purple-muted)' }} className="h-4 w-4 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setVisibleCount(INITIAL_VISIBLE_COUNT)
                }}
                placeholder="SEARCH"
                style={{ color: 'var(--text-primary)' }}
                className="w-full bg-transparent text-sm tracking-wider placeholder:text-[var(--text-secondary)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={{ color: 'var(--text-secondary)' }}
                  className="text-xs hover:opacity-80 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div
            ref={categoryScrollRef}
            onWheel={handleHorizontalWheel}
            className="h-wheel-scroll mx-auto flex max-w-4xl items-center gap-2.5 px-2 pb-1"
          >
            {CATEGORIES.map((cat) => {
              const isSelected = selectedPort === cat
              const meta = cat === 'all' ? null : PORT_META[cat]

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedPort(cat)
                    setVisibleCount(INITIAL_VISIBLE_COUNT)
                  }}
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--accent-orange-soft)'
                      : 'var(--bg-surface)',
                    borderColor: isSelected ? 'var(--accent-orange)' : 'var(--border-strong)',
                    color: isSelected ? 'var(--accent-orange)' : 'var(--text-primary)',
                  }}
                  className="pixel-blur flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                >
                  {cat !== 'all' && meta && (
                    <span
                      style={{ backgroundColor: meta.solid, color: meta.ink }}
                      className="flex h-4 w-4 items-center justify-center rounded-full"
                    >
                      <PortSymbol type={cat} />
                    </span>
                  )}
                  <span>{cat === 'all' ? 'all' : meta?.label}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* 3. SEARCH RESULTS / ALL TOOLS Section */}
        <section className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-xs font-semibold tracking-widest uppercase sm:text-sm">
              {isFiltering ? 'SEARCH RESULTS' : 'ALL TOOLS'}
            </h2>
            <span style={{ color: 'var(--text-secondary)' }} className="text-xs font-medium">
              {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}
            </span>
          </div>

          {shownTools.length === 0 ? (
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="rounded-xl border border-dashed p-12 text-center space-y-2"
            >
              <p className="text-sm">No tools match your search.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setSelectedPort('all')
                }}
                style={{ color: 'var(--accent-orange)' }}
                className="text-xs font-medium underline cursor-pointer"
              >
                Reset search
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-8 px-4">
              {shownTools.map((tool) => {
                const instanceKey = `grid-${tool.id}`
                return (
                  <ToolModuleCard
                    key={instanceKey}
                    tool={tool}
                    hidden={activeInstanceKey === instanceKey}
                    onSelect={(e) => openExpandedTool(tool, instanceKey, e)}
                  />
                )
              })}
            </div>
          )}

          {/* Show More / That's All */}
          <div className="flex justify-center pt-2">
            {hasMore ? (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + SHOW_MORE_STEP)}
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
                className="pixel-blur rounded-xl border px-6 py-2.5 text-sm font-medium transition-opacity hover:opacity-90 cursor-pointer"
              >
                show more
              </button>
            ) : (
              <span style={{ color: 'var(--text-secondary)' }} className="text-xs">
                that&apos;s all
              </span>
            )}
          </div>
        </section>
      </main>

      {/* Empty Footbar for Later */}
      <footer
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'var(--border-subtle)',
        }}
        className="pixel-blur mt-16 h-14 w-full border-t"
      />

      {/* Dynamically Expanding Tool Box */}
      {activeTool && originRect && (
        <div
          onClick={closeExpandedTool}
          className={`modal-backdrop fixed inset-0 z-50 transition-opacity duration-200 ${
            expanded ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={getCardAnimationStyle()}
            className="fixed transition-all duration-250 ease-out"
          >
            {/* Left edge solid input column with "inputs" header directly above */}
            <div className="pointer-events-none z-20 absolute inset-y-0 -left-3 my-auto flex h-fit flex-col items-start gap-3">
              <span
                style={{ color: 'var(--text-secondary)' }}
                className={`pl-6 text-xs font-semibold transition-opacity duration-200 ${
                  expanded ? 'opacity-100' : 'opacity-0'
                }`}
              >
                inputs
              </span>
              {activeTool.inputs.map((inp) => {
                const m = PORT_META[inp]
                return (
                  <div key={inp} className="flex items-center gap-2">
                    <span
                      style={{ backgroundColor: m.solid, color: m.ink }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-md"
                    >
                      <PortSymbol type={inp} />
                    </span>
                    <span
                      style={{ color: 'var(--text-primary)' }}
                      className={`text-xs font-medium transition-opacity duration-200 ${
                        expanded ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      {m.label}
                    </span>
                  </div>
                )
              })}
            </div>

            {/* Right edge solid output column with "outputs" header directly above */}
            <div className="pointer-events-none z-20 absolute inset-y-0 -right-3 my-auto flex h-fit flex-col items-end gap-3">
              <span
                style={{ color: 'var(--text-secondary)' }}
                className={`pr-6 text-xs font-semibold transition-opacity duration-200 ${
                  expanded ? 'opacity-100' : 'opacity-0'
                }`}
              >
                outputs
              </span>
              {activeTool.outputs.map((out) => {
                const m = PORT_META[out]
                return (
                  <div key={out} className="flex flex-row-reverse items-center gap-2">
                    <span
                      style={{ backgroundColor: m.solid, color: m.ink }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full shadow-md"
                    >
                      <PortSymbol type={out} />
                    </span>
                    <span
                      style={{ color: 'var(--text-primary)' }}
                      className={`text-xs font-medium transition-opacity duration-200 ${
                        expanded ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      {m.label}
                    </span>
                  </div>
                )
              })}
            </div>

            {/* Chamfered 3D Glass Body (click outside or press Esc to close) */}
            <div
              style={{
                backgroundColor: 'var(--bg-surface-expanded)',
                color: 'var(--text-primary)',
              }}
              className="module-chamfer-lg module-3d pixel-blur flex h-full w-full flex-col justify-between p-6 sm:p-8"
            >
              {/* Center Content */}
              <div className="my-2 flex flex-1 flex-col justify-between overflow-y-auto px-14 sm:px-20">
                <div
                  style={{ borderColor: 'var(--border-strong)' }}
                  className="flex min-h-full flex-col justify-between border-x px-5 py-3"
                >
                  <div className="max-w-lg space-y-2.5">
                    <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
                      {activeTool.name}
                    </h2>
                    <div style={{ borderColor: 'var(--border-strong)' }} className="border-t" />
                    <p style={{ color: 'var(--text-secondary)' }} className="text-sm font-medium">
                      {activeTool.description}
                    </p>
                    {expanded && (
                      <p className="text-xs leading-relaxed opacity-90">{activeTool.details}</p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Link
                      href={`/tools?tool=${activeTool.id}`}
                      style={{
                        backgroundColor: 'var(--purple-solid)',
                        color: '#ffffff',
                      }}
                      className="rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                    >
                      run alone
                    </Link>

                    <Link
                      href={`/workflows?add=${activeTool.id}`}
                      style={{
                        backgroundColor: 'var(--purple-solid)',
                        color: '#ffffff',
                      }}
                      className="rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                    >
                      add to workflow
                    </Link>
                  </div>
                </div>
              </div>

              {/* Bottom Footer Metadata */}
              <div className="flex items-center justify-between px-14 text-xs font-semibold sm:px-20">
                <span>by {activeTool.author}</span>
                <span className="inline-flex items-center gap-1">
                  <Play className="h-3 w-3 fill-current" />
                  <span>{activeTool.runs} runs</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}