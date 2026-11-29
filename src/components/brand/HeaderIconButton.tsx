import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./HeaderIconButton.module.css";

type Common = { label: string; children: ReactNode; className?: string };

/** 32 px round icon control for the header `right` slot. Renders a link when `href` is set. */
export function HeaderIconLink({ href, label, children, className }: Common & { href: string }) {
  return (
    <Link href={href} aria-label={label} className={className ? `${styles.button} ${className}` : styles.button}>
      {children}
    </Link>
  );
}

export const headerIconButtonClass = styles.button;
