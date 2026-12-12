// A stand-in Safelight API over real React and zustand, with only what this
// extension uses: reading any other member throws, naming it. The develop store
// holds an open photo's edit; restoreEdit and setPreviewParams are recorded and
// act as core's do. Photo data is kept per photo, shared variables in memory,
// and every registration is recorded. The kit's controls are plain HTML
// stand-ins that keep core's contract: a list row's main button takes every
// button attribute given, marks `current` as aria-current, and opens core's
// name field on a double-click or F2 when the row can be renamed; its label and
// detail are marked parts of that button, and its actions follow it. The
// components' Panel marks the panel body it wraps, and settings are kept in
// memory, telling onChange listeners of each set.

import * as React from "react";
import { create, type StoreApi, type UseBoundStore } from "zustand";
import en from "../../locales/en.json";
import type {
  ButtonProps,
  DevelopState,
  KeyActionContribution,
  ListRowProps,
  PanelContribution,
  ParamDescriptor,
  SafelightAPI,
  SettingsContribution,
  SharedVariablesAPI,
  StylesheetContribution,
  UITokens,
  VariableSnapshot,
} from "../../src/safelight";
import { settings, type StoredParams } from "./fixtures";

export const TOKENS: Pick<UITokens, "surface3" | "textPrimary"> = {
  surface3: "var(--color-surface-3)",
  textPrimary: "var(--color-text-primary)",
};

type FakeDevelop = Pick<DevelopState, "photoId" | "params" | "paramBag" | "editError" | "restoreEdit" | "setPreviewParams">;

type FakeMembers = Pick<
  SafelightAPI,
  "version" | "extensionId" | "react" | "registerPanel" | "registerStylesheet" | "registerKeybinding" | "registerSettings" | "i18n"
> & {
  components: Pick<SafelightAPI["components"], "Panel">;
  settings: SafelightAPI["settings"];
  ui: Pick<SafelightAPI["ui"], "Button" | "List" | "ListRow" | "Text"> & { tokens: typeof TOKENS };
  params: Pick<SafelightAPI["params"], "get">;
  navigation: Pick<SafelightAPI["navigation"], "current">;
  stores: Pick<SafelightAPI["stores"], "useDevelopStore" | "create">;
  develop: Pick<SafelightAPI["develop"], "putPhotoData" | "getPhotoData">;
  variables: Pick<SharedVariablesAPI, "get" | "subscribe" | "update">;
};

export interface Restored {
  edit: Parameters<DevelopState["restoreEdit"]>[0];
  label: string;
}

export interface Rig {
  api: SafelightAPI;
  develop: UseBoundStore<StoreApi<FakeDevelop>>;
  ui: UseBoundStore<StoreApi<{ activeModule: string }>>;
  /** Stored photo data by photo id, then key. */
  photoData: Map<string, Map<string, Uint8Array>>;
  /** Reads held back by `holdReads`, to answer by hand. */
  heldReads: { photoId: string; answer(): void }[];
  restored: Restored[];
  /** Every setPreviewParams call: the params and bag, or null to clear. */
  previews: ({ params: Parameters<DevelopState["setPreviewParams"]>[0]; paramBag: Record<string, unknown> | null | undefined } | null)[];
  variables: Map<string, unknown>;
  /** Register a shared variable the way another extension (a compare tool) would. */
  registerVariable(name: string, initial: unknown): void;
  /** The Escape handler core's open name field holds, or null. */
  escape(): (() => void) | null;
  panels: PanelContribution[];
  stylesheets: StylesheetContribution[];
  keybindings: KeyActionContribution[];
  settingsSections: SettingsContribution[];
  /** Change one of the extension's settings, as Preferences does. */
  setSetting(key: string, value: unknown): void;
  /** Open a photo, as loadEdit does. */
  openPhoto(photoId: string | null, params?: StoredParams, paramBag?: Record<string, unknown>): void;
  /** Every key the extension asked api.i18n for, in any language. */
  asked: Set<string>;
}

/** A locale file's message: text, or plural forms picked by `count`. */
export type Message = string | Readonly<{ other: string } & Partial<Record<string, string>>>;

/** Fills `{name}` placeholders and picks a plural form the way core does. */
function format(message: Message, values: Readonly<Record<string, string | number>> | undefined, language: string): string {
  const count = values?.count;
  const text =
    typeof message === "string"
      ? message
      : typeof count === "number"
        ? (message[`=${count}`] ?? message[new Intl.PluralRules(language).select(count)] ?? message.other)
        : message.other;
  return text.replace(/\{(\w+)\}/g, (token, name: string) => (values?.[name] === undefined ? token : String(values[name])));
}

const WRITER = { extension: "snapshots", window: "main" };

