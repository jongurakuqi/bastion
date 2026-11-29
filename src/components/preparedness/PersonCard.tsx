"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import ContextMenu from "@/components/ui/ContextMenu";
import type { PersonGlance } from "@/lib/hologram/city-engine";
import { openMenu, personActions, type MenuState } from "@/lib/ui/contextMenu";
import { trackLongPress } from "@/lib/ui/gestures";
import { browserClock, createToasts, type ToastView } from "@/lib/ui/toast";

import HoloPanel from "./HoloPanel";

type PersonAction = "follow" | "trace" | "pin" | "share" | "report";

function isPersonAction(id: string): id is PersonAction {
  return id === "follow" || id === "trace" || id === "pin" || id === "share" || id === "report";
}

type Props = {
  p: PersonGlance;
  onClose: () => void;
  onFollow?: (id: string | null) => void;
};

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="cc-row">
      <dt>{k}</dt>
      <dd title={v}>{v}</dd>
    </div>
  );
}

/**
 * Opens when a person on the street is clicked. The id is stable for the tile seed,
 * so the same drill puts this agent at the same door.
 */
export default function PersonCard({ p, onClose, onFollow }: Props) {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pinned, setPinned] = useState(false);
  const [toast, setToast] = useState<ToastView | null>(null);
  const toasts = useMemo(() => createToasts(browserClock), []);
  const hold = useRef(trackLongPress((x, y) => setMenu(openMenu(x, y, personActions()))));

  useEffect(() => toasts.subscribe(setToast), [toasts]);

  function choose(id: string) {
    if (!isPersonAction(id)) return;
    switch (id) {
      case "follow":
        onFollow?.(p.id);
        return;
      case "trace":
        toasts.push({ message: p.trace });
        return;
      case "pin":
        setPinned((value) => !value);
        toasts.push({ message: pinned ? "Pin removed" : "Pinned" });
        return;
      case "share":
        void navigator.clipboard?.writeText(`${p.name}. ${p.trace}`).then(
          () => toasts.push({ message: "Copied" }),
          () => toasts.push({ message: "Couldn't copy that" }),
        );
        return;
      case "report":
        toasts.push({ message: "Noted" });
        return;
      default: {
        const unreachable: never = id;
        return unreachable;
      }
    }
  }

  return (
    <HoloPanel
      id="person"
      title={p.name}
      kind="work"
      summonKey={p.id}
      width={300}
      onClose={() => {
        onFollow?.(null);
        onClose();
      }}
      closeLabel="Close person card"
      defaultPos={(vw) => ({ x: vw - 300 - 92, y: 84 })}
    >
      <div
        className="cc-body"
        onContextMenu={(event) => {
          event.preventDefault();
          setMenu(openMenu(event.clientX, event.clientY, personActions()));
        }}
        onPointerDown={(event) => hold.current.down(event)}
        onPointerMove={(event) => hold.current.move(event)}
        onPointerUp={() => hold.current.up()}
        onPointerCancel={() => hold.current.up()}
      >
        <dl className="cc-list">
          <Row k="Age" v={p.age} />
          <Row k="Role" v={p.role} />
          <Row k="Health" v={p.health} />
          <Row k="Now" v={p.doing} />
          <Row k="Next" v={p.next} />
          <Row k="Place" v={p.place} />
          <Row k="Met" v={p.met} />
        </dl>
        <p className="cc-note">{p.timeline}</p>
        <p className="cc-note">{p.trace}</p>
        <p className="cc-note">{p.log}</p>
        <p className="cc-note">Day shape: {p.pattern}</p>
        <p className="cc-note">Drill agent {p.id}. The street shows a sample of the tile, not every resident.</p>
        {onFollow && (
          <button type="button" className="cc-fly" onClick={() => onFollow(p.id)}>
            Follow
          </button>
        )}
        <button
          type="button"
          className="cc-fly"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setMenu(openMenu(rect.left, rect.bottom + 6, personActions()));
          }}
        >
          More
        </button>
      </div>
      <ContextMenu menu={menu} onChoose={choose} onClose={() => setMenu(null)} />
      {toast &&
        createPortal(
          <div className="ix-toast" role="status">
            <span>{toast.message}</span>
          </div>,
          document.body,
        )}
    </HoloPanel>
  );
}
