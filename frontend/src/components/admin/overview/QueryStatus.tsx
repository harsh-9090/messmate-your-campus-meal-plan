import { Skeleton } from "@/components/ui/skeleton";
import type { UseQueryResult } from "@tanstack/react-query";

type QueryState = Pick<UseQueryResult, "data" | "isError" | "isPaused" | "refetch" | "isFetching">;

export function QueryStatus({
  query,
  label,
  skeleton = false,
}: {
  query: QueryState;
  label: string;
  skeleton?: boolean;
}) {
  if (query.isError || query.isPaused) {
    return (
      <div className="ov-query-note" role="status">
        <span>
          {query.data === undefined
            ? `${label} unavailable.`
            : `Showing the last available ${label.toLowerCase()}.`}
        </span>
        {!query.isPaused && (
          <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>
            Retry
          </button>
        )}
      </div>
    );
  }
  if (query.data === undefined)
    return (
      <div className="ov-query-note" role="status">
        <span>Loading {label.toLowerCase()}…</span>
        {skeleton && (
          <div className="record-skeleton" aria-hidden="true">
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        )}
      </div>
    );
  return null;
}
