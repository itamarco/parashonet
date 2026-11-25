import type { ButtonHTMLAttributes } from "react";
import { cx } from "./cx";

export type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Background colour; any CSS colour or token, e.g. "var(--yellow-soft)". */
  color?: string;
};

/** Quick-reply chip. 44px tall, presses down on tap. */
export function Chip({ color, type = "button", className, style, ...rest }: ChipProps) {
  return (
    <button
      type={type}
      className={cx("chip", "pop", className)}
      style={color ? { ...style, background: color } : style}
      {...rest}
    />
  );
}
