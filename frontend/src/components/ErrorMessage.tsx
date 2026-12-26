export function ErrorMessage({ children }: { children: string }) {
  return (
    <p
      className="rounded border border-amber-700 bg-amber-950 p-3 text-sm text-amber-200 break-words"
      role="alert"
    >
      {children}
    </p>
  );
}
