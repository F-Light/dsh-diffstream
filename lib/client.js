window.__ModuleLoader__.load({
	id: "@f-light/dsh-diffstream",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		//#region src/client/index.js
		/** dsh-diffstream browser bundle: tool-card inline diffs with a
		 * streaming reveal animation, plus a per-turn change summary card. */
		const React = require("react");

		const inject = ["slots", "timer"];

		function apply(ctx) {
			const slots = ctx.get("slots");
			if (slots === undefined) return;
			const timer = ctx.get("timer");
			if (timer === undefined) return;

			// ---------- styles ----------
			const CSS = `
.ds-diff-card{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:12px;line-height:1.5;background:#fff;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden;margin-top:6px}
.ds-diff-head{display:flex;align-items:center;justify-content:space-between;padding:4px 10px;background:#f9fafb;border-bottom:1px solid #e5e7eb;font-size:11px;color:#6b7280;font-family:inherit}
.ds-diff-body{overflow-x:auto;max-height:480px;overflow-y:auto}
.ds-diff-line{display:flex;white-space:pre;padding:0 10px;min-height:20px;align-items:center}
.ds-diff-line .ds-ln{width:34px;flex:none;text-align:right;margin-right:10px;color:#9ca3af;user-select:none;font-size:11px}
.ds-diff-line .ds-sig{width:14px;flex:none;user-select:none;font-weight:700}
.ds-diff-line.ds-add{background:#f0fdf4;color:#166534}
.ds-diff-line.ds-add .ds-sig{color:#16a34a}
.ds-diff-line.ds-del{background:#fef2f2;color:#991b1b}
.ds-diff-line.ds-del .ds-sig{color:#dc2626}
.ds-diff-line.ds-ctx{color:#374151}
.ds-diff-hunk{background:#eff6ff;color:#1d4ed8;padding:2px 10px;font-size:11px}
.ds-diff-trunc{background:#f9fafb;color:#6b7280;text-align:center;padding:4px;font-size:11px;cursor:pointer;border-top:1px solid #e5e7eb}
.ds-diff-trunc:hover{background:#f3f4f6}
.ds-diff-binary{color:#6b7280;padding:8px 10px;font-size:11px}
.ds-sum{font-size:12px}
.ds-sum-wrap{border:1px solid #e5e7eb;border-radius:10px;overflow:hidden}
.ds-sum-head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;background:linear-gradient(135deg,#eef2ff,#f5f3ff);border-bottom:1px solid #e0e7ff;font-weight:600;color:#312e81;cursor:pointer}
.ds-sum-head:hover{background:linear-gradient(135deg,#e0e7ff,#ede9fe)}
.ds-sum-badge{background:#4f46e5;color:#fff;border-radius:10px;padding:0 8px;font-size:11px;font-weight:600}
.ds-sum-row{display:flex;align-items:center;gap:8px;padding:6px 12px;border-top:1px solid #f3f4f6;cursor:pointer;background:#fff}
.ds-sum-row:hover{background:#f9fafb}
.ds-sum-name{flex:1;font-family:ui-monospace,Consolas,monospace;font-size:12px;color:#111827;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ds-sum-status{font-size:10px;padding:0 6px;border-radius:8px;background:#f3f4f6;color:#6b7280}
.ds-sum-status.new{background:#f0fdf4;color:#16a34a}
.ds-sum-status.del{background:#fef2f2;color:#dc2626}
.ds-sum-status.mod{background:#eff6ff;color:#2563eb}
.ds-sum-stats{font-size:11px;font-family:ui-monospace,Consolas,monospace}
.ds-sum-stats .p{color:#16a34a;font-weight:700}
.ds-sum-stats .m{color:#dc2626;font-weight:700}
.ds-sum-twist{color:#9ca3af;font-size:10px;transition:transform .15s}
.ds-sum-twist.open{transform:rotate(90deg)}
.ds-sum-empty{color:#6b7280;padding:8px 12px;font-size:12px;border:1px solid #e5e7eb;border-radius:8px;background:#fff}
`;
			ctx.effect(() => {
				if (typeof document === "undefined") return () => {};
				const tag = document.createElement("style");
				tag.dataset.plugin = "@f-light/dsh-diffstream";
				tag.textContent = CSS;
				document.head.append(tag);
				return () => { tag.remove(); };
			}, "diffstream: styles");

			// ---------- diff engine ----------
			function diffLines(oldText, newText) {
				const a = String(oldText ?? "").split("\n");
				const b = String(newText ?? "").split("\n");
				const n = a.length, m = b.length;
				const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
				for (let i = n - 1; i >= 0; i--) {
					for (let j = m - 1; j >= 0; j--) {
						dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
					}
				}
				const lines = [];
				let i = 0, j = 0, oldLn = 1, newLn = 1;
				while (i < n && j < m) {
					if (a[i] === b[j]) {
						lines.push({ type: "ctx", text: a[i], oldLn: oldLn++, newLn: newLn++ });
						i++; j++;
					} else if (dp[i + 1][j] >= dp[i][j + 1]) {
						lines.push({ type: "del", text: a[i], oldLn: oldLn++, newLn: null });
						i++;
					} else {
						lines.push({ type: "add", text: b[j], oldLn: null, newLn: newLn++ });
						j++;
					}
				}
				while (i < n) { lines.push({ type: "del", text: a[i], oldLn: oldLn++, newLn: null }); i++; }
				while (j < m) { lines.push({ type: "add", text: b[j], oldLn: null, newLn: newLn++ }); j++; }
				return lines;
			}

			function linesForWrite(content) {
				return String(content ?? "").split("\n").map((t, idx) => ({ type: "add", text: t, oldLn: null, newLn: idx + 1 }));
			}

			// ---------- tool card component ----------
			const playedIds = new Set();
			function ToolCard(props) {
				const { callId, block } = props;
				const isSettled = block && block.kind === "tool-result";
				const isError = isSettled && block.isError;
				const args = (() => {
					try {
						const raw = isSettled ? (block.call ? block.call.argsRaw : null) : block.argsRaw;
						return raw ? JSON.parse(raw) : null;
					} catch (e) { return null; }
				})();
				const filePath = args ? (args.file_path ?? "") : "";
				const diffLinesData = React.useMemo(() => {
					if (!args) return [];
					if (props.toolName === "write") return linesForWrite(args.content);
					return diffLines(args.old_string, args.new_string);
				}, [args, props.toolName]);

				const [visible, setVisible] = React.useState(diffLinesData.length);
				const [speed, setSpeed] = React.useState(1);
				const speedRef = React.useRef(1);
				speedRef.current = speed;
				const [expanded, setExpanded] = React.useState(false);
				const shown = expanded ? diffLinesData.length : Math.min(visible, 200);
				const truncated = diffLinesData.length > 200 && !expanded;

				// Auto-scroll: follow the newest line while the reveal animation
				// plays; pause following while the user scrolls up manually.
				const bodyRef = React.useRef(null);
				const userScrolledUp = React.useRef(false);
				React.useEffect(() => {
					const el = bodyRef.current;
					if (el && !userScrolledUp.current && !expanded) {
						el.scrollTop = el.scrollHeight;
					}
				}, [visible, shown, expanded]);

				React.useEffect(() => {
					if (!isSettled || isError) return;
					if (playedIds.has(callId)) return;
					if (diffLinesData.length === 0) { playedIds.add(callId); return; }
					playedIds.add(callId);
					setVisible(0);
					const disposer = timer.interval(() => {
						setVisible((v) => {
							const next = v + speedRef.current;
							if (next >= diffLinesData.length) { disposer(); return diffLinesData.length; }
							return next;
						});
					}, 50);
					return disposer;
				}, [callId, isSettled, isError, diffLinesData.length]);

				return React.createElement("div", { className: "ds-diff-card" },
					React.createElement("div", { className: "ds-diff-head" },
						React.createElement("span", null,
							(props.toolName === "write" ? "📝 write" : "✏️ edit"),
							" ", React.createElement("strong", null, filePath || "(unknown file)")),
						React.createElement("span", null, isSettled
							? (isError ? "失败 ✗" : "成功 ✓")
							: "执行中…")),
					React.createElement("div", {
						className: "ds-diff-body",
						ref: bodyRef,
						onScroll: (e) => {
							const el = e.currentTarget;
							const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
							if (nearBottom) userScrolledUp.current = false;
							else userScrolledUp.current = true;
						},
					},
						diffLinesData.slice(0, shown).map((line, idx) =>
							React.createElement("div", {
								key: idx,
								className: "ds-diff-line ds-" + line.type,
							},
								React.createElement("span", { className: "ds-ln" }, line.type === "add" ? line.newLn : (line.type === "del" ? line.oldLn : (line.oldLn ?? ""))),
								React.createElement("span", { className: "ds-sig" }, line.type === "add" ? "+" : (line.type === "del" ? "-" : " ")),
								React.createElement("span", null, line.text))),
						truncated && React.createElement("div", { className: "ds-diff-trunc", onClick: () => setExpanded(true) },
							`… 还有 ${diffLinesData.length - 200} 行，点击展开全部`)),
					(!isSettled || !isError) && diffLinesData.length > 0 && React.createElement("div", { className: "ds-diff-head", style: { borderTop: "1px solid #e5e7eb", borderBottom: "none" } },
						React.createElement("span", null, "动画 " + (visible < diffLinesData.length ? "播放中" : "完成")),
						React.createElement("span", null,
							React.createElement("button", { onClick: () => setSpeed(1), style: speed === 1 ? { fontWeight: 700 } : {} }, "1x"),
							" ",
							React.createElement("button", { onClick: () => setSpeed(2), style: speed === 2 ? { fontWeight: 700 } : {} }, "2x"),
							" ",
							React.createElement("button", { onClick: () => setVisible(diffLinesData.length) }, "立即"))));
			}

			// ---------- turn summary component ----------
			function TurnSummary(props) {
				const { turn } = props;
				const useSession = props.useSession;
				const snapshot = useSession ? useSession((s) => s) : null;
				const [gitFiles, setGitFiles] = React.useState(null);
				const [openPath, setOpenPath] = React.useState(null);

				const lo = turn && turn.start ? turn.start.seq : 0;
				const hi = turn && turn.end ? turn.end.seq : Number.MAX_SAFE_INTEGER;

				const paramFiles = React.useMemo(() => {
					const map = new Map();
					if (!snapshot) return [];
					const nodes = snapshot.nodes || snapshot.items || snapshot.conversation || [];
					const walk = (list) => {
						for (const node of list) {
							if (!node) continue;
							if (node.kind === "tool-result" && node.seq > lo && node.seq <= hi && node.call) {
								const nm = node.call.name;
								if (nm === "edit" || nm === "write") {
									let args = null;
									try { args = JSON.parse(node.call.argsRaw); } catch (e) { /* ignore */ }
									if (!args || !args.file_path) continue;
									const key = String(args.file_path);
									if (!map.has(key)) map.set(key, { path: key, status: "mod", adds: 0, dels: 0, lines: [], calls: [] });
									const rec = map.get(key);
									rec.calls.push({ name: nm, args });
									const d = nm === "write" ? linesForWrite(args.content) : diffLines(args.old_string, args.new_string);
									rec.lines.push(...d);
									for (const ln of d) { if (ln.type === "add") rec.adds++; else if (ln.type === "del") rec.dels++; }
								}
							}
							if (node.subCalls && node.subCalls.length) walk(node.subCalls);
						}
					};
					walk(nodes);
					return Array.from(map.values());
				}, [snapshot, lo, hi]);

				React.useEffect(() => {
					let cancelled = false;
					(async () => {
						try {
							const res = await host.call("diffstream/git-status", { cwd: null });
							if (!cancelled) setGitFiles(res && res.isGit ? res.files : []);
						} catch (e) {
							if (!cancelled) setGitFiles([]);
						}
					})();
					return () => { cancelled = true; };
				}, [turn.turn]);

				const files = paramFiles.length > 0
					? paramFiles
					: ((gitFiles && gitFiles.length > 0)
						? gitFiles.map((f) => ({ path: f.path, status: f.status === "new" ? "new" : (f.status === "del" ? "del" : "mod"), adds: f.adds ?? 0, dels: f.dels ?? 0, lines: [], hunks: f.hunks ?? [] }))
						: []);
				const totalAdds = files.reduce((s, f) => s + f.adds, 0);
				const totalDels = files.reduce((s, f) => s + f.dels, 0);
				if (files.length === 0) return null;

				const renderLines = (f) => {
					if (f.lines && f.lines.length > 0) {
						return f.lines.slice(0, 300).map((line, idx) =>
							React.createElement("div", { key: idx, className: "ds-diff-line ds-" + line.type },
								React.createElement("span", { className: "ds-ln" }, line.type === "add" ? line.newLn : (line.type === "del" ? line.oldLn : (line.oldLn ?? ""))),
								React.createElement("span", { className: "ds-sig" }, line.type === "add" ? "+" : (line.type === "del" ? "-" : " ")),
								React.createElement("span", null, line.text)));
					}
					const out = [];
					const hunks = f.hunks || [];
					for (let hidx = 0; hidx < hunks.length; hidx++) {
						const hunk = hunks[hidx];
						out.push(React.createElement("div", { key: "h" + hidx, className: "ds-diff-hunk" }, hunk.header));
						for (const line of hunk.lines) {
							out.push(React.createElement("div", { key: "h" + hidx + "l" + out.length, className: "ds-diff-line ds-" + line.type },
								React.createElement("span", { className: "ds-ln" }, " "),
								React.createElement("span", { className: "ds-sig" }, line.type === "add" ? "+" : (line.type === "del" ? "-" : " ")),
								React.createElement("span", null, line.text)));
						}
					}
					return out;
				};

				return React.createElement("div", { className: "ds-sum" },
					React.createElement("div", { className: "ds-sum-wrap" },
						React.createElement("div", { className: "ds-sum-head", onClick: () => setOpenPath(null) },
							React.createElement("span", null, "📋 本回合改动汇总"),
							React.createElement("span", { className: "ds-sum-badge" }, `${files.length} 文件 · +${totalAdds} −${totalDels}`)),
						files.map((f) => {
							const open = openPath === f.path;
							return React.createElement("div", { key: f.path },
								React.createElement("div", {
									className: "ds-sum-row",
									onClick: () => setOpenPath(open ? null : f.path),
								},
									React.createElement("span", { className: "ds-sum-twist" + (open ? " open" : "") }, "▶"),
									React.createElement("span", { className: "ds-sum-name" }, f.path),
									React.createElement("span", { className: "ds-sum-status " + f.status }, f.status === "new" ? "新增" : (f.status === "del" ? "删除" : "修改")),
									React.createElement("span", { className: "ds-sum-stats" },
										React.createElement("span", { className: "p" }, `+${f.adds}`),
										" ",
										React.createElement("span", { className: "m" }, `−${f.dels}`))),
								open && React.createElement("div", { className: "ds-diff-card", style: { marginTop: 0, borderTop: "none", borderRadius: 0, borderLeft: "none", borderRight: "none" } },
									React.createElement("div", { className: "ds-diff-body" },
										renderLines(f),
										((f.lines && f.lines.length > 300) || (f.hunks && f.hunks.reduce((s, h) => s + h.lines.length, 0) > 300)) &&
											React.createElement("div", { className: "ds-diff-trunc" }, "… 内容过长已截断"))));
						})));
			}

			// ---------- slot registrations ----------
			slots.inject("tool.call.toolview", () => {
				const disposers = [];
				for (const key of ["edit", "write"]) {
					disposers.push(slots.register({ name: "tool.call.toolview", key, priority: -1 }, (props) => React.createElement(ToolCard, props)));
				}
				return () => { for (const d of disposers) d(); };
			});

			slots.inject("conversation.chat.turnTail", () =>
				slots.register(
					{
						name: "conversation.chat.turnTail",
						priority: -1,
						select: (owner) => {
							if (!owner.turn || owner.turn.status !== "closed") return null;
							let produced = null;
							try {
								const d = owner.turn.data && owner.turn.data.get ? owner.turn.data.get("deliverables") : undefined;
								produced = d && d.produced && d.produced.length > 0 ? d.produced : null;
							} catch (e) { produced = null; }
							return produced ? owner.turn : null;
						},
					},
					(props) => React.createElement(TurnSummary, props),
				));
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
