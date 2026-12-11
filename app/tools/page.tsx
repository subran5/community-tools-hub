import Link from 'next/link'
import { Wrench, Plus } from 'lucide-react'

const PLACEHOLDER_TOOLS = [
  { id: 'image-cropper', name: 'Image Cropper', input: 'image', output: 'image', author: 'system' },
  { id: 'json-formatter', name: 'JSON Formatter', input: 'text', output: 'json', author: 'system' },
  { id: 'tone-synth', name: 'WebAudio Tone Synth', input: 'number', output: 'audio', author: 'system' },
]

export default function ToolsPage() {
  return (
    <main className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wrench className="w-6 h-6 text-emerald-400" />
            <span>Community Tools</span>
          </h1>
          <p className="text-sm text-slate-400">
            Browse standalone browser tools ready to run or chain into workflows.
          </p>
        </div>
        <button
          type="button"
          disabled
          title="Tool publishing coming soon"
          className="px-3 py-2 rounded-md bg-slate-800 text-slate-400 text-sm flex items-center gap-1.5 cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          <span>New Tool (Soon)</span>
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {PLACEHOLDER_TOOLS.map((tool) => (
          <div
            key={tool.id}
            className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-white">{tool.name}</h2>
                <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                  Placeholder
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Pipe: <code className="text-emerald-400">{tool.input}</code> &rarr;{' '}
                <code className="text-emerald-400">{tool.output}</code>
              </p>
            </div>
            <Link
              href="/workflows"
              className="text-xs text-emerald-400 hover:underline font-medium"
            >
              Test in workflow builder &rarr;
            </Link>
          </div>
        ))}
      </div>
    </main>
  )
}