// Safelight — founded and principally authored by Anthony Reimche.
// Copyright (C) 2026 Anthony Reimche. Licensed under the GNU GPL v3 with an
// attribution-preservation term (GPL v3 §7b) — see LICENSE. This notice must
// be preserved in derived versions.

// The Snapshots panel: the open photo's snapshots, oldest first. Click one to
// put it back, hold it to see it without putting it back, double-click it to
// rename it, and compare it, rename it or delete it from the buttons beside it.

import { comparedSnapshot } from "./compare";
import { diffEdits } from "./diff";
import { changeCount, describeSnapshot } from "./format";
import { React, api } from "./rt";
import type { ListRowAction, SettingsContribution, UITokens } from "./safelight";
import type { Snapshot } from "./snapshots";
import { preview, remove, rename, restore, snapshotsStore, take, toggleCompare } from "./store";

export const LIST_CLASS = "snapshots-panel-list";
export const ROW_CLASS = "snapshots-panel-row";
export const NOTE_CLASS = "snapshots-panel-note";

/** How long a row is held before it previews instead of being put back. */
export const HOLD_MS = 250;

/** How long a mouse click waits for a second click, which renames instead of
 *  putting the snapshot back, by default: Windows' default double-click time.
 *  A page can't read the system's own setting, so Preferences can change it. */
export const DOUBLE_CLICK_MS = 500;
const DOUBLE_CLICK_MIN_MS = 200;
const DOUBLE_CLICK_MAX_MS = 900;

export const DOUBLE_CLICK_RENAMES = "doubleClickRenames";
export const DOUBLE_CLICK_WAIT = "doubleClickWaitMs";

export const SNAPSHOTS_SETTINGS: SettingsContribution = {
  fields: [
    {
      key: DOUBLE_CLICK_RENAMES,
      label: "Double-click a snapshot to rename it",
      hint: "A click then waits a moment before putting the snapshot back. Off, a click puts it back at once; rename with ✎ or F2.",
      type: "boolean",
      default: true,
    },
    {
      key: DOUBLE_CLICK_WAIT,
      label: "Double-click wait (ms)",
      hint: "How long a click waits for a second one before putting the snapshot back. Match it to the system's double-click speed.",
      type: "number",
      default: DOUBLE_CLICK_MS,
      min: DOUBLE_CLICK_MIN_MS,
      max: DOUBLE_CLICK_MAX_MS,
      step: 50,
    },
  ],
};

/** The panel's layout as plain CSS (the app's Tailwind build never scans an
 *  extension); the kit's List, ListRow and Text carry its type and the rows'
 *  tints. `:where()` keeps every rule at zero specificity. A held row keeps
 *  touch from scrolling the list, so a long press reaches it. */
export function snapshotsCss(t: Pick<UITokens, "surface3" | "textPrimary">): string {
  return `
:where(.snapshots-panel) { display: flex; flex-direction: column; gap: 0.25rem; }
:where(.${LIST_CLASS}) { max-height: 20rem; overflow-y: auto; }
:where(.${ROW_CLASS}) { touch-action: none; }
:where(.${ROW_CLASS}[data-previewing]) { color: ${t.textPrimary}; background-color: ${t.surface3}; }
`;
}

const takenFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function SnapshotsPanel() {
  const { Panel } = api.components;
  const t = api.i18n.useT();
  return (
    <Panel id="Snapshots" title={t("Snapshots")}>
      <SnapshotsBody />
    </Panel>
  );
}

/** How long a mouse click waits for a second one, or null when a double-click
 *  doesn't rename and a click puts the snapshot back at once. */
function useDoubleClickWait(): number | null {
  const read = (): number | null => {
    if (api.settings.get<unknown>(DOUBLE_CLICK_RENAMES, true) === false) return null;
    // Settings are stored values that can be anything; only a finite number in range counts.
    const ms = api.settings.get<unknown>(DOUBLE_CLICK_WAIT, DOUBLE_CLICK_MS);
    if (typeof ms !== "number" || !Number.isFinite(ms)) return DOUBLE_CLICK_MS;
    return Math.min(DOUBLE_CLICK_MAX_MS, Math.max(DOUBLE_CLICK_MIN_MS, ms));
  };
  const [wait, setWait] = React.useState(read);
  React.useEffect(
    () =>
      api.settings.onChange((key) => {
        if (key === DOUBLE_CLICK_RENAMES || key === DOUBLE_CLICK_WAIT) setWait(read());
      }),
    [],
  );
  return wait;
}

