export function LiveAgentRun() {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Live Agent Run</h2>
      <p className="text-slate-400 text-sm">
        Starter shell for Member 2. Show real subtask status from GET /api/tasks/:id.
        Do not fake agent progress, subcontracting, or deliverable files.
      </p>
      <div className="rounded border border-dashed border-slate-700 p-6 text-slate-500">
        No live run loaded. After funding, poll the backend task record and render actual
        AgentMessage / Subtask updates.
      </div>
    </section>
  );
}
