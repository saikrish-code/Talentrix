/** Text the reader should see as evidence, drawn like a highlighter on paper. */
export function Marked({ children }: { children: React.ReactNode }) {
  return <mark className="rounded-sm bg-marker box-decoration-clone px-1 py-0.5 text-marker-foreground">{children}</mark>;
}