function SnapshotsBody() {
  const useSnapshots = snapshotsStore();
  const snapshots = useSnapshots((s) => s.snapshots);
  const status = useSnapshots((s) => s.status);
  const photoId = useSnapshots((s) => s.photoId);
  const canCompare = useSnapshots((s) => s.canCompare);
  const compared = useSnapshots((s) => comparedSnapshot(s.reference, s.photoId));
  const previewing = useSnapshots((s) => s.previewing);
  const useDevelopStore = api.stores.useDevelopStore;
  const params = useDevelopStore((s) => s.params);
  const paramBag = useDevelopStore((s) => s.paramBag);
  const editError = useDevelopStore((s) => s.editError);
  const [renaming, setRenaming] = React.useState<string | null>(null);
  const doubleClickWait = useDoubleClickWait();
  const t = api.i18n.useT();

  if (editError) return <Note>{t("This photo's edit couldn't be read.")}</Note>;
  if (!photoId) return <Note>{t("No photo open")}</Note>;
  if (status === "unreadable") {
    return <Note>{t("This photo's snapshots couldn't be read. Snapshots kept by a newer version of Snapshots need that version.")}</Note>;
  }

  const shown = { params, paramBag };
  const describe = (key: string) => api.params.get(key);
  const { Button, List } = api.ui;
  return (
    <div className="snapshots-panel">
      <Button variant="secondary" full disabled={status !== "ready"} onClick={take} title={t("Keep the edit shown as a snapshot, to come back to it later")}>
        {t("+ Snapshot")}
      </Button>
      {status === "ready" && snapshots.length === 0 && <Note>{t("No snapshots yet")}</Note>}
      {snapshots.length > 0 && (
        <div className={LIST_CLASS}>
          <List ariaLabel={t("Snapshots")}>
            {snapshots.map((snapshot) => {
              const changes = diffEdits(shown, snapshot);
              return (
                <SnapshotRow
                  key={snapshot.id}
                  snapshot={snapshot}
                  current={changes.length === 0}
                  previewing={previewing === snapshot.id}
                  compared={canCompare ? compared === snapshot.id : null}
                  detail={changeCount(changes, t)}
                  title={describeSnapshot(takenFormat.format(snapshot.taken), changes, describe, t)}
                  renaming={renaming === snapshot.id}
                  onRenamingChange={(open) => setRenaming(open ? snapshot.id : null)}
                  doubleClickWait={doubleClickWait}
                />
              );
            })}
          </List>
        </div>
      )}
    </div>
  );
}

function Note({ children }: { children: string }) {
  const { Text } = api.ui;
  return (
    <div className={NOTE_CLASS}>
      <Text tone="muted" size="xs">
        {children}
      </Text>
    </div>
  );
}

interface SnapshotRowProps {
  snapshot: Snapshot;
  /** The snapshot is the edit shown. */
  current: boolean;
  previewing: boolean;
  /** Whether a compare tool shows it as Before; null with no compare tool there. */
  compared: boolean | null;
  detail: string;
  title: string;
  renaming: boolean;
  onRenamingChange(renaming: boolean): void;
  /** How long a mouse click waits for a second one; null when a double-click doesn't rename. */
  doubleClickWait: number | null;
}

/** A click puts the snapshot back; held past HOLD_MS, the press previews it
 *  instead until it is let go. While a double-click renames, a mouse click
 *  waits doubleClickWait for a second one, so renaming never puts it back; a
 *  keyboard press (detail 0) can't be a double-click and puts it back at once. */
function SnapshotRow({
  snapshot,
  current,
  previewing,
  compared,
  detail,
  title,
  renaming,
  onRenamingChange,
  doubleClickWait,
}: SnapshotRowProps) {
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = React.useRef(false);
  const pending = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const dropPending = () => {
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = null;
  };

  const letGo = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    if (held.current) preview(null);
  };
  React.useEffect(
    () => () => {
      letGo();
      dropPending();
    },
    [],
  );

  const t = api.i18n.useT();
  const name = { name: snapshot.name };
  const actions: ListRowAction[] = [
    { label: t("Rename “{name}”", name), icon: "✎", title: t("Rename"), onClick: () => onRenamingChange(true) },
    { label: t("Delete “{name}”", name), icon: "✕", title: t("Delete"), danger: true, onClick: () => remove(snapshot.id) },
  ];
  if (compared !== null) {
    actions.unshift({
      label: t("Compare with “{name}”", name),
      icon: "⇆",
      title: t("Compare the edit shown with this snapshot"),
      pressed: compared,
      onClick: () => toggleCompare(snapshot.id),
    });
  }

  const { ListRow } = api.ui;
  return (
    <ListRow
      label={snapshot.name}
      detail={detail}
      current={current}
      className={ROW_CLASS}
      data-previewing={previewing ? "" : undefined}
      title={title}
      actions={actions}
      onRename={(name) => rename(snapshot.id, name)}
      renaming={renaming}
      onRenamingChange={onRenamingChange}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        held.current = false;
        timer.current = setTimeout(() => {
          timer.current = null;
          held.current = true;
          preview(snapshot.id);
        }, HOLD_MS);
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onPointerLeave={letGo}
      onClick={(e) => {
        if (held.current) {
          held.current = false;
          return;
        }
        dropPending();
        if (e.detail >= 2) return;
        if (e.detail === 0 || doubleClickWait === null) {
          void restore(snapshot.id);
          return;
        }
        pending.current = setTimeout(() => {
          pending.current = null;
          void restore(snapshot.id);
        }, doubleClickWait);
      }}
      onDoubleClick={(e) => {
        dropPending();
        if (doubleClickWait === null) e.preventDefault();
      }}
    />
  );
}
