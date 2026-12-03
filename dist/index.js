//#region src/compare.ts
var e = "compare.reference";
function t(e, t) {
	return e && e.source === "snapshots" && e.photoId === t ? e.id : null;
}
//#endregion
//#region src/diff.ts
function n(e, t) {
	let { masks: n = [], ...a } = e.params, { masks: o = [], ...s } = t.params;
	return [
		...r("param", a, s),
		...i(n, o),
		...r("bag", e.paramBag ?? {}, t.paramBag ?? {})
	];
}
function r(e, t, n) {
	return [.../* @__PURE__ */ new Set([...Object.keys(n), ...Object.keys(t)])].filter((e) => !a(t[e], n[e])).map((r) => ({
		kind: e,
		key: r,
		before: t[r],
		after: n[r]
	}));
}
function i(e, t) {
	let n = new Map(e.map((e) => [e.id, e])), r = new Set(t.map((e) => e.id)), i = [];
	for (let e of t) {
		let t = n.get(e.id);
		t ? a(t, e) || i.push({
			kind: "mask",
			id: e.id,
			name: e.name,
			change: "edited"
		}) : i.push({
			kind: "mask",
			id: e.id,
			name: e.name,
			change: "added"
		});
	}
	for (let t of e) r.has(t.id) || i.push({
		kind: "mask",
		id: t.id,
		name: t.name,
		change: "removed"
	});
	return i;
}
function a(e, t) {
	if (e === t || Number.isNaN(e) && Number.isNaN(t)) return !0;
	if (typeof e != "object" || typeof t != "object" || e === null || t === null || Array.isArray(e) !== Array.isArray(t)) return !1;
	let n = Object.entries(e).filter(([, e]) => e !== void 0), r = new Map(Object.entries(t).filter(([, e]) => e !== void 0));
	return n.length === r.size && n.every(([e, t]) => r.has(e) && a(t, r.get(e)));
}
//#endregion
//#region src/format.ts
var o = /* @__PURE__ */ new Set([
	"hsl",
	"nr",
	"wb",
	"ev",
	"lut",
	"rgb",
	"ca"
]);
function s(e) {
	let t = e.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map((e) => o.has(e.toLowerCase()) ? e.toUpperCase() : e.toLowerCase()).map((e) => e.replace(/^colo(?=r)/, "colou")).join(" ");
	return t.charAt(0).toUpperCase() + t.slice(1);
}
function c(e, t) {
	if (e.kind === "param") return s(e.key);
	let n = t(e.key);
	if (!n) return s(e.key.slice(e.key.lastIndexOf(".") + 1));
	let r = n.label ?? s(n.localKey);
	return r.startsWith(n.stageName) ? r : `${n.stageName} › ${r}`;
}
function l(e, t) {
	if (e.kind === "param") return [e.before, e.after];
	let n = t(e.key)?.default;
	return [e.before ?? n, e.after ?? n];
}
function u(e) {
	return e == null ? "—" : typeof e == "number" ? String(Math.round(e * 100) / 100) : typeof e == "boolean" ? e ? "On" : "Off" : typeof e == "string" && e.length <= 24 ? e : null;
}
function d(e, t) {
	if (e.kind === "mask") return `${e.name ? `Mask “${e.name}”` : "Mask"} ${e.change}`;
	let n = c(e, t), [r, i] = l(e, t).map(u);
	return r === null || i === null ? `${n} edited` : `${n}: ${r} → ${i}`;
}
function f(e) {
	return e.length === 0 ? "" : e.length === 1 ? "1 change" : `${e.length} changes`;
}
function p(e, t, n) {
	if (t.length === 0) return `Taken ${e}\nThe edit shown`;
	let r = t.slice(0, 12).map((e) => d(e, n));
	return t.length > 12 && r.push(`and ${t.length - 12} more`), [`Taken ${e}`, ...r].join("\n");
}
//#endregion
//#region src/rt.ts
var m, h;
function g(e) {
	h = e, m = e.react;
}
//#endregion
//#region src/snapshots.ts
var _ = "snapshots", v = 1, y = "Snapshot ";
function b(e, t, n, r) {
	let { params: i, paramBag: a = {} } = JSON.parse(JSON.stringify(e));
	return {
		id: n,
		name: t,
		taken: r,
		params: i,
		paramBag: a
	};
}
function x(e) {
	let t = e.map((e) => e.name.startsWith(y) ? Number(e.name.slice(9)) : 0).filter((e) => Number.isInteger(e) && e > 0);
	return `${y}${Math.max(0, ...t) + 1}`;
}
function S(e) {
	return new TextEncoder().encode(JSON.stringify({
		format: v,
		snapshots: e
	}));
}
function C(e) {
	if (!e || e.length === 0) return [];
	let t;
	try {
		t = JSON.parse(new TextDecoder().decode(e));
	} catch {
		return null;
	}
	return !T(t) || t.format !== v || !Array.isArray(t.snapshots) ? null : t.snapshots.filter(ee);
}
function w(e, t, n) {
	let r = { ...e.paramBag };
	for (let e of Object.keys(t)) {
		if (e in r) continue;
		let t = n(e)?.default;
		t !== void 0 && (r[e] = t);
	}
	return r;
}
function T(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function ee(e) {
	return T(e) && typeof e.id == "string" && typeof e.name == "string" && Number.isFinite(e.taken) && T(e.params) && T(e.paramBag);
}
//#endregion
//#region src/store.ts
var te = {
	photoId: null,
	snapshots: [],
	status: "idle",
	canCompare: !1,
	reference: null,
	previewing: null
}, E = null, D = null;
function O() {
	if (!E) throw Error("[snapshots] store used before activate()");
	return E;
}
function ne() {
	E = h.stores.create()(() => ({ ...te }));
	let t = h.stores.useDevelopStore;
	k(t.getState().photoId);
	let n = t.subscribe((e, t) => {
		e.photoId !== t.photoId && k(e.photoId);
	}), r = h.variables.subscribe(e, (e) => {
		O().setState({
			canCompare: !0,
			reference: e.value
		});
	});
	return () => {
		n(), r(), F(null), R();
	};
}
function k(e) {
	R();
	let t = O();
	t.setState({
		photoId: e,
		snapshots: [],
		status: e ? "loading" : "idle",
		previewing: null
	}), e && h.develop.getPhotoData(_).then((n) => {
		if (t.getState().photoId !== e) return;
		let r = C(n);
		t.setState(r ? {
			snapshots: r,
			status: "ready"
		} : { status: "unreadable" });
	}, () => {
		t.getState().photoId === e && t.setState({ status: "unreadable" });
	});
}
function A(e) {
	let t = O(), { photoId: n, status: r } = t.getState();
	return r !== "ready" || !n || h.stores.useDevelopStore.getState().photoId !== n ? !1 : (t.setState({ snapshots: e }), h.develop.putPhotoData(_, e.length > 0 ? S(e) : null), !0);
}
var j = (e) => O().getState().snapshots.find((t) => t.id === e);
function M() {
	let { params: e, paramBag: t, editError: n } = h.stores.useDevelopStore.getState();
	if (n) return;
	let { snapshots: r } = O().getState();
	A([...r, b({
		params: e,
		paramBag: t
	}, x(r), crypto.randomUUID(), Date.now())]);
}
function re(e, t) {
	let n = t.trim(), r = j(e);
	if (!r || !n || n === r.name) return;
	let i = {
		...r,
		name: n
	};
	A(O().getState().snapshots.map((t) => t.id === e ? i : t)) && L(e, (e) => ({
		...e,
		label: n
	}));
}
function N(e) {
	A(O().getState().snapshots.filter((t) => t.id !== e)) && (O().getState().previewing === e && F(null), L(e, () => null), D?.id === e && (D = null));
}
function P(e) {
	let t = j(e);
	if (!t) return Promise.resolve();
	O().setState({ previewing: null });
	let { params: n, paramBag: r } = t;
	return h.stores.useDevelopStore.getState().restoreEdit({
		params: n,
		paramBag: r
	}, `Snapshot “${t.name}”`);
}
function F(e) {
	let t = O(), n = h.stores.useDevelopStore.getState(), r = e === null ? void 0 : j(e);
	if (r) t.setState({ previewing: r.id }), n.setPreviewParams(r.params, w(r, n.paramBag, (e) => h.params.get(e)));
	else {
		if (t.getState().previewing === null) return;
		t.setState({ previewing: null }), n.setPreviewParams(null);
	}
}
function I(e) {
	let n = j(e), { photoId: r } = O().getState();
	if (!n || !r) return;
	let i = !1;
	h.variables.update("compare.reference", (a) => {
		if (i = t(a, r) !== e, !i) return null;
		let { params: o, paramBag: s } = n;
		return {
			photoId: r,
			source: "snapshots",
			id: e,
			label: n.name,
			params: o,
			paramBag: s
		};
	}).ok && (D = i ? {
		photoId: r,
		id: e
	} : null);
}
function L(n, r) {
	let { reference: i, photoId: a } = O().getState();
	t(i, a) === n && h.variables.update(e, (e) => e && t(e, a) === n ? r(e) : e);
}
function R() {
	let n = D;
	n && (D = null, h.variables.update(e, (e) => t(e, n.photoId) === n.id ? null : e));
}
//#endregion
//#region src/SnapshotsPanel.tsx
var ie = "snapshots-panel-list", z = "snapshots-panel-row", ae = "snapshots-panel-note", B = 200, V = 900, H = "doubleClickRenames", U = "doubleClickWaitMs", W = { fields: [{
	key: H,
	label: "Double-click a snapshot to rename it",
	hint: "A click then waits a moment before putting the snapshot back. Off, a click puts it back at once; rename with ✎ or F2.",
	type: "boolean",
	default: !0
}, {
	key: U,
	label: "Double-click wait (ms)",
	hint: "How long a click waits for a second one before putting the snapshot back. Match it to the system's double-click speed.",
	type: "number",
	default: 500,
	min: B,
	max: V,
	step: 50
}] };
function G(e) {
	return `
:where(.snapshots-panel) { display: flex; flex-direction: column; gap: 0.25rem; }
:where(.${ie}) { max-height: 20rem; overflow-y: auto; }
:where(.${z}) { touch-action: none; }
:where(.${z}[data-previewing]) { color: ${e.textPrimary}; background-color: ${e.surface3}; }
`;
}
var K = new Intl.DateTimeFormat(void 0, {
	dateStyle: "medium",
	timeStyle: "short"
});
function q() {
	let { Panel: e } = h.components;
	return /* @__PURE__ */ m.createElement(e, { title: "Snapshots" }, /* @__PURE__ */ m.createElement(se, null));
}
function oe() {
	let e = () => {
		if (h.settings.get("doubleClickRenames", !0) === !1) return null;
		let e = h.settings.get(U, 500);
		return typeof e != "number" || !Number.isFinite(e) ? 500 : Math.min(V, Math.max(B, e));
	}, [t, n] = m.useState(e);
	return m.useEffect(() => h.settings.onChange((t) => {
		(t === "doubleClickRenames" || t === "doubleClickWaitMs") && n(e());
	}), []), t;
}
function se() {
	let e = O(), r = e((e) => e.snapshots), i = e((e) => e.status), a = e((e) => e.photoId), o = e((e) => e.canCompare), s = e((e) => t(e.reference, e.photoId)), c = e((e) => e.previewing), l = h.stores.useDevelopStore, u = l((e) => e.params), d = l((e) => e.paramBag), g = l((e) => e.editError), [_, v] = m.useState(null), y = oe();
	if (g) return /* @__PURE__ */ m.createElement(J, null, "This photo's edit couldn't be read.");
	if (!a) return /* @__PURE__ */ m.createElement(J, null, "No photo open");
	if (i === "unreadable") return /* @__PURE__ */ m.createElement(J, null, "This photo's snapshots couldn't be read. Snapshots kept by a newer version of Snapshots need that version.");
	let b = {
		params: u,
		paramBag: d
	}, x = (e) => h.params.get(e), { Button: S, List: C } = h.ui;
	return /* @__PURE__ */ m.createElement("div", { className: "snapshots-panel" }, /* @__PURE__ */ m.createElement(S, {
		variant: "secondary",
		full: !0,
		disabled: i !== "ready",
		onClick: M,
		title: "Keep the edit shown as a snapshot, to come back to it later"
	}, "+ Snapshot"), i === "ready" && r.length === 0 && /* @__PURE__ */ m.createElement(J, null, "No snapshots yet"), r.length > 0 && /* @__PURE__ */ m.createElement("div", { className: "snapshots-panel-list" }, /* @__PURE__ */ m.createElement(C, { ariaLabel: "Snapshots" }, r.map((e) => {
		let t = n(b, e);
		return /* @__PURE__ */ m.createElement(ce, {
			key: e.id,
			snapshot: e,
			current: t.length === 0,
			previewing: c === e.id,
			compared: o ? s === e.id : null,
			detail: f(t),
			title: p(K.format(e.taken), t, x),
			renaming: _ === e.id,
			onRenamingChange: (t) => v(t ? e.id : null),
			doubleClickWait: y
		});
	}))));
}
function J({ children: e }) {
	let { Text: t } = h.ui;
	return /* @__PURE__ */ m.createElement("div", { className: ae }, /* @__PURE__ */ m.createElement(t, {
		tone: "muted",
		size: "xs"
	}, e));
}
function ce({ snapshot: e, current: t, previewing: n, compared: r, detail: i, title: a, renaming: o, onRenamingChange: s, doubleClickWait: c }) {
	let l = m.useRef(null), u = m.useRef(!1), d = m.useRef(null), f = () => {
		d.current !== null && clearTimeout(d.current), d.current = null;
	}, p = () => {
		l.current !== null && clearTimeout(l.current), l.current = null, u.current && F(null);
	};
	m.useEffect(() => () => {
		p(), f();
	}, []);
	let g = [{
		label: `Rename “${e.name}”`,
		icon: "✎",
		title: "Rename",
		onClick: () => s(!0)
	}, {
		label: `Delete “${e.name}”`,
		icon: "✕",
		title: "Delete",
		danger: !0,
		onClick: () => N(e.id)
	}];
	r !== null && g.unshift({
		label: `Compare with “${e.name}”`,
		icon: "⇆",
		title: "Compare the edit shown with this snapshot",
		pressed: r,
		onClick: () => I(e.id)
	});
	let { ListRow: _ } = h.ui;
	return /* @__PURE__ */ m.createElement(_, {
		label: e.name,
		detail: i,
		current: t,
		className: z,
		"data-previewing": n ? "" : void 0,
		title: a,
		actions: g,
		onRename: (t) => re(e.id, t),
		renaming: o,
		onRenamingChange: s,
		onPointerDown: (t) => {
			t.button === 0 && (u.current = !1, l.current = setTimeout(() => {
				l.current = null, u.current = !0, F(e.id);
			}, 250));
		},
		onPointerUp: p,
		onPointerCancel: p,
		onPointerLeave: p,
		onClick: (t) => {
			u.current ? u.current = !1 : (f(), !(t.detail >= 2) && (t.detail === 0 || c === null ? P(e.id) : d.current = setTimeout(() => {
				d.current = null, P(e.id);
			}, c)));
		},
		onDoubleClick: (e) => {
			f(), c === null && e.preventDefault();
		}
	});
}
//#endregion
//#region src/index.tsx
var Y = "snapshots", X = `${Y}.panel`, Z = `${Y}.styles`, Q = `${Y}.take`, $ = null;
function le(e) {
	g(e), $ = ne(), e.registerStylesheet({
		id: Z,
		css: G(e.ui.tokens)
	}), e.registerSettings(W), e.registerPanel({
		id: X,
		title: "Snapshots",
		component: q,
		defaultDock: {
			module: "develop",
			direction: "left",
			order: 4,
			width: 240,
			height: 200
		},
		modules: ["develop"]
	}), e.registerKeybinding({
		id: Q,
		label: "Take snapshot",
		category: "Develop",
		defaultCombo: "Ctrl+N",
		handler: () => {
			e.navigation.current() === "develop" && M();
		}
	});
}
function ue() {
	$?.(), $ = null;
}
//#endregion
export { Y as EXTENSION_ID, X as PANEL_ID, Z as STYLESHEET_ID, Q as TAKE_ACTION, le as activate, ue as deactivate };

//# sourceMappingURL=index.js.map