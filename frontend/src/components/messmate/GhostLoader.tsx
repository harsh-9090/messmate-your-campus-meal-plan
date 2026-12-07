import { cn } from "@/lib/utils";
import { PwaSplashLoader } from "./PwaSplashLoader";

interface GhostLoaderProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "fullscreen";
}

export function GhostLoader({ className, size = "fullscreen" }: GhostLoaderProps) {
  return <PwaSplashLoader className={cn(className)} size={size} />;
}
