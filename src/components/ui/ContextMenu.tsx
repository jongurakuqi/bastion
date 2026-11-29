"use client";

import { createPortal } from "react-dom";

import type { MenuState } from "@/lib/ui/contextMenu";

type Props = {
  menu: MenuState | null;
  onChoose: (id: string) => void;
  onClose: () => void;
};

export default function ContextMenu({ menu, onChoose, onClose }: Props) {
  if (!menu || typeof document === "undefined") return null;
  return createPortal(
    <div className="ix-menu" role="menu" style={{ left: menu.x, top: menu.y }}>
      {menu.items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          onClick={() => {
            onChoose(item.id);
            onClose();
          }}
        >
          {item.label}
        </button>
      ))}
    </div>,
    document.body,
  );
}
