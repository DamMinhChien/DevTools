import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { usePersistentState } from "../../../hooks/usePersistentState";
import { diffChars, diffWordsWithSpace, diffLines } from "diff";
import "@aejkatappaja/phantom-ui";

interface DiffTab {
  id: string;
  label: string;
  original: string;
  modified: string;
}

type DiffMode = "chars" | "words" | "lines";

function createTab(label = "So sánh 1"): DiffTab {
  return {
    id: crypto.randomUUID(),
    label,
    original: "",
    modified: "",
  };
}

const DEFAULT_TABS: DiffTab[] = [createTab()];

/** Auto-resize textarea hook */
function useAutoResize(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const minHeight = 160; // ~8 lines
    el.style.height = `${Math.max(el.scrollHeight, minHeight)}px`;
  }, [value]);
  return ref;
}

interface AutoTextareaProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}

function AutoTextarea({ value, onChange, placeholder, className }: AutoTextareaProps) {
  const ref = useAutoResize(value);
  return (
    <textarea
      ref={ref}
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{ overflow: "hidden", resize: "none" }}
    />
  );
}

export default function DiffChecker() {
  const [tabs, setTabs] = usePersistentState<DiffTab[]>("diff.tabs", DEFAULT_TABS);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);
  const [mode, setMode] = useState<DiffMode>("words");
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState("");

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const updateActiveTab = useCallback(
    (patch: Partial<DiffTab>) => {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTabId ? { ...t, ...patch } : t))
      );
    },
    [activeTabId]
  );

  const addTab = () => {
    const maxN = tabs.reduce((m, t) => Math.max(m, Number(/(\d+)$/.exec(t.label)?.[1] ?? 0)), 0);
    const newTab = createTab(`So sánh ${maxN + 1}`);
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  };

  const removeTab = (id: string) => {
    if (tabs.length === 1) return; // giữ ít nhất 1 tab
    const idx = tabs.findIndex((t) => t.id === id);
    const next = tabs[idx === 0 ? 1 : idx - 1];
    setTabs((prev) => prev.filter((t) => t.id !== id));
    if (activeTabId === id) setActiveTabId(next.id);
  };

  const startEditLabel = (tab: DiffTab) => {
    setEditingTabId(tab.id);
    setEditingLabel(tab.label);
  };

  const commitEditLabel = () => {
    if (!editingTabId) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === editingTabId
          ? { ...t, label: editingLabel.trim() || t.label }
          : t
      )
    );
    setEditingTabId(null);
  };

  const diffResult = useMemo(() => {
    const { original, modified } = activeTab;
    if (!original && !modified) return [];
    if (mode === "chars") return diffChars(original, modified);
    if (mode === "words") return diffWordsWithSpace(original, modified);
    return diffLines(original, modified);
  }, [activeTab, mode]);

  const addedCount = diffResult.filter((p) => p.added).reduce((a, p) => a + (p.count ?? 0), 0);
  const removedCount = diffResult.filter((p) => p.removed).reduce((a, p) => a + (p.count ?? 0), 0);

  return (
    <phantom-ui loading={false}>
      <div className="max-w-7xl mx-auto flex flex-col space-y-4">
        {/* Page Header */}
        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border/50 pb-2 shrink-0">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <span className="material-symbols-outlined text-sm text-muted-foreground">subject</span>
              <span className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                Text & Dev Utils
              </span>
            </div>
            <h2 className="text-2xl font-bold text-primary">Diff Checker</h2>
          </div>

          {/* Mode selector */}
          <div className="flex bg-muted rounded-lg p-1">
            {(["chars", "words", "lines"] as DiffMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  mode === m
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {m === "chars" ? "Ký tự" : m === "words" ? "Từ" : "Dòng"}
              </button>
            ))}
          </div>
        </header>

        {/* Tab Bar */}
        <div className="flex items-center gap-1 border-b border-border overflow-x-auto no-scrollbar pb-px">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className={`group flex items-center gap-1.5 px-3 py-1.5 rounded-t-lg border-b-2 cursor-pointer select-none transition-all shrink-0 ${
                tab.id === activeTabId
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
              onClick={() => setActiveTabId(tab.id)}
            >
              {editingTabId === tab.id ? (
                <input
                  autoFocus
                  className="w-24 text-xs font-medium bg-transparent border-none outline-none"
                  value={editingLabel}
                  onChange={(e) => setEditingLabel(e.target.value)}
                  onBlur={commitEditLabel}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") commitEditLabel();
                    if (e.key === "Escape") setEditingTabId(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <span
                  className="text-xs font-medium"
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    startEditLabel(tab);
                  }}
                >
                  {tab.label}
                </span>
              )}
              {tabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTab(tab.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 transition-opacity hover:text-destructive"
                >
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              )}
            </div>
          ))}

          {/* Add tab button */}
          <button
            onClick={addTab}
            className="ml-1 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
            title="Thêm tab so sánh mới"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
          </button>
        </div>

        {/* Input Section - 2 textarea tự co giãn */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Original */}
          <div className="bg-card border border-border rounded-xl flex flex-col shadow-sm focus-within:border-destructive/60 transition-colors">
            <div className="px-4 py-2 border-b border-border flex items-center justify-between bg-muted/30 shrink-0 rounded-t-xl">
              <span className="font-semibold text-sm text-destructive">Original</span>
              <button
                onClick={() => updateActiveTab({ original: "" })}
                className="text-muted-foreground hover:text-destructive transition-colors"
                title="Xóa"
              >
                <span className="material-symbols-outlined text-sm">delete</span>
              </button>
            </div>
            <AutoTextarea
              className="w-full p-4 font-mono text-sm bg-transparent border-none focus:ring-0 outline-none text-foreground"
              placeholder="Dán văn bản gốc (Original) vào đây..."
              value={activeTab.original}
              onChange={(v) => updateActiveTab({ original: v })}
            />
            <div className="px-4 py-1.5 border-t border-border bg-muted/10 rounded-b-xl">
              <span className="text-xs text-muted-foreground">{activeTab.original.length} ký tự</span>
            </div>
          </div>

          {/* Modified */}
          <div className="bg-card border border-border rounded-xl flex flex-col shadow-sm focus-within:border-emerald-500/60 transition-colors">
            <div className="px-4 py-2 border-b border-border flex items-center justify-between bg-muted/30 shrink-0 rounded-t-xl">
              <span className="font-semibold text-sm text-emerald-500">Modified</span>
              <button
                onClick={() => updateActiveTab({ modified: "" })}
                className="text-muted-foreground hover:text-destructive transition-colors"
                title="Xóa"
              >
                <span className="material-symbols-outlined text-sm">delete</span>
              </button>
            </div>
            <AutoTextarea
              className="w-full p-4 font-mono text-sm bg-transparent border-none focus:ring-0 outline-none text-foreground"
              placeholder="Dán văn bản đã sửa (Modified) vào đây..."
              value={activeTab.modified}
              onChange={(v) => updateActiveTab({ modified: v })}
            />
            <div className="px-4 py-1.5 border-t border-border bg-muted/10 rounded-b-xl">
              <span className="text-xs text-muted-foreground">{activeTab.modified.length} ký tự</span>
            </div>
          </div>
        </div>

        {/* Result Output */}
        {(activeTab.original || activeTab.modified) && (
          <div className="bg-card border border-border rounded-xl flex flex-col shadow-sm overflow-hidden">
            <div className="px-4 py-2 border-b border-border bg-muted/30 shrink-0 flex items-center justify-between">
              <div className="flex gap-4 text-xs font-mono">
                <span className="text-destructive font-semibold">
                  <span className="material-symbols-outlined text-[14px] align-middle mr-1">remove</span>
                  {removedCount} đã xóa
                </span>
                <span className="text-emerald-500 font-semibold">
                  <span className="material-symbols-outlined text-[14px] align-middle mr-1">add</span>
                  {addedCount} đã thêm
                </span>
              </div>
              <button
                onClick={() => navigator.clipboard.writeText(diffResult.map((p) => p.value).join(""))}
                className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]">content_copy</span>
                Copy kết quả
              </button>
            </div>

            <div className="p-4 font-mono text-sm leading-relaxed bg-background/50 whitespace-pre-wrap break-words">
              {diffResult.length === 0 ? (
                <span className="opacity-30">---</span>
              ) : (
                diffResult.map((part, index) => {
                  const cls = part.added
                    ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                    : part.removed
                    ? "bg-destructive/20 text-destructive dark:text-red-400 line-through opacity-80"
                    : "text-foreground";
                  return (
                    <span key={index} className={`rounded-[2px] ${cls}`}>
                      {part.value}
                    </span>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </phantom-ui>
  );
}
