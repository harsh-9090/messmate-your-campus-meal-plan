import type { ReactNode } from "react";
export function PageHeader({
  title,
  description,
  actions,
  overview = false,
}: {
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  overview?: boolean;
}) {
  return (
    <header className={overview ? "ov-heading" : "module-header"}>
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className={overview ? "ov-actions" : "module-actions"}>{actions}</div>}
    </header>
  );
}
