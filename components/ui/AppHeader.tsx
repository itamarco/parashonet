import type { ReactNode } from "react";
import { Mascot } from "../Mascot";

type AppHeaderProps = {
  /** Controls on the left side of the header (age picker, new story). */
  actions?: ReactNode;
};

/** Id of the memorial footer, the target of the header link. */
export const MEMORIAL_ID = "memorial";

/** Header subtitle with a link down to the memorial footer. */
export function AppSubtitle() {
  return (
    <span className="app-header__subtitle">
      סיפורים קטנים לשבת{" "}
      <a href={`#${MEMORIAL_ID}`} className="app-header__memorial">
        לזכר ינון כהן
      </a>
    </span>
  );
}

/** Yellow rounded header with the wiggling mascot and the app title. */
export function AppHeader({ actions }: AppHeaderProps) {
  return (
    <header className="app-header">
      <Mascot size={40} wiggle />
      <div className="app-header__titles">
        <h1 className="app-header__title">מעשה בפרשה</h1>
        <AppSubtitle />
      </div>
      {actions}
    </header>
  );
}
