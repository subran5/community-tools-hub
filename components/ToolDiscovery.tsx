'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent, WheelEvent } from 'react'
import { Search, ChevronRight, Clock, Play, Plus, GitFork } from 'lucide-react'
import {
  PORT_META,
  PORT_TYPES,
  formatRuns,
  type PortType,
  type ToolRecord,
} from '@/lib/types'
import { PortDot, PortSymbol } from './PortBadge'

type RectBox = {
  top: number
  left: number
  width: number
  height: number
}

const CATEGORIES: ('all' | PortType)[] = ['all', ...PORT_TYPES]
const INITIAL_VISIBLE_COUNT = 8
const SHOW_MORE_STEP = 8
const RECENT_STORAGE_KEY = 'toolhub-recent-slugs'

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
  tool: ToolRecord
  hidden: boolean
  onSelect: (e: MouseEvent<HTMLButtonElement>) => void
}) {
  const inputTypes = useMemo(
    () => Array.from(new Set(tool.inputs.map((p) => p.type))),
    [tool.inputs]
  )
  const outputTypes = useMemo(
    () => Array.from(new Set(tool.outputs.map((p) => p.type))),
    [tool.outputs]
  )

  return (
    <div
      className={`relative h-52 w-56 shrink-0 transition-opacity duration-150 ${
        hidden ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Left input nodes */}
      <div className="pointer-events-none absolute inset-y-0 -left-2.5 z-10 my-auto flex h-fit flex-col items-center justify-center gap-2">
        {inputTypes.map((inp) => (
          <PortDot key={inp} type={inp} title={`Input: ${PORT_META[inp].label}`} />
        ))}
      </div>

      {/* Right output nodes */}
      <div className="pointer-events-none absolute inset-y-0 -right-2.5 z-10 my-auto flex h-fit flex-col items-center justify-center gap-2">
        {outputTypes.map((out) => (
          <PortDot key={out} type={out} title={`Output: ${PORT_META[out].label}`} />
        ))}
      </div>

      <button
        type="button"
        onClick={onSelect}
        style={{
          backgroundColor: 'var(--bg-surface)',
          color: 'var(--text-primary)',
        }}
        className="module-chamfer module-3d module-3d-interactive dither-glass flex h-full w-full cursor-pointer flex-col justify-between p-4 text-left"
      >
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-lg font-bold tracking-tight">{tool.name}</h3>
            {tool.forked_from_id && (
              <GitFork
                style={{ color: 'var(--purple-muted)' }}
                className="mt-1 h-3.5 w-3.5 shrink-0"
                aria-label="Remixed tool"
              />
            )}
          </div>
          <div style={{ borderColor: 'var(--border-strong)' }} className="border-t" />
          <p
            style={{ color: 'var(--text-secondary)' }}
            className="line-clamp-3 text-xs font-medium leading-snug"
          >
            {tool.description}
          </p>
        </div>

        <div className="space-y-2">
          <div style={{ borderColor: 'var(--border-strong)' }} className="border-t" />
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="truncate">{tool.author_handle}</span>
            <span className="inline-flex shrink-0 items-center gap-1">
              <Play className="h-3 w-3 fill-current" />
              <span>{formatRuns(tool.runs_count)}</span>
            </span>
          </div>
        </div>
      </button>
    </div>
  )
}

export default function ToolDiscovery({ tools }: { tools: ToolRecord[] }) {
  const recentScrollRef = useRef<HTMLDivElement>(null)
  const categoryScrollRef = useRef<HTMLDivElement>(null)

  const [query, setQuery] = useState('')
  const [selectedPort, setSelectedPort] = useState<'all' | PortType>('all')
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT)
  const [recentSlugs, setRecentSlugs] = useState<string[]>([])

  const [activeTool, setActiveTool] = useState<ToolRecord | null>(null)
  const [activeInstanceKey, setActiveInstanceKey] = useState<string | null>(null)
  const [originRect, setOriginRect] = useState<RectBox | null>(null)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      try {
        const saved = window.localStorage.getItem(RECENT_STORAGE_KEY)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (Array.isArray(parsed)) {
            setRecentSlugs(parsed.filter((s) => typeof s === 'string'))
          }
        }
      } catch {
        // Ignore storage access failures
      }
    })
    return () => window.cancelAnimationFrame(id)
  }, [])

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') closeExpandedTool()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function rememberTool(slug: string) {
    setRecentSlugs((prev) => {
      const next = [slug, ...prev.filter((s) => s !== slug)].slice(0, 8)
      try {
        window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore
      }
      return next
    })
  }

  function openExpandedTool(
    tool: ToolRecord,
    instanceKey: string,
    e: MouseEvent<HTMLButtonElement>
  ) {
    rememberTool(tool.slug)
    const r = e.currentTarget.getBoundingClientRect()
    setOriginRect({ top: r.top, left: r.left, width: r.width, height: r.height })
    setActiveTool(tool)
    setActiveInstanceKey(instanceKey)
    setExpanded(false)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => setExpanded(true))
    })
  }

  function closeExpandedTool() {
    setExpanded(false)
    window.setTimeout(() => setActiveInstanceKey(null), 240)
    window.setTimeout(() => {
      setActiveTool(null)
      setOriginRect(null)
    }, 280)
  }

  const isFiltering = query.trim().length > 0 || selectedPort !== 'all'

  const recentTools = useMemo(() => {
    const bySlug = new Map(tools.map((t) => [t.slug, t]))
    const fromHistory = recentSlugs
      .map((s) => bySlug.get(s))
      .filter((t): t is ToolRecord => Boolean(t))
    if (fromHistory.length >= 5) return fromHistory
    const seen = new Set(fromHistory.map((t) => t.slug))
    return [
      ...fromHistory,
      ...tools.filter((t) => !seen.has(t.slug)).slice(0, 5 - fromHistory.length),
    ]
  }, [tools, recentSlugs])

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tools.filter((tool) => {
      const matchesPort =
        selectedPort === 'all' ||
        tool.inputs.some((p) => p.type === selectedPort) ||
        tool.outputs.some((p) => p.type === selectedPort)
      if (!matchesPort) return false
      if (!q) return true
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.author_handle.toLowerCase().includes(q) ||
        tool.inputs.some((p) => p.type.includes(q) || p.name.toLowerCase().includes(q)) ||
        tool.outputs.some((p) => p.type.includes(q) || p.name.toLowerCase().includes(q))
      )
    })
  }, [tools, query, selectedPort])

  const shownTools = useMemo(
    () => filteredTools.slice(0, visibleCount),
    [filteredTools, visibleCount]
  )
  const hasMore = visibleCount < filteredTools.length

  function getCardAnimationStyle(): React.CSSProperties {
    if (!originRect || typeof window === 'undefined') return {}
    const targetW = Math.min(896, window.innerWidth - 48)
    const targetH = Math.min(520, window.innerHeight - 96)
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
      <div aria-hidden="true" className="ambient-bg pointer-events-none fixed inset-0 -z-10" />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-12 px-6 py-6 sm:px-12 sm:py-8 lg:px-20 xl:px-24">
        {/* 1. RECENTLY VIEWED Strip */}
        {recentTools.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between px-2">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-widest uppercase sm:text-sm">
                <Clock style={{ color: 'var(--purple-muted)' }} className="h-4 w-4" />
                <span>{recentSlugs.length > 0 ? 'RECENTLY VIEWED' : 'POPULAR TOOLS'}</span>
              </div>
              <button
                type="button"
                onClick={() => recentScrollRef.current?.scrollBy({ left: 320, behavior: 'smooth' })}
                aria-label="Scroll tools right"
                style={{ color: 'var(--purple-muted)' }}
                className="cursor-pointer rounded-md p-1 transition-transform hover:translate-x-0.5"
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
                const instanceKey = `recent-${tool.slug}`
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
        )}

        {/* 2. SEARCH & Category Strip */}
        <section className="space-y-4">
          <div className="mx-auto w-full max-w-xl">
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-strong)',
              }}
              className="dither-glass flex items-center gap-3 rounded-xl border-2 px-4 py-2.5"
            >
              <Search style={{ color: 'var(--purple-muted)' }} className="h-4 w-4 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setVisibleCount(INITIAL_VISIBLE_COUNT)
                }}
                placeholder="SEARCH TOOLS & PORT TYPES"
                style={{ color: 'var(--text-primary)' }}
                className="w-full bg-transparent text-sm tracking-wider placeholder:text-[var(--text-secondary)] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={{ color: 'var(--text-secondary)' }}
                  className="cursor-pointer text-xs hover:opacity-80"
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
                  className="dither-glass flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors"
                >
                  {cat !== 'all' && meta && (
                    <span
                      style={{ backgroundColor: meta.solid, color: meta.ink }}
                      className="flex h-4 w-4 items-center justify-center rounded-full"
                    >
                      <PortSymbol type={cat} className="h-2.5 w-2.5" />
                    </span>
                  )}
                  <span>{cat === 'all' ? 'all' : meta?.label}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* 3. ALL TOOLS Grid */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2">
            <div className="flex items-center gap-3">
              <h2 className="text-xs font-semibold tracking-widest uppercase sm:text-sm">
                {isFiltering ? 'SEARCH RESULTS' : 'ALL TOOLS'}
              </h2>
              <span style={{ color: 'var(--text-secondary)' }} className="text-xs font-medium">
                {filteredTools.length} {filteredTools.length === 1 ? 'tool' : 'tools'}
              </span>
            </div>

            <Link
              href="/tools/new"
              style={{
                backgroundColor: 'var(--purple-solid)',
                color: '#ffffff',
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-opacity hover:opacity-90"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create tool</span>
            </Link>
          </div>

          {shownTools.length === 0 ? (
            <div
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
              className="space-y-2 rounded-xl border border-dashed p-12 text-center"
            >
              <p className="text-sm">No tools match your search.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  setSelectedPort('all')
                }}
                style={{ color: 'var(--accent-orange)' }}
                className="cursor-pointer text-xs font-medium underline"
              >
                Reset search
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-8 px-4">
              {shownTools.map((tool) => {
                const instanceKey = `grid-${tool.slug}`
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
                className="dither-glass cursor-pointer rounded-xl border px-6 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
              >
                show more
              </button>
            ) : (
              filteredTools.length > 0 && (
                <span style={{ color: 'var(--text-secondary)' }} className="text-xs">
                  that&apos;s all
                </span>
              )
            )}
          </div>
        </section>
      </main>

      <footer
        style={{
          backgroundColor: 'var(--bg-nav)',
          borderColor: 'var(--border-subtle)',
        }}
        className="dither-glass mt-16 flex h-14 w-full items-center justify-center border-t text-xs"
      >
        <span style={{ color: 'var(--text-secondary)' }}>
          ToolHub — community-built browser tools &amp; visual workflows
        </span>
      </footer>

      {/* Expanding Tool Detail Modal */}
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
            {/* Left input ports */}
            <div className="pointer-events-none absolute inset-y-0 -left-3 z-20 my-auto flex h-fit flex-col items-start gap-3">
              <span
                style={{ color: 'var(--text-secondary)' }}
                className={`pl-6 text-xs font-semibold transition-opacity duration-200 ${
                  expanded ? 'opacity-100' : 'opacity-0'
                }`}
              >
                inputs
              </span>
              {activeTool.inputs.map((inp) => (
                <div key={inp.name} className="flex items-center gap-2">
                  <PortDot type={inp.type} size="md" />
                  <span
                    style={{ color: 'var(--text-primary)' }}
                    className={`text-xs font-medium transition-opacity duration-200 ${
                      expanded ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    {inp.label || inp.name}
                  </span>
                </div>
              ))}
            </div>

            {/* Right output ports */}
            <div className="pointer-events-none absolute inset-y-0 -right-3 z-20 my-auto flex h-fit flex-col items-end gap-3">
              <span
                style={{ color: 'var(--text-secondary)' }}
                className={`pr-6 text-xs font-semibold transition-opacity duration-200 ${
                  expanded ? 'opacity-100' : 'opacity-0'
                }`}
              >
                outputs
              </span>
              {activeTool.outputs.map((out) => (
                <div key={out.name} className="flex flex-row-reverse items-center gap-2">
                  <PortDot type={out.type} size="md" />
                  <span
                    style={{ color: 'var(--text-primary)' }}
                    className={`text-xs font-medium transition-opacity duration-200 ${
                      expanded ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    {out.label || out.name}
                  </span>
                </div>
              ))}
            </div>

            <div
              style={{
                backgroundColor: 'var(--bg-surface-expanded)',
                color: 'var(--text-primary)',
              }}
              className="module-chamfer-lg module-3d dither-glass flex h-full w-full flex-col justify-between p-6 sm:p-8"
            >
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
                    {expanded && activeTool.details && (
                      <p className="text-xs leading-relaxed opacity-90">{activeTool.details}</p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <Link
                      href={`/tools/${activeTool.slug}`}
                      style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
                      className="rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                    >
                      run alone
                    </Link>

                    <Link
                      href={`/workflows?add=${activeTool.slug}`}
                      style={{ backgroundColor: 'var(--purple-solid)', color: '#ffffff' }}
                      className="rounded-lg px-5 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                    >
                      add to workflow
                    </Link>

                    <Link
                      href={`/tools/new?fork=${activeTool.slug}`}
                      style={{
                        backgroundColor: 'var(--bg-input)',
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
                    >
                      <GitFork className="h-3.5 w-3.5" />
                      <span>fork &amp; remix</span>
                    </Link>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between px-14 text-xs font-semibold sm:px-20">
                <span>by {activeTool.author_handle}</span>
                <span className="inline-flex items-center gap-1">
                  <Play className="h-3 w-3 fill-current" />
                  <span>{formatRuns(activeTool.runs_count)} runs</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
