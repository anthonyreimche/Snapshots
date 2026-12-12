// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// How a snapshot reads in the list: how many settings putting it back would
// change beside its name, and a line per change when it is hovered.

import english from "../locales/en.json";
import type { Change, SettingChange } from "./diff";
import type { ParamDescriptor } from "./safelight";

export type DescribeParam = (qualifiedKey: string) => ParamDescriptor | undefined;

/** api.i18n.t: a message keyed by its English, its `{placeholders}` filled. */
export type Translate = (key: string, values?: Readonly<Record<string, string | number>>) => string;

const ENGLISH_PLURALS: Readonly<Record<string, Readonly<Record<string, string>>>> = english;
const englishPlural = new Intl.PluralRules("en");

/** The messages in English, as Safelight shows them with no translation. */
export const inEnglish: Translate = (key, values) => {
  const forms = ENGLISH_PLURALS[key];
  const count = values?.count;
  const text = forms && typeof count === "number" ? (forms[englishPlural.select(count)] ?? forms.other) : key;
  return text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
};

const MOST_LINES = 12;
const ACRONYMS = new Set(["hsl", "nr", "wb", "ev", "lut", "rgb", "ca"]);

/** "luminanceNRDetail" → "Luminance NR detail", in Canadian spelling. */
export function humanize(key: string): string {
  const words = key
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word.toLowerCase()))
    .map((word) => word.replace(/^colo(?=r)/, "colou"));
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A setting's name: a core setting from its key, an extension value as
 *  "Tool › Label" from what its extension registered. */
export function settingName(change: SettingChange, describe: DescribeParam): string {
  if (change.kind === "param") return humanize(change.key);
  const descriptor = describe(change.key);
  if (!descriptor) return humanize(change.key.slice(change.key.lastIndexOf(".") + 1));
  const label = descriptor.label ?? humanize(descriptor.localKey);
  return label.startsWith(descriptor.stageName) ? label : `${descriptor.stageName} › ${label}`;
}

/** A change's values as a stage reads them: an extension value the edit holds
 *  none of is at its registered default. */
function values(change: SettingChange, describe: DescribeParam): [before: unknown, after: unknown] {
  if (change.kind === "param") return [change.before, change.after];
  const fallback = describe(change.key)?.default;
  return [change.before ?? fallback, change.after ?? fallback];
}

/** A plain value as shown, or null for a curve, crop or other compound value. */
function shown(value: unknown, t: Translate): string | null {
  if (value === undefined || value === null) return "—";
  if (typeof value === "number") return String(Math.round(value * 100) / 100);
  if (typeof value === "boolean") return value ? t("On") : t("Off");
  if (typeof value === "string" && value.length <= 24) return value;
  return null;
}

/** What happened to a mask, unnamed and named. */
const MASK_CHANGES = {
  added: ["Mask added", "Mask “{name}” added"],
  removed: ["Mask removed", "Mask “{name}” removed"],
  edited: ["Mask edited", "Mask “{name}” edited"],
} as const;

export function describeChange(change: Change, describe: DescribeParam, t: Translate = inEnglish): string {
  if (change.kind === "mask") {
    const [unnamed, named] = MASK_CHANGES[change.change];
    return change.name ? t(named, { name: change.name }) : t(unnamed);
  }
  const name = settingName(change, describe);
  const [before, after] = values(change, describe).map((value) => shown(value, t));
  return before === null || after === null ? t("{name} edited", { name }) : t("{name}: {before} → {after}", { name, before, after });
}

/** Beside a snapshot's name: nothing when it is the edit shown, else how many
 *  settings putting it back would change. */
export function changeCount(changes: readonly Change[], t: Translate = inEnglish): string {
  if (changes.length === 0) return "";
  return t("{count} changes", { count: changes.length });
}

/** A snapshot's hover text: when it was taken, then a line per change putting
 *  it back would make, the rest counted past twelve. */
export function describeSnapshot(taken: string, changes: readonly Change[], describe: DescribeParam, t: Translate = inEnglish): string {
  const when = t("Taken {date}", { date: taken });
  if (changes.length === 0) return `${when}\n${t("The edit shown")}`;
  const lines = changes.slice(0, MOST_LINES).map((change) => describeChange(change, describe, t));
  if (changes.length > MOST_LINES) lines.push(t("and {count} more", { count: changes.length - MOST_LINES }));
  return [when, ...lines].join("\n");
}
