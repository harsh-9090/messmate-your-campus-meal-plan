import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type LandingButtonProps = Omit<ComponentProps<typeof Button>, "variant"> & {
  variant?: "primary" | "secondary";
};

export function LandingButton({ variant = "primary", className, ...props }: LandingButtonProps) {
  return <Button {...props} className={cn("mk-button", `mk-button--${variant}`, className)} />;
}

export function SectionContainer({ className, ...props }: ComponentProps<"div">) {
  return <div {...props} className={cn("mk-container", className)} />;
}

export function SectionHeading({
  as: Heading = "h2",
  className,
  ...props
}: ComponentProps<"h2"> & { as?: "h2" | "h3" }) {
  return <Heading {...props} className={cn("mk-section-heading", className)} />;
}

export function LandingCard({ className, ...props }: ComponentProps<typeof Card>) {
  return <Card {...props} className={cn("mk-card", className)} />;
}

export function ImageFrame({ className, ...props }: ComponentProps<"figure">) {
  return <figure {...props} className={cn("mk-image-frame", className)} />;
}

export function Sticker({ children, className }: { children: string; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("mk-sticker", className)}>
      {children}
    </span>
  );
}

export function Doodle({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("mk-doodle", className)} />;
}
