import { useState } from "react";
import { Check, Plus, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getCategoryLabel,
  type RedactionCategory,
  type RedactionItem,
} from "@/lib/redact";

interface RedactionInspectorPanelProps {
  items: RedactionItem[];
  usedNanoPass: boolean;
  onToggleItem: (id: string) => void;
  onAddCustom: (term: string, category: RedactionCategory) => void;
}

/**
 * Pure inspector panel showing every personal detail withheld on-device,
 * with toggle controls and an instant custom-mask input.
 */
export function RedactionInspectorPanel({
  items,
  usedNanoPass,
  onToggleItem,
  onAddCustom,
}: RedactionInspectorPanelProps) {
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState<RedactionCategory>("NAME");

  const activeCount = items.filter((i) => i.enabled).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim()) return;
    onAddCustom(term.trim(), category);
    setTerm("");
  };

  return (
    <div className="rounded-2xl border-2 border-[var(--local-teal)]/40 bg-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-bold text-[var(--local-teal)]">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Stays on Device</span>
        </div>
        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--local-teal-bg)] text-[var(--local-teal)]">
          {activeCount} masked
        </span>
      </div>

      {!usedNanoPass && (
        <p className="text-xs text-muted-foreground leading-relaxed">
          Regex masking active. Tap any unmasked name or address in the letter,
          or type it below.
        </p>
      )}

      {items.length > 0 && (
        <ul className="space-y-1.5 max-h-60 overflow-y-auto pe-1">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2 p-2 rounded-lg bg-secondary/60 text-sm"
            >
              <div className="min-w-0 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleItem(item.id)}
                  aria-label={`Toggle masking for ${item.original}`}
                  className={`w-5 h-5 rounded flex items-center justify-center border cursor-pointer shrink-0 state-transition ${
                    item.enabled
                      ? "bg-[var(--local-teal)] border-[var(--local-teal)] text-white"
                      : "bg-background border-border text-transparent"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <div className="truncate">
                  <span
                    className={`font-medium ${
                      item.enabled
                        ? "line-through text-muted-foreground"
                        : "text-foreground"
                    }`}
                  >
                    {item.original}
                  </span>
                  <span className="ms-1.5 text-[11px] text-muted-foreground">
                    {getCategoryLabel(item.category)}
                  </span>
                </div>
              </div>

              <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded bg-foreground text-background shrink-0">
                {item.placeholder}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={handleSubmit}
        className="pt-3 border-t border-border flex flex-wrap gap-2"
      >
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as RedactionCategory)}
          aria-label="Category"
          className="rounded-lg border border-input bg-background px-2 py-1.5 text-xs font-semibold text-foreground"
        >
          <option value="NAME">Name</option>
          <option value="ADDRESS">Address</option>
          <option value="CASE_ID">ID</option>
          <option value="CUSTOM">Other</option>
        </select>
        <input
          type="text"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Mask name or address..."
          className="flex-1 min-w-[120px] rounded-lg border border-input bg-background px-3 py-1.5 text-sm text-foreground"
        />
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          disabled={!term.trim()}
        >
          <Plus className="w-4 h-4" />
        </Button>
      </form>
    </div>
  );
}

