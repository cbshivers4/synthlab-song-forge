import { lazy, Suspense, type ComponentType } from "react";
import { ToolErrorBoundary } from "./ToolErrorBoundary";

/** Tool code loads on first open; the shared studio/audio owners stay mounted outside this boundary. */
export function lazyStudioTool<P extends object>(
  name: string,
  load: () => Promise<{ default: ComponentType<P> }>,
): ComponentType<P> {
  const Tool = lazy(load);
  return function LazyStudioTool(props: P) {
    return (
      <ToolErrorBoundary name={name}>
        <Suspense
          fallback={
            <div role="status" className="p-4 text-sm text-muted-foreground">
              Loading…
            </div>
          }
        >
          <Tool {...props} />
        </Suspense>
      </ToolErrorBoundary>
    );
  };
}
