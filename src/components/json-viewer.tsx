import { createContext } from "preact";
import type { ComponentChildren } from "preact";
import { useContext, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { translations } from "../i18n/translations";
import { useLang } from "./use-lang";
import {
  type Doc,
  type JSONValue,
  type Kind,
  type Labels,
  MAX_FILE,
  MAX_FORMATTED_LINES,
  MAX_MINIFIED_CHARS,
  PAGE,
  type ParseErr,
  type ParseResult,
  SAMPLE,
  type Tab,
  analyze,
  byteLength,
  childPath,
  entriesOf,
  formatBytes,
  highlightJSON,
  isContainer,
  kindOf,
  parseJSON,
  reducedMotion,
  searchIndex,
} from "./json-viewer-utils";

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

/** Highlights every occurrence of `query` inside `text`. */
function Hit({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;
  const lower = text.toLowerCase();
  const needle = query.toLowerCase();
  const parts: ComponentChildren[] = [];
  let from = 0;
  for (
    let at = lower.indexOf(needle);
    at !== -1;
    at = lower.indexOf(needle, from)
  ) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark class="jv-hit">{text.slice(at, at + needle.length)}</mark>,
    );
    from = at + needle.length;
  }
  parts.push(text.slice(from));
  return <>{parts}</>;
}

function useCount(target: number, ms = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setValue(target);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return value;
}

// ───────────────────────── Tree ─────────────────────────

interface TreeCtx {
  t: Labels;
  query: string;
  match: Set<string>;
  anc: Set<string>;
  signal: { tick: number; mode: "all" | "none" };
  total: number;
  selected: string | null;
  select: (path: string) => void;
  hover: (path: string | null) => void;
  copy: (text: string, message: string) => void;
}
const TreeContext = createContext<TreeCtx>(null as unknown as TreeCtx);

function StringValue({ value, query }: { value: string; query: string }) {
  const { t } = useContext(TreeContext);
  const [more, setMore] = useState(false);
  const long = value.length > 180;
  const shown = long && !more ? value.slice(0, 180) : value;
  const isUrl = /^https?:\/\/\S+$/i.test(value);
  const isColor = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value);
  const isDate = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}.*)?$/.test(value);
  const dateTitle =
    isDate && !Number.isNaN(Date.parse(value))
      ? new Date(value).toLocaleString()
      : undefined;
  return (
    <span class="jv-str" title={dateTitle}>
      <span class="jv-q">“</span>
      {isColor && <i class="jv-swatch" style={`background:${value}`} />}
      {isUrl ? (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          class="jv-link"
          title={t.openLink}
          onClick={(e) => e.stopPropagation()}
        >
          <Hit text={shown} query={query} />
          <i class="fas fa-external-link-alt" />
        </a>
      ) : (
        <Hit text={shown} query={query} />
      )}
      {long && (
        <button
          type="button"
          class="jv-more"
          onClick={(e) => {
            e.stopPropagation();
            setMore(!more);
          }}
        >
          {more ? t.showLess : "…"}
        </button>
      )}
      <span class="jv-q">”</span>
    </span>
  );
}

function PrimitiveValue({ value, query }: { value: JSONValue; query: string }) {
  if (typeof value === "string")
    return <StringValue value={value} query={query} />;
  if (typeof value === "number")
    return (
      <span class="jv-num">
        <Hit text={String(value)} query={query} />
      </span>
    );
  if (typeof value === "boolean")
    return (
      <span class={`jv-bool is-${value}`}>
        <i class={`fas ${value ? "fa-check" : "fa-times"}`} />
        <Hit text={String(value)} query={query} />
      </span>
    );
  return <span class="jv-null">null</span>;
}

interface NodeProps {
  name?: string | number;
  value: JSONValue;
  path: string;
  depth: number;
  index: number;
  parentMatched?: boolean;
}

