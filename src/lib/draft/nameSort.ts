/** "Scottie Scheffler" -> "scheffler scottie", so a list reads by last name. */
export function nameSortKey(name: string) {
  const parts = name.trim().split(/\s+/);
  const last = parts[parts.length - 1];
  return `${last} ${parts.slice(0, -1).join(" ")}`.toLowerCase();
}

export function compareByLastName(a: { name: string }, b: { name: string }) {
  return nameSortKey(a.name).localeCompare(nameSortKey(b.name));
}
