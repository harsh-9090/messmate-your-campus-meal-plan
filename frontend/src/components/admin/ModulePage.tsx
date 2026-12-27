import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { QueryStatus } from "./overview/QueryStatus";
import { PageHeader } from "./PageHeader";
import "./modules.css";

export function ModulePage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="admin-module">
      <PageHeader title={title} description={description} actions={actions} />
      {children}
    </div>
  );
}

type ReadState = Pick<UseQueryResult, "data" | "isError" | "isPaused" | "refetch" | "isFetching">;

export function ModuleRead({
  query,
  label,
  children,
}: {
  query: ReadState;
  label: string;
  children?: ReactNode;
}) {
  return (
    <>
      <QueryStatus label={label} query={query} skeleton={children !== undefined} />
      {query.data !== undefined && children}
    </>
  );
}