function Node({ name, value, path, depth, index, parentMatched }: NodeProps) {
  const ctx = useContext(TreeContext);
  const { t, query } = ctx;
  const container = isContainer(value);
  const kind = kindOf(value);
  const entries = container ? entriesOf(value) : [];
  const empty = container && entries.length === 0;

  const [open, setOpen] = useState(depth < 2);
  const [seen, setSeen] = useState(depth < 2);
  const [limit, setLimit] = useState(PAGE);

  const isMatch = ctx.match.has(path);
  const isAnc = ctx.anc.has(path);
  const visible = !query || isMatch || isAnc || !!parentMatched;
  const forced = !!query && isAnc;
  const isOpen = open || forced;
  const mountKids = seen || forced || isOpen;

  // "Expand all" / "Collapse all"
  useEffect(() => {
    if (!ctx.signal.tick || !container) return;
    if (ctx.signal.mode === "all") {
      const maxDepth = ctx.total > 20000 ? 3 : 12;
      if (depth <= maxDepth) {
        setSeen(true);
        setOpen(true);
      }
    } else {
      setOpen(depth === 0);
    }
  }, [ctx.signal.tick]);

  const toggle = () => {
    if (!container || empty) return;
    if (isOpen) {
      setOpen(false);
    } else if (!seen) {
      // Mount closed first so the height can animate open
      setSeen(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setOpen(true)));
    } else {
      setOpen(true);
    }
  };

  const open_ = container ? (kind === "array" ? "[" : "{") : "";
  const close_ = container ? (kind === "array" ? "]" : "}") : "";
  const count = entries.length;
  const preview = container
    ? kind === "array"
      ? `${count} ${count === 1 ? t.item : t.items}`
      : entries
          .slice(0, 4)
          .map(([k]) => k)
          .join(", ") + (count > 4 ? ", …" : "")
    : "";

  const shownEntries = useMemo(() => {
    if (!container || !mountKids) return [];
    const keepAll = !query || isMatch || !!parentMatched;
    return keepAll
      ? entries
      : entries.filter(([k]) => {
          const cp = childPath(path, k);
          return ctx.match.has(cp) || ctx.anc.has(cp);
        });
  }, [container, mountKids, value, query, ctx.match, ctx.anc]);

  return (
    <div
      class={`jv-node kind-${kind}${container && isOpen ? " is-open" : ""}${
        ctx.selected === path ? " is-selected" : ""
      }${isMatch ? " is-match" : ""}`}
      style={`--i:${Math.min(index, 22)}`}
      hidden={!visible}
    >
      <div
        class="jv-row"
        onMouseEnter={() => ctx.hover(path)}
        onClick={() => {
          ctx.select(path);
          toggle();
        }}
      >
        <span class="jv-caret">
          {container && !empty && (
            <button
              type="button"
              class="jv-toggle"
              aria-expanded={isOpen}
              aria-label={isOpen ? "Collapse" : "Expand"}
              onClick={(e) => {
                e.stopPropagation();
                ctx.select(path);
                toggle();
              }}
            >
              <i class="fas fa-chevron-right" />
            </button>
          )}
        </span>
        {name !== undefined && (
          <>
            <span
              class={`jv-key${typeof name === "number" ? " is-index" : ""}`}
            >
              {typeof name === "number" ? (
                name
              ) : (
                <Hit text={name} query={query} />
              )}
            </span>
            <span class="jv-colon">:</span>
          </>
        )}
        {container ? (
          <>
            <span class="jv-brace">{open_}</span>
            {empty ? (
              <span class="jv-brace">{close_}</span>
            ) : (
              <>
                <span class="jv-badge">
                  {kind === "array"
                    ? `${count} ${count === 1 ? t.item : t.items}`
                    : `${count} ${count === 1 ? t.key : t.keysCount}`}
                </span>
                <span class="jv-preview">
                  {kind === "array" ? "" : preview}
                  {kind === "array" ? "" : ` ${close_}`}
                  {kind === "array" ? close_ : ""}
                </span>
              </>
            )}
          </>
        ) : (
          <PrimitiveValue value={value} query={query} />
        )}
        <span class="jv-actions">
          <button
            type="button"
            class="jv-act"
            title={t.copyPath}
            aria-label={t.copyPath}
            onClick={(e) => {
              e.stopPropagation();
              ctx.copy(path, t.pathCopied);
            }}
          >
            <i class="fas fa-link" />
          </button>
          <button
            type="button"
            class="jv-act"
            title={t.copyValue}
            aria-label={t.copyValue}
            onClick={(e) => {
              e.stopPropagation();
              ctx.copy(
                container
                  ? JSON.stringify(value, null, 2)
                  : typeof value === "string"
                    ? value
                    : String(value),
                t.valueCopied,
              );
            }}
          >
            <i class="fas fa-copy" />
          </button>
        </span>
      </div>

      {container && !empty && mountKids && (
        <div class="jv-children">
          <div class="jv-children-in">
            <div class="jv-guide">
              {shownEntries.slice(0, limit).map(([k, v], i) => (
                <Node
                  key={String(k)}
                  name={k}
                  value={v}
                  path={childPath(path, k)}
                  depth={depth + 1}
                  index={i}
                  parentMatched={!!query && (isMatch || !!parentMatched)}
                />
              ))}
              {shownEntries.length > limit && (
                <button
                  type="button"
                  class="jv-page"
                  onClick={() => setLimit(limit + PAGE)}
                >
                  <i class="fas fa-angle-double-down" />
                  {t.showMore.replace(
                    "{n}",
                    String(Math.min(PAGE, shownEntries.length - limit)),
                  )}
                </button>
              )}
              <div class="jv-brace jv-close">{close_}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Viewer ─────────────────────────

const TYPE_ORDER: { kind: Kind; key: keyof Labels }[] = [
  { kind: "object", key: "objects" },
  { kind: "array", key: "arrays" },
  { kind: "string", key: "strings" },
  { kind: "number", key: "numbers" },
  { kind: "boolean", key: "booleans" },
  { kind: "null", key: "nulls" },
];

function Stat({
  icon,
  label,
  value,
  format,
}: {
  icon: string;
  label: string;
  value: number;
  format?: (n: number) => string;
}) {
  const shown = useCount(value);
  return (
    <div class="jv-stat">
      <i class={`fas ${icon}`} />
      <div>
        <strong>{format ? format(shown) : shown.toLocaleString()}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function Viewer({
  doc,
  t,
  onCopy,
}: {
  doc: Doc;
  t: Labels;
  onCopy: (text: string, message: string) => void;
}) {
  const [tab, setTab] = useState<Tab>("tree");
  const [rawQuery, setRawQuery] = useState("");
  const [query, setQuery] = useState("");
  const [signal, setSignal] = useState<TreeCtx["signal"]>({
    tick: 0,
    mode: "all",
  });
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [grown, setGrown] = useState(false);

  const stats = useMemo(() => analyze(doc.value), [doc]);
  const pretty = useMemo(() => JSON.stringify(doc.value, null, 2), [doc]);
  const minified = useMemo(() => JSON.stringify(doc.value), [doc]);
  const prettyLines = useMemo(() => pretty.split("\n"), [pretty]);
  const prettyHtml = useMemo(
    () => highlightJSON(prettyLines.slice(0, MAX_FORMATTED_LINES).join("\n")),
    [prettyLines],
  );

  useEffect(() => {
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const id = setTimeout(() => setQuery(rawQuery.trim()), 160);
    return () => clearTimeout(id);
  }, [rawQuery]);

  const { match, anc } = useMemo(
    () =>
      query
        ? searchIndex(doc.value, query)
        : { match: new Set<string>(), anc: new Set<string>() },
    [doc, query],
  );
  const matchCount = match.size;

  const ctx: TreeCtx = {
    t,
    query,
    match,
    anc,
    signal,
    total: stats.total,
    selected,
    select: setSelected,
    hover: setHovered,
    copy: onCopy,
  };

  const download = () => {
    const blob = new Blob([pretty], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = /\.json$/i.test(doc.name)
      ? doc.name
      : `${doc.name || "data"}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: "tree", label: t.tree, icon: "fa-sitemap" },
    { id: "formatted", label: t.formatted, icon: "fa-align-left" },
    { id: "minified", label: t.minified, icon: "fa-compress-arrows-alt" },
  ];
  const tabIndex = tabs.findIndex((x) => x.id === tab);
  const pathText = hovered ?? selected;

  return (
    <div class="card jv-viewer">
      <span class="jv-scan" aria-hidden="true" />

      <div class="jv-viewer-head">
        <h2>
          <i class="fas fa-eye" /> {t.previewTitle}
        </h2>
        <span class="jv-file">
          <i class="fas fa-file-alt" />
          {doc.name}
        </span>
      </div>

      <div class="jv-stats">
        <Stat icon="fa-key" label={t.keys} value={stats.keys} />
        <Stat icon="fa-layer-group" label={t.depth} value={stats.depth} />
        <Stat icon="fa-hashtag" label={t.values} value={stats.total} />
        <Stat
          icon="fa-weight-hanging"
          label={t.size}
          value={doc.bytes}
          format={formatBytes}
        />
      </div>

      <div class="jv-types" aria-hidden="true">
        {TYPE_ORDER.filter((x) => stats.counts[x.kind] > 0).map((x) => (
          <span
            key={x.kind}
            class={`jv-seg kind-${x.kind}`}
            style={`flex-grow:${grown ? stats.counts[x.kind] : 0}`}
            title={`${t[x.key]}: ${stats.counts[x.kind].toLocaleString()}`}
          />
        ))}
      </div>
      <ul class="jv-legend">
        {TYPE_ORDER.filter((x) => stats.counts[x.kind] > 0).map((x) => (
          <li key={x.kind} class={`kind-${x.kind}`}>
            <i />
            {t[x.key]} <b>{stats.counts[x.kind].toLocaleString()}</b>
          </li>
        ))}
      </ul>

      <div class="jv-toolbar">
        <div class="jv-tabs" style={`--idx:${tabIndex}`} role="tablist">
          {tabs.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={tab === x.id}
              class={tab === x.id ? "is-active" : ""}
              onClick={() => setTab(x.id)}
            >
              <i class={`fas ${x.icon}`} />
              <span>{x.label}</span>
            </button>
          ))}
        </div>

        <div class="jv-tools">
          {tab === "tree" && (
            <>
              <label class="jv-search">
                <i class="fas fa-search" />
                <input
                  type="search"
                  value={rawQuery}
                  placeholder={t.search}
                  aria-label={t.search}
                  onInput={(e) =>
                    setRawQuery((e.target as HTMLInputElement).value)
                  }
                />
                {query && (
                  <span class="jv-count" key={matchCount}>
                    {matchCount.toLocaleString()}
                  </span>
                )}
              </label>
              <button
                type="button"
                class="jv-tool"
                title={t.expandAll}
                aria-label={t.expandAll}
                onClick={() =>
                  setSignal({ tick: signal.tick + 1, mode: "all" })
                }
              >
                <i class="fas fa-expand-arrows-alt" />
              </button>
              <button
                type="button"
                class="jv-tool"
                title={t.collapseAll}
                aria-label={t.collapseAll}
                onClick={() =>
                  setSignal({ tick: signal.tick + 1, mode: "none" })
                }
              >
                <i class="fas fa-compress-arrows-alt" />
              </button>
            </>
          )}
          <button
            type="button"
            class="jv-tool"
            title={t.copy}
            aria-label={t.copy}
            onClick={() =>
              onCopy(tab === "minified" ? minified : pretty, t.copied)
            }
          >
            <i class="fas fa-copy" />
          </button>
          <button
            type="button"
            class="jv-tool"
            title={t.download}
            aria-label={t.download}
            onClick={download}
          >
            <i class="fas fa-download" />
          </button>
        </div>
      </div>

      <div class="jv-pane">
        {tab === "tree" && (
          <div
            class="jv-tree"
            data-lenis-prevent
            onMouseLeave={() => setHovered(null)}
          >
            <TreeContext.Provider value={ctx}>
              <Node value={doc.value} path="$" depth={0} index={0} />
            </TreeContext.Provider>
            {query && matchCount === 0 && (
              <p class="jv-empty">
                <i class="fas fa-search" /> {t.noMatches} “{query}”
              </p>
            )}
          </div>
        )}

        {tab === "formatted" && (
          <div class="jv-code" data-lenis-prevent>
            <pre dangerouslySetInnerHTML={{ __html: prettyHtml }} />
            {prettyLines.length > MAX_FORMATTED_LINES && (
              <p class="jv-trim">
                {MAX_FORMATTED_LINES.toLocaleString()} /{" "}
                {prettyLines.length.toLocaleString()}
                {" — "}
                <button type="button" onClick={download}>
                  {t.download}
                </button>
              </p>
            )}
          </div>
        )}

        {tab === "minified" && (
          <div class="jv-code is-wrap" data-lenis-prevent>
            <pre>
              {minified.length > MAX_MINIFIED_CHARS
                ? minified.slice(0, MAX_MINIFIED_CHARS) + "…"
                : minified}
            </pre>
          </div>
        )}
      </div>

      {tab === "tree" && (
        <div class="jv-pathbar" aria-live="polite">
          <i class="fas fa-location-arrow" />
          {pathText ? (
            <>
              <code>{pathText}</code>
              <button
                type="button"
                class="jv-tool is-small"
                title={t.copyPath}
                aria-label={t.copyPath}
                onClick={() => onCopy(pathText, t.pathCopied)}
              >
                <i class="fas fa-copy" />
              </button>
            </>
          ) : (
            <span>{t.selectNode}</span>
          )}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── Page island ─────────────────────────

export default function JsonViewer() {
  const lang = useLang();
  const t = translations[lang].jsonViewer;

  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ParseResult | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [shaking, setShaking] = useState(false);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    error?: boolean;
  } | null>(null);

  const fileRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const dragDepth = useRef(0);

  // Live validation, a moment after typing stops
  useEffect(() => {
    if (!text.trim()) {
      setResult(null);
      return;
    }
    const id = setTimeout(() => setResult(parseJSON(text)), 250);
    return () => clearTimeout(id);
  }, [text]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1900);
    return () => clearTimeout(id);
  }, [toast]);

  const notify = (message: string, error = false) =>
    setToast({ id: Date.now(), message, error });

  const copy = async (value: string, message: string) => {
    if (await copyText(value)) notify(message);
    else notify(t.clipboardError, true);
  };

  const preview = (source = text, name = fileName) => {
    const parsed = parseJSON(source);
    setResult(parsed);
    setAttempted(true);
    if (!parsed.ok) {
      setShaking(true);
      setTimeout(() => setShaking(false), 600);
      areaRef.current?.focus();
      return;
    }
    setDoc({
      id: Date.now(),
      value: parsed.value,
      name: name || "data.json",
      bytes: byteLength(source),
    });
    setCollapsed(true);
    setTimeout(async () => {
      const el = viewerRef.current;
      if (!el) return;
      // Loaded here, not at the top: the module touches `window` and this
      // component is also rendered on the server at build time.
      const { lenis } = await import("../scripts/motion");
      if (lenis) lenis.scrollTo(el, { offset: -24, duration: 1.3 });
      else el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 120);
  };

  const loadSample = () => {
    setText(SAMPLE);
    setFileName("sample.json");
    setAttempted(false);
    setCollapsed(false);
  };

  // /json-viewer?sample (or #sample) loads the sample and previews it straight away
  useEffect(() => {
    if (/[?&#]sample\b/.test(location.search + location.hash)) {
      setText(SAMPLE);
      setFileName("sample.json");
      preview(SAMPLE, "sample.json");
    }
  }, []);

  const readFile = async (file: File) => {
    if (file.size > MAX_FILE) return notify(t.tooBig, true);
    try {
      const content = await file.text();
      setText(content);
      setFileName(file.name);
      setAttempted(false);
      setCollapsed(false);
      notify(file.name);
    } catch {
      notify(t.readError, true);
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const content = await navigator.clipboard.readText();
      setText(content);
      setFileName("");
      setAttempted(false);
      areaRef.current?.focus();
    } catch {
      notify(t.clipboardError, true);
    }
  };

  const clearAll = () => {
    setText("");
    setFileName("");
    setResult(null);
    setAttempted(false);
    setDoc(null);
    setCollapsed(false);
    areaRef.current?.focus();
  };

  const state: "empty" | "valid" | "invalid" = !result
    ? "empty"
    : result.ok
      ? "valid"
      : "invalid";
  const statusText =
    state === "valid"
      ? `${t.valid} · ${formatBytes(byteLength(text))}`
      : state === "invalid"
        ? t.invalid
        : t.waiting;
  const error: ParseErr | null =
    attempted && result && !result.ok ? (result as ParseErr) : null;

  return (
    <div class="jv">
      <div
        class={`card jv-input${dragging ? " is-drag" : ""}${shaking ? " is-shake" : ""}${
          collapsed ? " is-collapsed" : ""
        }`}
        onDragEnter={(e) => {
          e.preventDefault();
          dragDepth.current++;
          setDragging(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={() => {
          dragDepth.current = Math.max(0, dragDepth.current - 1);
          if (dragDepth.current === 0) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          const file = e.dataTransfer?.files?.[0];
          if (file) readFile(file);
        }}
      >
        <div class="jv-input-head">
          <h2>
            <i class="fas fa-code" /> {t.inputTitle}
          </h2>
          {collapsed ? (
            <button
              type="button"
              class="btn btn-ghost jv-edit"
              onClick={() => setCollapsed(false)}
            >
              <i class="fas fa-pen" /> {t.edit}
            </button>
          ) : (
            <span class={`jv-status is-${state}`} key={state}>
              <i
                class={`fas ${
                  state === "valid"
                    ? "fa-check-circle"
                    : state === "invalid"
                      ? "fa-exclamation-triangle"
                      : "fa-circle"
                }`}
              />
              {statusText}
            </span>
          )}
        </div>

        <div class="jv-collapse">
          <div class="jv-collapse-in">
            <div class="jv-editor">
              <textarea
                ref={areaRef}
                value={text}
                spellcheck={false}
                autocapitalize="off"
                autocomplete="off"
                autocorrect="off"
                placeholder={t.placeholder}
                aria-label={t.inputTitle}
                data-lenis-prevent
                onInput={(e) => {
                  setText((e.target as HTMLTextAreaElement).value);
                  setAttempted(false);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                    e.preventDefault();
                    preview();
                  }
                }}
              />
              <div class="jv-drop" aria-hidden="true">
                <i class="fas fa-file-upload" />
                <span>{t.dropHere}</span>
              </div>
            </div>

            {error && (
              <div class="jv-error" role="alert">
                <strong>
                  <i class="fas fa-exclamation-triangle" />
                  {error.line !== undefined
                    ? `${t.line} ${error.line}, ${t.column} ${error.col}`
                    : t.invalid}
                </strong>
                <p>{error.message}</p>
                {error.frame && (
                  <pre>
                    <span>{error.frame.text}</span>
                    {"\n"}
                    <span class="caret">{" ".repeat(error.frame.caret)}^</span>
                  </pre>
                )}
              </div>
            )}

            <div class="jv-bar">
              <div class="jv-bar-left">
                <button
                  type="button"
                  class="btn btn-ghost"
                  onClick={() => fileRef.current?.click()}
                >
                  <i class="fas fa-upload" /> {t.upload}
                </button>
                <button
                  type="button"
                  class="btn btn-ghost"
                  onClick={pasteFromClipboard}
                >
                  <i class="fas fa-paste" /> {t.paste}
                </button>
                <button
                  type="button"
                  class="btn btn-ghost"
                  onClick={loadSample}
                >
                  <i class="fas fa-magic" /> {t.sample}
                </button>
                <button
                  type="button"
                  class="btn btn-ghost"
                  onClick={clearAll}
                  disabled={!text && !doc}
                >
                  <i class="fas fa-trash-alt" /> {t.clear}
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  hidden
                  accept=".json,.geojson,.jsonc,.txt,application/json,text/plain"
                  onChange={(e) => {
                    const input = e.target as HTMLInputElement;
                    const file = input.files?.[0];
                    if (file) readFile(file);
                    input.value = "";
                  }}
                />
              </div>
              <button
                type="button"
                class="btn btn-primary jv-go"
                onClick={() => preview()}
                disabled={!text.trim()}
              >
                <i class="fas fa-play" /> {t.preview}
              </button>
            </div>
            <p class="jv-tip">{t.tip}</p>
          </div>
        </div>
      </div>

      {doc && (
        <div ref={viewerRef} key={doc.id} class="jv-viewer-wrap">
          <Viewer doc={doc} t={t} onCopy={copy} />
        </div>
      )}

      {toast && (
        <div
          class={`jv-toast${toast.error ? " is-error" : ""}`}
          role="status"
          key={toast.id}
        >
          <i
            class={`fas ${toast.error ? "fa-exclamation-triangle" : "fa-check-circle"}`}
          />
          {toast.message}
        </div>
      )}
    </div>
  );
}
