import type { HTMLAttributes, Ref } from "react";
import { cx } from "./cx";

export type CardProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "article" | "section";
  ref?: Ref<HTMLElement>;
};

/** White sticker card with a thick ink border and hard shadow. */
export function Card({ as: Tag = "div", className, ref, ...rest }: CardProps) {
  // Every option is an HTMLElement; React's per-tag ref types are narrower than needed here.
  return <Tag className={cx("card", className)} ref={ref as Ref<HTMLDivElement>} {...rest} />;
}
