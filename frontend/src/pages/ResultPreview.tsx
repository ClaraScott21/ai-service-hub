export function ResultPreview() {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Result Preview</h2>
      <p className="text-slate-400 text-sm">
        Starter shell for Member 2. Preview only a verified deliverable. A file path in an
        agent message does not prove the file exists.
      </p>
      <div className="rounded border border-dashed border-slate-700 p-6 text-slate-500">
        No verified deliverable yet. Client approve must call the escrow approveWork
        transaction, then POST /api/tasks/:id/approve with the real tx hash.
      </div>
    </section>
  );
}
