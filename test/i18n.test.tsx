// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// Snapshots in the interface's language (Safelight 3.2.11, #326). Its text is
// keyed by the English: the panel reads it through api.i18n, and what it
// registers (the panel's title, the shortcut, its Preferences) Safelight
// translates under the same keys. Every locale file translates every key the
// extension shows; en.json holds only the English plural forms. Snapshot names
// and Undo's step names stay as they were saved.

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { COMPARE_REFERENCE } from "../src/compare";
import { activate, deactivate } from "../src/index";
import { React } from "../src/rt";
import { SnapshotsPanel, ROW_CLASS } from "../src/SnapshotsPanel";
import { DATA_KEY, encodeSnapshots, takeSnapshot, type Snapshot } from "../src/snapshots";
import manifest from "../safelight.json";
import { fakeApi, type Message, type Rig } from "./support/fake-api";
import { edit, type StoredParams } from "./support/fixtures";

const LOCALES = join(dirname(fileURLToPath(import.meta.url)), "..", "locales");
const locale = (code: string): Record<string, Message> =>
  JSON.parse(readFileSync(join(LOCALES, `${code}.json`), "utf8"));
const forms = (message: Message): string[] =>
  typeof message === "string" ? [message] : Object.values(message).filter((form) => form !== undefined);
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => {
  cleanup();
  deactivate();
});

const mask = (id: string, name: string, amount: number) => ({ id, name, amount });

/** The edit shown: masks to edit and to remove, named and not. */
const SHOWN: StoredParams = {
  exposure: 0,
  guidedLines: true,
  toneCurve: { rgb: [] },
  masks: [mask("e1", "Sky", 1), mask("e2", "", 1), mask("r1", "Gone", 1), mask("r2", "", 1)],
};

/** Every kind of change, and more than the tooltip lists. */
const FAR = takeSnapshot(
  edit(
    {
      exposure: 1,
      guidedLines: false,
      toneCurve: { rgb: [1] },
      masks: [mask("e1", "Sky", 2), mask("e2", "", 2), mask("a1", "New", 1), mask("a2", "", 1)],
    },
    { "x.a": 1, "x.b": 1, "x.c": 1, "x.d": 1, "x.e": 1 },
  ),
  "Far",
  "far",
  1,
);
const SAME = takeSnapshot(edit(SHOWN), "Same", "same", 2);

function store(rig: Rig, snapshots: Snapshot[]): void {
  rig.photoData.set("photo-1", new Map([[DATA_KEY, encodeSnapshots(snapshots)]]));
}

async function mount(rig: Rig): Promise<Rig> {
  activate(rig.api);
  render(<SnapshotsPanel />);
  await act(async () => {});
  return rig;
}

/** Each state the panel has, one rig apiece. */
const STATES: (() => Promise<Rig>)[] = [
  () => mount(fakeApi()),
  () => mount(fakeApi({ photoId: null })),
  async () => {
    const rig = await mount(fakeApi());
    act(() => rig.develop.setState({ editError: "unreadable" }));
    return rig;
  },
  () => {
    const rig = fakeApi();
    rig.photoData.set("photo-1", new Map([[DATA_KEY, new TextEncoder().encode('{"format":9}')]]));
    return mount(rig);
  },
  () => {
    const rig = fakeApi({ params: SHOWN });
    rig.registerVariable(COMPARE_REFERENCE, null);
    store(rig, [FAR, SAME]);
    return mount(rig);
  },
];

/** Every key Snapshots shows: what it registers, and what its panel asks for
 *  in every state it has. */
async function shownKeys(): Promise<Set<string>> {
  const keys = new Set<string>([manifest.name]);
  const registered = fakeApi();
  activate(registered.api);
  for (const p of registered.panels) keys.add(p.title);
  for (const k of registered.keybindings) keys.add(k.label);
  for (const s of registered.settingsSections) {
    if (s.title) keys.add(s.title);
    for (const f of s.fields) {
      keys.add(f.label);
      if (f.hint) keys.add(f.hint);
    }
  }
  deactivate();
  for (const state of STATES) {
    const rig = await state();
    for (const k of rig.asked) keys.add(k);
    cleanup();
    deactivate();
  }
  return keys;
}

const rows = () => [...document.querySelectorAll<HTMLButtonElement>(`.${ROW_CLASS}`)];

describe("Snapshots in other languages", () => {
  it("declares the languages it ships, and needs the Safelight that reads them", () => {
    const files = readdirSync(LOCALES).map((f) => f.replace(/\.json$/, "")).sort();
    expect([...manifest.languages.available].sort()).toEqual(files);
    expect(manifest.minAppVersion).toBe("3.2.11");
  });

  it("translates every key it shows, in every language, with the same placeholders", async () => {
    const keys = [...(await shownKeys())].sort();
    for (const code of manifest.languages.available.filter((c) => c !== "en")) {
      const table = locale(code);
      expect(keys.filter((k) => !(k in table)), `${code} is missing`).toEqual([]);
      expect(Object.keys(table).filter((k) => !keys.includes(k)), `${code} has unused`).toEqual([]);
      for (const k of keys) for (const form of forms(table[k])) expect(placeholders(form), `${code} ${k}`).toEqual(placeholders(k));
    }
  });

  it("gives English only the plural forms of keys it shows", async () => {
    const keys = await shownKeys();
    for (const [k, message] of Object.entries(locale("en"))) {
      expect(keys.has(k), k).toBe(true);
      expect(typeof message, k).toBe("object");
      for (const form of forms(message)) expect(placeholders(form), k).toEqual(placeholders(k));
    }
  });

  it("shows the panel, its rows' actions and their tooltips in the language in use", async () => {
    const fr = locale("fr");
    const rig = fakeApi({ params: SHOWN, language: "fr", messages: fr });
    rig.registerVariable(COMPARE_REFERENCE, null);
    store(rig, [FAR, SAME]);
    await mount(rig);
    expect(screen.getByRole("button", { name: "+ Instantané" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Instantanés" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Renommer « Far »" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Comparer avec « Same »" })).toBeTruthy();
    const [far, same] = rows();
    expect(far.querySelector("[data-part=detail]")?.textContent).toBe("14 modifications");
    expect(far.title.split("\n")).toContain("Guided lines : Activé → Désactivé");
    expect(far.title.split("\n")).toContain("Masque « New » ajouté");
    expect(far.title.split("\n").at(-1)).toBe("et 2 de plus");
    expect(same.title.split("\n")[1]).toBe("La retouche affichée");
  });

  it("picks the plural form for the count, and keeps the snapshot's name and Undo's step name as saved", async () => {
    const de = locale("de");
    const rig = fakeApi({ params: { exposure: 0 }, language: "de", messages: de });
    store(rig, [takeSnapshot(edit({ exposure: 1 }), "Warm", "warm", 1)]);
    await mount(rig);
    const [warm] = rows();
    expect(warm.querySelector("[data-part=label]")?.textContent).toBe("Warm");
    expect(warm.querySelector("[data-part=detail]")?.textContent).toBe("1 Änderung");
    await act(async () => fireEvent.click(warm, { detail: 0 }));
    expect(rig.restored.map((r) => r.label)).toEqual(["Snapshot “Warm”"]);
  });
});
