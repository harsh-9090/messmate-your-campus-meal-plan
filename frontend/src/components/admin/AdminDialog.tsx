import { useRef, type ComponentProps } from "react";
import { DialogContent } from "@/components/ui/dialog";
import { SheetContent } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type FocusEvents = Pick<
  ComponentProps<typeof DialogContent>,
  "onOpenAutoFocus" | "onCloseAutoFocus"
>;

// Some operational dialogs open from row actions without a Radix DialogTrigger.
function useReturnFocus({ onOpenAutoFocus, onCloseAutoFocus }: FocusEvents): FocusEvents {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus(event) {
      const active = document.activeElement;
      const menu = active?.closest('[role="menu"]');
      opener.current = menu?.id
        ? document.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(menu.id)}"]`)
        : active instanceof HTMLElement && active !== document.body
          ? active
          : null;
      onOpenAutoFocus?.(event);
    },
    onCloseAutoFocus(event) {
      onCloseAutoFocus?.(event);
      if (event.defaultPrevented) return;
      const target = opener.current?.getClientRects().length
        ? opener.current
        : document.getElementById("admin-content");
      if (target) {
        event.preventDefault();
        target.focus({ preventScroll: true });
      }
    },
  };
}

export function AdminDialogContent(props: ComponentProps<typeof DialogContent>) {
  const focusEvents = useReturnFocus(props);
  return <DialogContent {...props} {...focusEvents} />;
}

export function DetailDrawer({ className, ...props }: ComponentProps<typeof SheetContent>) {
  const focusEvents = useReturnFocus(props);
  return (
    <SheetContent
      side="right"
      aria-describedby={undefined}
      {...props}
      {...focusEvents}
      className={cn("admin-detail-drawer", className)}
    />
  );
}
