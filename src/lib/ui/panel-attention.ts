/**
 * Which open panels should fold when the user attends to one of them.
 * Chrome (layers, legend) stays. Every other open panel yields, because the
 * user has moved on. The fold is temporary: it is not saved as their preference.
 */

export type PanelKind = "chrome" | "work";

export type AttentionPanel = {
  id: string;
  kind: PanelKind;
  collapsed: boolean;
};

export function foldForAttention(focusedId: string, panels: readonly AttentionPanel[]): string[] {
  const mine = panels.find((p) => p.id === focusedId);
  if (!mine || mine.kind === "chrome") return [];
  return panels.filter((p) => p.id !== focusedId && p.kind === "work" && !p.collapsed).map((p) => p.id);
}
