"use client";

import MobileConsoleSheet from "@/components/MobileConsoleSheet";

type Props = {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  keepAlive?: boolean;
};

export default function MobileDrawer({ open, title, subtitle, onClose, children, keepAlive }: Props) {
  return (
    <MobileConsoleSheet
      open={open}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      keepAlive={keepAlive}
    >
      {children}
    </MobileConsoleSheet>
  );
}
