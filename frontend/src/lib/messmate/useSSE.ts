import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "./auth";

const BASE_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://localhost:4000/api/v1";

export function useSSE(options: { notifyMembers?: boolean } = { notifyMembers: true }) {
  const queryClient = useQueryClient();
  const accessToken = useAuth((s) => s.accessToken);
  const role = useAuth((s) => s.user?.role);
  const eventSourceRef = useRef<EventSource | null>(null);
  const notifyMembers = options.notifyMembers ?? true;

  useEffect(() => {
    if (!accessToken || (role !== "admin" && role !== "staff")) return;

    const sse = new EventSource(`${BASE_URL}/stream?token=${encodeURIComponent(accessToken)}`);
    eventSourceRef.current = sse;

    sse.addEventListener("member_created", () => {
      queryClient.invalidateQueries({ queryKey: ["members"] });
      if (notifyMembers) {
        toast("A new member registration was received!", {
          description: "The member list has been updated automatically.",
        });
      }
    });

    sse.addEventListener("scan_recorded", () => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
      queryClient.invalidateQueries({ queryKey: ["scanner-logs"] });
      queryClient.invalidateQueries({ queryKey: ["usage", "summary"] });
    });

    sse.onerror = () => {
      // EventSource automatically attempts to reconnect on error.
    };

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [queryClient, accessToken, role, notifyMembers]);
}
