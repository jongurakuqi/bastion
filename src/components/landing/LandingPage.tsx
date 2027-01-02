import Link from "next/link";

import { PRODUCT_WORDMARK } from "@/copy/brand";

import s from "./landing.module.css";

export default function LandingPage() {
  return (
    <main className={s.page}>
      <header className={s.nav}>
        <p className={s.mark}>{PRODUCT_WORDMARK}</p>
        <nav className={s.links} aria-label="Seldon">
          <Link href="/sign-in">Simulation</Link>
          <Link href="/console?mode=satellite">Hyperion</Link>
          <Link href="/sources">Data sources</Link>
          <Link href="/sign-in">Sign in</Link>
        </nav>
      </header>

      <section className={s.hero}>
        <div>
          <h1>Rehearse the response. See the ground.</h1>
          <p>
            Seldon rehearses outbreak response in Simulation, and watches the world’s shipping with Hyperion, ship by
            ship, at ports and chokepoints.
          </p>
          <div className={s.actions}>
            <Link href="/sign-in" className={s.primary}>
              Start a scenario
            </Link>
            <Link href="/console?mode=satellite" className={s.secondary}>
              Open Hyperion
            </Link>
          </div>
        </div>
        <div className={s.cards} aria-hidden="true">
          <div className={s.simCard}>
            <p>Simulation</p>
            <div className={s.dots} />
          </div>
          <div className={s.satCard}>
            <p>Hyperion</p>
            <div className={s.hulls}>
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      </section>

      <p className={s.foot}>
        Hyperion uses AIS ship broadcasts and Sentinel-1 radar. Every picture shows its source, age and detail. This
        build has no AIS key, so no ship position is invented.
      </p>
    </main>
  );
}
