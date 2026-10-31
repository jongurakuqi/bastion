import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import BastionMark from "@/components/BastionMark";
import s from "./landing.module.css";

export const metadata: Metadata = {
  title: { absolute: "Bastion — Pandemic Preparedness Simulation Platform" },
  description:
    "Rehearse an outbreak before it happens. Model spread, stress-test hospitals, and try policy levers on a live 3D globe.",
  openGraph: {
    title: "Bastion — Pandemic Preparedness Simulation Platform",
    description: "Rehearse the outbreak before it happens.",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Bastion simulation platform" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-image.png"] },
};

const FEATURES = [
  {
    title: "Spread",
    body: "SEIR modeling across connected regions, driven by 20 historical and current disease profiles.",
    icon: (
      <path d="M12 3v3m0 12v3M3 12h3m12 0h3M6.3 6.3l2.1 2.1m7.2 7.2 2.1 2.1m0-11.4-2.1 2.1m-7.2 7.2-2.1 2.1M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" />
    ),
  },
  {
    title: "Capacity",
    body: "Watch beds and ICUs fill. Thousands of hospitals worldwide, with surge stress per region.",
    icon: <path d="M4 20V8l8-4 8 4v12M9 20v-5h6v5M12 8v4m-2-2h4" />,
  },
  {
    title: "Policy",
    body: "Distancing, school closures, travel limits, and vaccination. Change a lever, see the curve move.",
    icon: <path d="M4 7h10m4 0h2M4 17h4m4 0h8M16 5v4M10 15v4" />,
  },
  {
    title: "Cities",
    body: "Fly from the globe into a megacity and follow mobility corridors at street level.",
    icon: <path d="M4 20V10l5-3v13M9 20V5l6 3v12m0 0V11l5 2v7M3 20h18" />,
  },
];

export default function LandingPage() {
  return (
    <div className={s.page}>
      <header className={s.nav}>
        <div className={`${s.wrap} ${s.navInner}`}>
          <Link href="/" className={s.brand} aria-label="Bastion home">
            <BastionMark size={26} />
            Bastion
          </Link>
          <Link href="/console" className={`${s.btn} ${s.btnPrimary} ${s.btnSmall} ${s.desktopOnly}`}>
            Launch console
          </Link>
        </div>
      </header>

      <main>
        <section className={`${s.wrap} ${s.hero}`}>
          <div>
            <span className={s.pill}>Simulation platform</span>
            <h1 className={s.h1}>
              Rehearse the outbreak <span>before it happens.</span>
            </h1>
            <p className={s.lead}>
              Bastion is a <strong>pandemic preparedness simulator</strong>. Model spread, stress-test
              hospitals, and try policy levers on a live 3D globe — before a real crisis forces the
              decision.
            </p>
            <div className={`${s.ctas} ${s.desktopOnly}`}>
              <Link href="/console" className={`${s.btn} ${s.btnPrimary}`}>
                Launch console
              </Link>
              <a href="#platform" className={`${s.btn} ${s.btnGhost}`}>
                How it works
              </a>
            </div>
            <p className={`${s.fine} ${s.desktopOnly}`}>Runs in the browser · No install · Built for desktop</p>
            <p className={s.mobileNote}>
              <strong>Open Bastion on a desktop</strong> to launch the console. The simulator is built
              for a large screen.
            </p>
          </div>

          <div className={s.frame}>
            <div className={s.frameBar} aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
            <Image
              src="/showcase/hero.jpg"
              alt="Bastion console focused on New York during a hospital surge drill, with mobility corridors and city metrics"
              width={1600}
              height={1000}
              priority
              className={s.shot}
            />
          </div>
        </section>

        <section id="platform" className={s.section}>
          <div className={s.wrap}>
            <p className={s.eyebrow}>The platform</p>
            <h2 className={s.h2}>One console. Four questions.</h2>
            <div className={s.cards}>
              {FEATURES.map((f) => (
                <article key={f.title} className={s.card}>
                  <span className={s.icon}>
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      {f.icon}
                    </svg>
                  </span>
                  <h3>{f.title}</h3>
                  <p>{f.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={s.band}>
          <div className={`${s.wrap} ${s.bandInner}`}>
            <div>
              <h2 className={s.bandTitle}>Get started</h2>
              <ol className={s.steps}>
                <li>Open Bastion in a desktop browser.</li>
                <li>
                  Pick a <strong>pathogen</strong> and a <strong>scenario</strong>.
                </li>
                <li>
                  Press <strong>Run stress drill</strong> and watch the system respond.
                </li>
              </ol>
            </div>
            <Link href="/console" className={`${s.btn} ${s.btnPrimary} ${s.desktopOnly}`}>
              Launch console
            </Link>
          </div>
        </section>
      </main>

      <footer className={s.footer}>
        <div className={`${s.wrap} ${s.footerInner}`}>
          <span className={`${s.brand} ${s.footerBrand}`}>
            <BastionMark size={18} />
            Bastion
          </span>
          <span>Civilian preparedness and training. Educational models, not medical guidance.</span>
          <span>© {new Date().getFullYear()} Bastion</span>
        </div>
      </footer>
    </div>
  );
}
