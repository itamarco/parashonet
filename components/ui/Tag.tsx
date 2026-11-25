import type { HTMLAttributes } from "react";
import { cx } from "./cx";

export type TagProps = HTMLAttributes<HTMLSpanElement> & {
  color?: string;
};

/** Small bordered label, e.g. topic, age or version on the story card. */
export function Tag({ color, className, style, ...rest }: TagProps) {
  return (
    <span
      className={cx("tag", className)}
      style={color ? { ...style, background: color } : style}
      {...rest}
    />
  );
}