export function fakeApi({
  photoId = "photo-1",
  params = { exposure: 0, contrast: 0 },
  paramBag = {},
  descriptors = {},
  holdReads = false,
  language = "en",
  messages = {},
}: {
  photoId?: string | null;
  params?: StoredParams;
  paramBag?: Record<string, unknown>;
  descriptors?: Record<string, ParamDescriptor>;
  holdReads?: boolean;
  language?: string;
  /** The language's locale file; a key it lacks falls back to en.json, then to the key. */
  messages?: Readonly<Record<string, Message>>;
} = {}): Rig {
  const asked = new Set<string>();
  const english: Readonly<Record<string, Message>> = en;
  const t = (key: string, values?: Readonly<Record<string, string | number>>): string => {
    asked.add(key);
    return format(messages[key] ?? english[key] ?? key, values, language);
  };
  const restored: Restored[] = [];
  const previews: Rig["previews"] = [];
  const panels: PanelContribution[] = [];
  const stylesheets: StylesheetContribution[] = [];
  const keybindings: KeyActionContribution[] = [];
  const settingsSections: SettingsContribution[] = [];
  const settingValues = new Map<string, unknown>();
  const settingListeners = new Set<(key: string, value: unknown) => void>();
  const setSetting = (key: string, value: unknown) => {
    settingValues.set(key, value);
    for (const listener of [...settingListeners]) listener(key, value);
  };
  const photoData = new Map<string, Map<string, Uint8Array>>();
  const heldReads: Rig["heldReads"] = [];
  const escapes: (() => void)[] = [];

  const develop = create<FakeDevelop>()((set) => ({
    photoId,
    params: settings(params),
    paramBag,
    editError: null,
    restoreEdit: async (edit, label) => {
      restored.push({ edit, label });
      set({ params: edit.params, paramBag: edit.paramBag ?? {} });
    },
    setPreviewParams: (p, bag) => void previews.push(p === null ? null : { params: p, paramBag: bag }),
  }));
  const ui = create<{ activeModule: string }>()(() => ({ activeModule: "develop" }));

  const values = new Map<string, unknown>();
  const revisions = new Map<string, number>();
  const listeners = new Map<string, Set<(s: VariableSnapshot<unknown>) => void>>();
  const revision = (name: string) => ({ n: revisions.get(name) ?? 0, window: "main" });
  const snapshotOf = <T,>(name: string): VariableSnapshot<T> => ({
    name,
    value: values.get(name) as T,
    revision: revision(name),
    writer: WRITER,
    registeredBy: WRITER,
  });
  const deliver = (name: string) => {
    for (const listener of listeners.get(name) ?? []) listener(snapshotOf(name));
  };

  const Button = ({ variant, size, active: _active, full: _full, ...rest }: ButtonProps) => (
    <button data-kit="button" data-variant={variant} data-size={size} {...rest} />
  );

  function RenameField({ initial, onDone }: { initial: string; onDone(name: string | null): void }) {
    const [name, setName] = React.useState(initial);
    const done = React.useRef(false);
    const finish = (keep: boolean) => {
      if (done.current) return;
      done.current = true;
      onDone(keep ? name : null);
    };
    const finishRef = React.useRef(finish);
    finishRef.current = finish;
    React.useLayoutEffect(() => {
      const handler = () => finishRef.current(false);
      escapes.push(handler);
      return () => void escapes.splice(escapes.lastIndexOf(handler), 1);
    }, []);
    return (
      <input
        autoFocus
        aria-label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") finish(true);
        }}
      />
    );
  }

  function ListRow({
    label,
    detail,
    selected = false,
    current = false,
    onRename,
    renaming: renamingProp,
    onRenamingChange,
    actions,
    onDoubleClick,
    onKeyDown,
    "aria-current": ariaCurrent,
    ...button
  }: ListRowProps) {
    const [renamingState, setRenamingState] = React.useState(false);
    const renaming = onRename !== undefined && (renamingProp ?? renamingState);
    const setRenaming = (next: boolean) => {
      if (renamingProp === undefined) setRenamingState(next);
      onRenamingChange?.(next);
    };
    const text = typeof label === "string" ? label : "";
    return (
      <li data-row="" data-current={current ? "" : undefined} data-selected={selected ? "" : undefined}>
        {renaming ? (
          <RenameField
            initial={text}
            onDone={(name) => {
              const trimmed = name?.trim();
              if (trimmed && trimmed !== text) onRename?.(trimmed);
              setRenaming(false);
            }}
          />
        ) : (
          <button
            type="button"
            aria-current={ariaCurrent ?? (selected || current ? "true" : undefined)}
            onDoubleClick={(e) => {
              onDoubleClick?.(e);
              if (onRename && !e.defaultPrevented) setRenaming(true);
            }}
            onKeyDown={(e) => {
              onKeyDown?.(e);
              if (onRename && e.key === "F2" && !e.defaultPrevented) {
                e.preventDefault();
                setRenaming(true);
              }
            }}
            {...button}
          >
            <span data-part="label">{label}</span>
            {detail != null && <span data-part="detail">{detail}</span>}
          </button>
        )}
        {actions?.map((a) => (
          <button
            key={a.label}
            type="button"
            data-action=""
            data-danger={a.danger ? "" : undefined}
            aria-label={a.icon != null ? a.label : undefined}
            aria-pressed={a.pressed}
            title={a.title ?? a.label}
            disabled={a.disabled}
            onClick={a.onClick}
          >
            {a.icon ?? a.label}
          </button>
        ))}
      </li>
    );
  }

  const members: FakeMembers = {
    version: 1,
    extensionId: "snapshots",
    react: React,
    registerPanel: (c) => void panels.push(c),
    registerStylesheet: (c) => void stylesheets.push(c),
    registerKeybinding: (c) => void keybindings.push(c),
    registerSettings: (c) => void settingsSections.push(c),
    i18n: {
      t,
      useT: () => t,
      language: () => language,
      useLanguage: () => language,
      onChange: () => () => {},
    },
    components: {
      Panel: ({ title, children }) => (
        <div data-kit="panel" data-title={title}>
          {children}
        </div>
      ),
    },
    settings: {
      get: <T,>(key: string, fallback: T) => (settingValues.has(key) ? (settingValues.get(key) as T) : fallback),
      set: setSetting,
      onChange: (cb) => {
        settingListeners.add(cb);
        return () => void settingListeners.delete(cb);
      },
    },
    ui: {
      tokens: TOKENS,
      Button,
      List: ({ ariaLabel, children }) => <ol aria-label={ariaLabel}>{children}</ol>,
      ListRow,
      Text: ({ tone, size, children }) => (
        <span data-text="" data-tone={tone} data-size={size}>
          {children}
        </span>
      ),
    },
    params: { get: (key) => descriptors[key] },
    navigation: { current: () => ui.getState().activeModule },
    stores: { useDevelopStore: develop as unknown as SafelightAPI["stores"]["useDevelopStore"], create },
    develop: {
      putPhotoData: (key, data) => {
        const id = develop.getState().photoId;
        if (!id) return;
        const held = photoData.get(id) ?? new Map<string, Uint8Array>();
        if (data) held.set(key, data);
        else held.delete(key);
        photoData.set(id, held);
      },
      getPhotoData: (key) => {
        const id = develop.getState().photoId;
        const read = () => (id ? (photoData.get(id)?.get(key) ?? null) : null);
        if (!holdReads || !id) return Promise.resolve(read());
        return new Promise((resolve) => heldReads.push({ photoId: id, answer: () => resolve(read()) }));
      },
    },
    variables: {
      get: <T,>(name: string) => (values.has(name) ? snapshotOf<T>(name) : undefined),
      subscribe: <T,>(name: string, listener: (s: VariableSnapshot<T>) => void) => {
        const held = listeners.get(name) ?? new Set();
        const wide = listener as (s: VariableSnapshot<unknown>) => void;
        held.add(wide);
        listeners.set(name, held);
        if (values.has(name)) wide(snapshotOf(name));
        return () => void held.delete(wide);
      },
      update: <T,>(name: string, fn: (current: T) => T) => {
        if (!values.has(name)) return { ok: false, reason: "unregistered" } as const;
        values.set(name, JSON.parse(JSON.stringify(fn(values.get(name) as T))));
        revisions.set(name, (revisions.get(name) ?? 0) + 1);
        deliver(name);
        return { ok: true, revision: revision(name) } as const;
      },
    },
  };

  return {
    api: strict(members, "api") as unknown as SafelightAPI,
    develop,
    ui,
    photoData,
    heldReads,
    restored,
    previews,
    variables: values,
    registerVariable: (name, initial) => {
      if (values.has(name)) return;
      values.set(name, initial);
      deliver(name);
    },
    escape: () => escapes.at(-1) ?? null,
    panels,
    stylesheets,
    keybindings,
    settingsSections,
    setSetting,
    openPhoto: (id, p = { exposure: 0, contrast: 0 }, bag = {}) =>
      develop.setState({ photoId: id, params: settings(p), paramBag: bag, editError: null }),
    asked,
  };
}

function strict<T extends object>(target: T, path: string): T {
  return new Proxy(target, {
    get(obj, key, receiver) {
      if (typeof key === "symbol" || key === "then" || key === "toJSON") return Reflect.get(obj, key, receiver);
      if (!(key in obj)) throw new Error(`The fake API has no ${path}.${key}. Add it to test/support/fake-api.tsx.`);
      const value: unknown = Reflect.get(obj, key, receiver);
      const isPlainObject = typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
      return isPlainObject && key !== "react" ? strict(value, `${path}.${key}`) : value;
    },
  });
}
