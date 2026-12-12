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
var o = { "{count} changes": {
	one: "{count} change",
	other: "{count} changes"
} }, s = new Intl.PluralRules("en"), c = (e, t) => {
	let n = o[e], r = t?.count;
	return (n && typeof r == "number" ? n[s.select(r)] ?? n.other : e).replace(/\{(\w+)\}/g, (e, n) => t?.[n] === void 0 ? e : String(t[n]));
}, l = 12, u = /* @__PURE__ */ new Set([
	"hsl",
	"nr",
	"wb",
	"ev",
	"lut",
	"rgb",
	"ca"
]);
function d(e) {
	let t = e.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[\s_-]+/).filter(Boolean).map((e) => u.has(e.toLowerCase()) ? e.toUpperCase() : e.toLowerCase()).map((e) => e.replace(/^colo(?=r)/, "colou")).join(" ");
	return t.charAt(0).toUpperCase() + t.slice(1);
}
function f(e, t) {
	if (e.kind === "param") return d(e.key);
	let n = t(e.key);
	if (!n) return d(e.key.slice(e.key.lastIndexOf(".") + 1));
	let r = n.label ?? d(n.localKey);
	return r.startsWith(n.stageName) ? r : `${n.stageName} › ${r}`;
}
function p(e, t) {
	if (e.kind === "param") return [e.before, e.after];
	let n = t(e.key)?.default;
	return [e.before ?? n, e.after ?? n];
}
function m(e, t) {
	return e == null ? "—" : typeof e == "number" ? String(Math.round(e * 100) / 100) : typeof e == "boolean" ? t(e ? "On" : "Off") : typeof e == "string" && e.length <= 24 ? e : null;
}
var h = {
	added: ["Mask added", "Mask “{name}” added"],
	removed: ["Mask removed", "Mask “{name}” removed"],
	edited: ["Mask edited", "Mask “{name}” edited"]
};
function g(e, t, n = c) {
	if (e.kind === "mask") {
		let [t, r] = h[e.change];
		return e.name ? n(r, { name: e.name }) : n(t);
	}
	let r = f(e, t), [i, a] = p(e, t).map((e) => m(e, n));
	return i === null || a === null ? n("{name} edited", { name: r }) : n("{name}: {before} → {after}", {
		name: r,
		before: i,
		after: a
	});
}
function _(e, t = c) {
	return e.length === 0 ? "" : t("{count} changes", { count: e.length });
}
function ee(e, t, n, r = c) {
	let i = r("Taken {date}", { date: e });
	if (t.length === 0) return `${i}\n${r("The edit shown")}`;
	let a = t.slice(0, l).map((e) => g(e, n, r));
	return t.length > l && a.push(r("and {count} more", { count: t.length - l })), [i, ...a].join("\n");
}
//#endregion
//#region src/rt.ts
var v, y;
function b(e) {
	y = e, v = e.react;
}
//#endregion
//#region src/snapshots.ts
var x = "snapshots", S = 1, C = "Snapshot ";
function te(e, t, n, r) {
	let { params: i, paramBag: a = {} } = JSON.parse(JSON.stringify(e));
	return {
		id: n,
		name: t,
		taken: r,
		params: i,
		paramBag: a
	};
}
function ne(e) {
	let t = e.map((e) => e.name.startsWith(C) ? Number(e.name.slice(9)) : 0).filter((e) => Number.isInteger(e) && e > 0);
	return `${C}${Math.max(0, ...t) + 1}`;
}
function w(e) {
	return new TextEncoder().encode(JSON.stringify({
		format: S,
		snapshots: e
	}));
}
function T(e) {
	if (!e || e.length === 0) return [];
	let t;
	try {
		t = JSON.parse(new TextDecoder().decode(e));
	} catch {
		return null;
	}
	return !D(t) || t.format !== S || !Array.isArray(t.snapshots) ? null : t.snapshots.filter(re);
}
function E(e, t, n) {
	let r = { ...e.paramBag };
	for (let e of Object.keys(t)) {
		if (e in r) continue;
		let t = n(e)?.default;
		t !== void 0 && (r[e] = t);
	}
	return r;
}
function D(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function re(e) {
	return D(e) && typeof e.id == "string" && typeof e.name == "string" && Number.isFinite(e.taken) && D(e.params) && D(e.paramBag);
}
//#endregion
//#region src/store.ts
var ie = {
	photoId: null,
	snapshots: [],
	status: "idle",
	canCompare: !1,
	reference: null,
	previewing: null
}, O = null, k = null;
function A() {
	if (!O) throw Error("[snapshots] store used before activate()");
	return O;
}
function j() {
	O = y.stores.create()(() => ({ ...ie }));
	let t = y.stores.useDevelopStore;
	M(t.getState().photoId);
	let n = t.subscribe((e, t) => {
		e.photoId !== t.photoId && M(e.photoId);
	}), r = y.variables.subscribe(e, (e) => {
		A().setState({
			canCompare: !0,
			reference: e.value
		});
	});
	return () => {
		n(), r(), L(null), z();
	};
}
function M(e) {
	z();
	let t = A();
	t.setState({
		photoId: e,
		snapshots: [],
		status: e ? "loading" : "idle",
		previewing: null
	}), e && y.develop.getPhotoData(x).then((n) => {
		if (t.getState().photoId !== e) return;
		let r = T(n);
		t.setState(r ? {
			snapshots: r,
			status: "ready"
		} : { status: "unreadable" });
	}, () => {
		t.getState().photoId === e && t.setState({ status: "unreadable" });
	});
}
function N(e) {
	let t = A(), { photoId: n, status: r } = t.getState();
	return r !== "ready" || !n || y.stores.useDevelopStore.getState().photoId !== n ? !1 : (t.setState({ snapshots: e }), y.develop.putPhotoData(x, e.length > 0 ? w(e) : null), !0);
}
var P = (e) => A().getState().snapshots.find((t) => t.id === e);
function F() {
	let { params: e, paramBag: t, editError: n } = y.stores.useDevelopStore.getState();
	if (n) return;
	let { snapshots: r } = A().getState();
	N([...r, te({
		params: e,
		paramBag: t
	}, ne(r), crypto.randomUUID(), Date.now())]);
}
function ae(e, t) {
	let n = t.trim(), r = P(e);
	if (!r || !n || n === r.name) return;
	let i = {
		...r,
		name: n
	};
	N(A().getState().snapshots.map((t) => t.id === e ? i : t)) && R(e, (e) => ({
		...e,
		label: n
	}));
}
function oe(e) {
	N(A().getState().snapshots.filter((t) => t.id !== e)) && (A().getState().previewing === e && L(null), R(e, () => null), k?.id === e && (k = null));
}
function I(e) {
	let t = P(e);
	if (!t) return Promise.resolve();
	A().setState({ previewing: null });
	let { params: n, paramBag: r } = t;
	return y.stores.useDevelopStore.getState().restoreEdit({
		params: n,
		paramBag: r
	}, `Snapshot “${t.name}”`);
}
function L(e) {
	let t = A(), n = y.stores.useDevelopStore.getState(), r = e === null ? void 0 : P(e);
	if (r) t.setState({ previewing: r.id }), n.setPreviewParams(r.params, E(r, n.paramBag, (e) => y.params.get(e)));
	else {
		if (t.getState().previewing === null) return;
		t.setState({ previewing: null }), n.setPreviewParams(null);
	}
}
function se(e) {
	let n = P(e), { photoId: r } = A().getState();
	if (!n || !r) return;
	let i = !1;
	y.variables.update("compare.reference", (a) => {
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
	}).ok && (k = i ? {
		photoId: r,
		id: e
	} : null);
}
function R(n, r) {
	let { reference: i, photoId: a } = A().getState();
	t(i, a) === n && y.variables.update(e, (e) => e && t(e, a) === n ? r(e) : e);
}
function z() {
	let n = k;
	n && (k = null, y.variables.update(e, (e) => t(e, n.photoId) === n.id ? null : e));
}
//#endregion
//#region src/SnapshotsPanel.tsx
var B = "snapshots-panel-list", V = "snapshots-panel-row", H = "snapshots-panel-note", U = 200, W = 900, G = "doubleClickRenames", K = "doubleClickWaitMs", ce = { fields: [{
	key: G,
	label: "Double-click a snapshot to rename it",
	hint: "A click then waits a moment before putting the snapshot back. Off, a click puts it back at once; rename with ✎ or F2.",
	type: "boolean",
	default: !0
}, {
	key: K,
	label: "Double-click wait (ms)",
	hint: "How long a click waits for a second one before putting the snapshot back. Match it to the system's double-click speed.",
	type: "number",
	default: 500,
	min: U,
	max: W,
	step: 50
}] };
function le(e) {
	return `
:where(.snapshots-panel) { display: flex; flex-direction: column; gap: 0.25rem; }
:where(.${B}) { max-height: 20rem; overflow-y: auto; }
:where(.${V}) { touch-action: none; }
:where(.${V}[data-previewing]) { color: ${e.textPrimary}; background-color: ${e.surface3}; }
`;
}
var ue = new Intl.DateTimeFormat(void 0, {
	dateStyle: "medium",
	timeStyle: "short"
});
function de() {
	let { Panel: e } = y.components, t = y.i18n.useT();
	return /* @__PURE__ */ v.createElement(e, {
		id: "Snapshots",
		title: t("Snapshots")
	}, /* @__PURE__ */ v.createElement(q, null));
}
function fe() {
	let e = () => {
		if (y.settings.get("doubleClickRenames", !0) === !1) return null;
		let e = y.settings.get(K, 500);
		return typeof e != "number" || !Number.isFinite(e) ? 500 : Math.min(W, Math.max(U, e));
	}, [t, n] = v.useState(e);
	return v.useEffect(() => y.settings.onChange((t) => {
		(t === "doubleClickRenames" || t === "doubleClickWaitMs") && n(e());
	}), []), t;
}
function q() {
	let e = A(), r = e((e) => e.snapshots), i = e((e) => e.status), a = e((e) => e.photoId), o = e((e) => e.canCompare), s = e((e) => t(e.reference, e.photoId)), c = e((e) => e.previewing), l = y.stores.useDevelopStore, u = l((e) => e.params), d = l((e) => e.paramBag), f = l((e) => e.editError), [p, m] = v.useState(null), h = fe(), g = y.i18n.useT();
	if (f) return /* @__PURE__ */ v.createElement(J, null, g("This photo's edit couldn't be read."));
	if (!a) return /* @__PURE__ */ v.createElement(J, null, g("No photo open"));
	if (i === "unreadable") return /* @__PURE__ */ v.createElement(J, null, g("This photo's snapshots couldn't be read. Snapshots kept by a newer version of Snapshots need that version."));
	let b = {
		params: u,
		paramBag: d
	}, x = (e) => y.params.get(e), { Button: S, List: C } = y.ui;
	return /* @__PURE__ */ v.createElement("div", { className: "snapshots-panel" }, /* @__PURE__ */ v.createElement(S, {
		variant: "secondary",
		full: !0,
		disabled: i !== "ready",
		onClick: F,
		title: g("Keep the edit shown as a snapshot, to come back to it later")
	}, g("+ Snapshot")), i === "ready" && r.length === 0 && /* @__PURE__ */ v.createElement(J, null, g("No snapshots yet")), r.length > 0 && /* @__PURE__ */ v.createElement("div", { className: "snapshots-panel-list" }, /* @__PURE__ */ v.createElement(C, { ariaLabel: g("Snapshots") }, r.map((e) => {
		let t = n(b, e);
		return /* @__PURE__ */ v.createElement(pe, {
			key: e.id,
			snapshot: e,
			current: t.length === 0,
			previewing: c === e.id,
			compared: o ? s === e.id : null,
			detail: _(t, g),
			title: ee(ue.format(e.taken), t, x, g),
			renaming: p === e.id,
			onRenamingChange: (t) => m(t ? e.id : null),
			doubleClickWait: h
		});
	}))));
}
function J({ children: e }) {
	let { Text: t } = y.ui;
	return /* @__PURE__ */ v.createElement("div", { className: H }, /* @__PURE__ */ v.createElement(t, {
		tone: "muted",
		size: "xs"
	}, e));
}
function pe({ snapshot: e, current: t, previewing: n, compared: r, detail: i, title: a, renaming: o, onRenamingChange: s, doubleClickWait: c }) {
	let l = v.useRef(null), u = v.useRef(!1), d = v.useRef(null), f = () => {
		d.current !== null && clearTimeout(d.current), d.current = null;
	}, p = () => {
		l.current !== null && clearTimeout(l.current), l.current = null, u.current && L(null);
	};
	v.useEffect(() => () => {
		p(), f();
	}, []);
	let m = y.i18n.useT(), h = { name: e.name }, g = [{
		label: m("Rename “{name}”", h),
		icon: "✎",
		title: m("Rename"),
		onClick: () => s(!0)
	}, {
		label: m("Delete “{name}”", h),
		icon: "✕",
		title: m("Delete"),
		danger: !0,
		onClick: () => oe(e.id)
	}];
	r !== null && g.unshift({
		label: m("Compare with “{name}”", h),
		icon: "⇆",
		title: m("Compare the edit shown with this snapshot"),
		pressed: r,
		onClick: () => se(e.id)
	});
	let { ListRow: _ } = y.ui;
	return /* @__PURE__ */ v.createElement(_, {
		label: e.name,
		detail: i,
		current: t,
		className: V,
		"data-previewing": n ? "" : void 0,
		title: a,
		actions: g,
		onRename: (t) => ae(e.id, t),
		renaming: o,
		onRenamingChange: s,
		onPointerDown: (t) => {
			t.button === 0 && (u.current = !1, l.current = setTimeout(() => {
				l.current = null, u.current = !0, L(e.id);
			}, 250));
		},
		onPointerUp: p,
		onPointerCancel: p,
		onPointerLeave: p,
		onClick: (t) => {
			u.current ? u.current = !1 : (f(), !(t.detail >= 2) && (t.detail === 0 || c === null ? I(e.id) : d.current = setTimeout(() => {
				d.current = null, I(e.id);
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
function me(e) {
	b(e), $ = j(), e.registerStylesheet({
		id: Z,
		css: le(e.ui.tokens)
	}), e.registerSettings(ce), e.registerPanel({
		id: X,
		title: "Snapshots",
		component: de,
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
			e.navigation.current() === "develop" && F();
		}
	});
}
function he() {
	$?.(), $ = null;
}
//#endregion
export { Y as EXTENSION_ID, X as PANEL_ID, Z as STYLESHEET_ID, Q as TAKE_ACTION, me as activate, he as deactivate };

//# sourceMappingURL=index.js.map