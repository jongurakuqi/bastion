import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "./Wordmark";
import styles from "./AppHeader.module.css";

export type AppHeaderProps = {
  /** Optional section label shown after the wordmark, for example "COMMAND DASHBOARD". */
  section?: string;
  /** Right-aligned controls: theme toggle, region, profile and similar. */
  right?: ReactNode;
  /** Wordmark link target. Defaults to the home dashboard. */
  homeHref?: string;
  className?: string;
};

/**
 * Global BASTION header: 92 px high, wordmark first in reading order at the
 * 48 px left gutter, vertically centred with the right-hand controls.
 * Server component; pass client controls through `right`.
 */
export function AppHeader({ section, right, homeHref = "/dashboard", className }: AppHeaderProps) {
  return (
    <header className={className ? `${styles.header} ${className}` : styles.header}>
      <div className={styles.brand}>
        <Link href={homeHref} className={styles.home} aria-label="Bastion home">
          <Wordmark title={null} />
        </Link>
        {section ? <span className={styles.section}>{section}</span> : null}
      </div>
      {right ? <div className={styles.right}>{right}</div> : null}
    </header>
  );
}

export default AppHeader;
