import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/messmate/auth";

export function PushNotice() {
  const userId = useAuth((s) => s.user?.id);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setVisible(
      !!userId &&
        "Notification" in window &&
        Notification.permission === "default" &&
        !localStorage.getItem(`messmate:dismiss-push-banner:${userId}`),
    );
  }, [userId]);
  if (!visible) return null;
  async function enable() {
    setBusy(true);
    try {
      const { checkAndRegisterPush } = await import("@/lib/messmate/pushHelper");
      await checkAndRegisterPush();
      if (Notification.permission === "granted") {
        setVisible(false);
        toast.success("Push notifications enabled successfully!");
      } else if (Notification.permission === "denied") {
        setVisible(false);
        toast.error("Notification permission denied. Please enable it in your browser settings.");
      }
    } catch {
      toast.error("Unable to enable push notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <aside className="ov-push">
      <Bell size={20} />
      <div>
        <strong>Web push notifications</strong>
        <p>Get alerts for new feedback and guest pass requests.</p>
      </div>
      <div className="ov-actions">
        <button
          type="button"
          className="ov-link"
          onClick={() => {
            localStorage.setItem(`messmate:dismiss-push-banner:${userId}`, "true");
            setVisible(false);
          }}
        >
          Later
        </button>
        <button type="button" className="ov-outline" disabled={busy} onClick={enable}>
          Enable notifications
        </button>
      </div>
    </aside>
  );
}
