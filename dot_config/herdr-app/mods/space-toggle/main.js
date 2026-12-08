// Unsichtbarer Block in der work-bottom-Leiste der Layouts.
// "space-toggle.toggle":     zurück zum zuletzt gezeigten Space.
// "space-toggle.toggle-tab": zurück zum zuletzt gezeigten Tab im aktuellen Space.
import { View, div } from "gpui-kit";
import { spaces, run, nextCommand, checking } from "herdr";

const KEY = "space-toggle.previous";
const TAB_KEY = "space-toggle.tabs";

export default class SpaceToggle extends View {
  init(_props, cx) {
    this.current = null;
    this.tabs = {}; // spaceId -> { current, previous }
    try { this.previous = localStorage.getItem(KEY); } catch { this.previous = null; }
    try {
      const saved = JSON.parse(localStorage.getItem(TAB_KEY) || "{}");
      for (const [id, prev] of Object.entries(saved)) this.tabs[id] = { current: null, previous: prev };
    } catch {}
    if (checking()) return;
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "toggle") this.toggle();
        else if (c === "toggle-tab") this.toggleTab();
        cx.notify();
      }
    });
  }

  track() {
    const all = spaces();
    const active = all.find((s) => s.active)?.id ?? null;
    if (active && active !== this.current) {
      if (this.current) {
        this.previous = this.current;
        try { localStorage.setItem(KEY, this.previous); } catch {}
      }
      this.current = active;
    }

    let changed = false;
    for (const s of all) {
      const tab = s.tabs.find((t) => t.active)?.id ?? null;
      if (!tab) continue;
      const h = (this.tabs[s.id] ??= { current: null, previous: null });
      if (tab !== h.current) {
        if (h.current) { h.previous = h.current; changed = true; }
        h.current = tab;
      }
    }
    for (const id of Object.keys(this.tabs)) {
      if (!all.some((s) => s.id === id)) { delete this.tabs[id]; changed = true; }
    }
    if (changed) {
      const save = {};
      for (const [id, h] of Object.entries(this.tabs)) if (h.previous) save[id] = h.previous;
      try { localStorage.setItem(TAB_KEY, JSON.stringify(save)); } catch {}
    }
  }

  toggle() {
    this.track();
    const target = this.previous;
    if (!target || target === this.current) return;
    if (!spaces().some((s) => s.id === target)) return; // Space inzwischen geschlossen
    run("space.select", { id: target });
  }

  toggleTab() {
    this.track();
    const space = spaces().find((s) => s.active);
    const h = space && this.tabs[space.id];
    if (!h?.previous || h.previous === h.current) return;
    if (!space.tabs.some((t) => t.id === h.previous)) return; // Tab inzwischen geschlossen
    run("tab.select", { id: h.previous });
  }

  render(_cx) {
    this.track(); // render läuft bei jeder Space-/Tab-Änderung erneut
    return div().size_full();
  }
}
