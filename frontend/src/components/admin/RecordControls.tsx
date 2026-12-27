import { Fragment, type ComponentProps, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Inbox, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { badgeVariants } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function RecordSearch({
  label,
  className,
  ...props
}: ComponentProps<typeof Input> & { label: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input {...props} type="search" aria-label={label} className="pl-9" />
    </div>
  );
}

export function EmptyRecords({ children }: { children: ReactNode }) {
  return (
    <div className="record-empty">
      <Inbox aria-hidden="true" size={20} />
      <span>{children}</span>
    </div>
  );
}

export function StatusBadge({
  tone,
  children,
}: {
  tone: "success" | "warning" | "error" | "info" | "neutral";
  children: ReactNode;
}) {
  return (
    <span className={cn(badgeVariants({ variant: "outline" }), "record-status")} data-tone={tone}>
      {children}
    </span>
  );
}

export function SortDirection({ order }: { order: "asc" | "desc" }) {
  const Icon = order === "asc" ? ArrowUp : ArrowDown;
  return (
    <>
      <Icon aria-hidden="true" size={14} className="inline align-text-bottom" />
      <span className="sr-only">{order === "asc" ? "ascending" : "descending"}</span>
    </>
  );
}

export function RecordPagination({
  page,
  total,
  pageSize,
  onPageChange,
  noun,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  noun: string;
}) {
  const last = Math.ceil(total / pageSize);
  if (last <= 1) return null;
  const pages = [...new Set([1, page - 1, page, page + 1, last])]
    .filter((n) => n >= 1 && n <= last)
    .sort((a, b) => a - b);
  return (
    <nav aria-label={`${noun} pagination`} className="record-pagination">
      <p>
        Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} {noun}
      </p>
      <div>
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        {pages.map((n, i) => (
          <Fragment key={n}>
            {i > 0 && n - pages[i - 1] > 1 && <span aria-hidden="true">…</span>}
            <Button
              variant={n === page ? "default" : "outline"}
              size="sm"
              aria-label={`Page ${n}`}
              aria-current={n === page ? "page" : undefined}
              onClick={() => onPageChange(n)}
            >
              {n}
            </Button>
          </Fragment>
        ))}
        <Button
          variant="outline"
          size="sm"
          disabled={page >= last}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

export function TextField({
  id,
  label,
  required,
  error,
  ...props
}: ComponentProps<typeof Input> & { id: string; label: string; error?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>
        {label}
        {required && (
          <span aria-hidden="true" className="text-destructive">
            {" "}
            *
          </span>
        )}
      </Label>
      <Input
        {...props}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [props["aria-describedby"], error && id + "-error"].filter(Boolean).join(" ") || undefined
        }
      />
      {error && (
        <p id={id + "-error"} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
