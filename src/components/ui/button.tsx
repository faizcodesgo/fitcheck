import type { ButtonHTMLAttributes } from "react";
import { cx } from "@/client/cx";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "pen";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  /** Shows a spinner and blocks repeat clicks while a request is in flight. */
  pending?: boolean;
}

export function Button({ variant = "primary", size = "md", block, pending, className, children, disabled, type = "button", ...rest }: Props) {
  return (
    <button
      type={type}
      className={cx("btn", variant === "ghost" && "btn-ghost", variant === "pen" && "btn-pen", size === "sm" && "btn-sm", size === "lg" && "btn-lg", block && "btn-block", pending && "is-pending", className)}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      <span className="btn-label">{children}</span>
    </button>
  );
}
