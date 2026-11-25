import type { ReactNode } from "react";
import { Mascot } from "../Mascot";

type AppHeaderProps = {
  /** Controls on the left side of the header (age picker, new story). */
  actions?: ReactNode;
};

/** Yellow rounded header with the wiggling mascot and the app title. */
export function AppHeader({ actions }: AppHeaderProps) {
  return (
    <header className="app-header">
      <Mascot wiggle />
      <div className="app-header__titles">
        <h1 className="app-header__title">מעשה בפרשה</h1>
        <span className="app-header__subtitle">סיפורים קטנים לשבת</span>
      </div>
      {actions}
    </header>
  );
}
