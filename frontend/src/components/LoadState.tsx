import { Button } from "./Button";
import { Panel } from "./Panel";

/** What a page shows while its data loads, or if it couldn't load. */
export function LoadState({
  error,
  what,
  onRetry,
}: {
  error?: unknown;
  what: string;
  onRetry?: () => void;
}) {
  return (
    <Panel>
      {error ? (
        <div role="alert" style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <p>Couldn't load {what}.</p>
          {onRetry && (
            <Button variant="secondary" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      ) : (
        <p className="muted">Loading {what}.</p>
      )}
    </Panel>
  );
}
