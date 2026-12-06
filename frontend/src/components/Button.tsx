import type { ButtonHTMLAttributes, ComponentType, Ref } from "react";
import { Link, type LinkProps } from "react-router-dom";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "quiet" | "destructive";

interface CommonProps {
  variant?: ButtonVariant;
  size?: "default" | "small";
  icon?: ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
}

export function buttonClass(
  variant: ButtonVariant = "secondary",
  size: "default" | "small" = "default",
  extra = "",
) {
  return [styles.button, styles[variant], size === "small" ? styles.small : "", extra]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  variant,
  size,
  icon: Icon,
  className,
  children,
  type = "button",
  ref,
  ...rest
}: CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> }) {
  return (
    <button ref={ref} type={type} className={buttonClass(variant, size, className)} {...rest}>
      {Icon && <Icon size={16} aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  icon: Icon,
  className,
  children,
  ...rest
}: CommonProps & LinkProps) {
  return (
    <Link className={buttonClass(variant, size, className)} {...rest}>
      {Icon && <Icon size={16} aria-hidden />}
      {children}
    </Link>
  );
}
