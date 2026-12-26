import { Notice } from "./ui";

export function ErrorMessage({ children }: { children: string }) {
  return (
    <Notice tone="danger" role="alert">
      {children}
    </Notice>
  );
}
