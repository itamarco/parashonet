import type { ButtonHTMLAttributes, Ref } from "react";
import { cx } from "./cx";

export type ButtonVariant = "white" | "accent" | "coral" | "lilac";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "md" | "lg";
  /** Round icon-only button; pass an aria-label. */
  icon?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

/** Sticker-style button: ink border, hard shadow, presses down 3px on tap. Min 44px tall. */
export function Button({
  variant = "white",
  size = "md",
  icon = false,
  type = "button",
  className,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "btn",
        "pop",
        variant !== "white" && `btn--${variant}`,
        size === "lg" && "btn--lg",
        icon && "btn--icon",
        className,
      )}
      {...rest}
    />
  );
}
