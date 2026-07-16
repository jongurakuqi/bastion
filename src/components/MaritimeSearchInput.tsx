"use client";

type Props = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
};

export default function MaritimeSearchInput({
  value,
  onChange,
  placeholder = "Search by name…",
}: Props) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="maritime-search-input"
      aria-label={placeholder}
    />
  );
}
