import { GitBranch, ArrowDown } from 'lucide-react'

export default function WorkflowsPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <GitBranch className="w-6 h-6 text-emerald-400" />
          <span>Workflows &amp; Workspaces</span>
        </h1>
        <p className="text-sm text-slate-400">
          Chain community tools together by connecting outputs to inputs.
        </p>
      </div>

      <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-8 flex flex-col items-center text-center space-y-3">
        <div className="w-full max-w-md rounded-lg border border-slate-800 bg-slate-950 p-4 text-left">
          <p className="text-xs uppercase text-slate-500">Step 1 • Input</p>
          <p className="text-sm font-medium text-slate-200">Empty Input Slot</p>
        </div>
        <ArrowDown className="w-5 h-5 text-slate-600" />
        <div className="w-full max-w-md rounded-lg border border-slate-800 bg-slate-950 p-4 text-left">
          <p className="text-xs uppercase text-slate-500">Step 2 • Tool Sandbox</p>
          <p className="text-sm font-medium text-slate-200">Ready for Tool Integration</p>
        </div>
        <p className="text-xs text-slate-500 pt-2">
          The interactive pipeline runner will connect here once tools are added.
        </p>
      </div>
    </main>
  )
}