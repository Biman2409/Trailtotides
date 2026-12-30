// Runs just before React takes over the page. Works around a fault in the React inside Next 15:
// when part of the page's data arrives while React is attaching to the HTML, it can lose its place,
// decide the page doesn't match and draw it all again (error 418, a flicker on logged-in pages).
// So the data is held until the whole page is here, then handed over in one go.
// React has fixed it in the version inside Next 16: delete this file when upgrading.

type Row = [number, unknown?];
type Rows = { push: (row: Row) => unknown; splice: (from: number) => Row[] };

if (document.readyState === "loading") {
  const page = window as unknown as { __next_f?: Rows };
  const rows = (page.__next_f ??= [] as Row[]);
  const held = rows.splice(0);
  // Next replaces `push` with its own reader once it's ready; until the page is here, keep it aside
  let reader: Rows["push"] = Array.prototype.push;
  Object.defineProperty(rows, "push", { configurable: true, get: () => (row: Row) => held.push(row), set: (next: Rows["push"]) => { reader = next; } });
  // Added before Next's own listener, which closes the data
  document.addEventListener("DOMContentLoaded", () => {
    Object.defineProperty(rows, "push", { configurable: true, writable: true, value: reader });
    for (const row of held) rows.push(row);
  }, { once: true });
}
