import { Eye, ArrowRight } from "lucide-react";
import type { SyntheticSampleLetter } from "@/lib/samples";

interface DocumentThumbnailCardProps {
  sample: SyntheticSampleLetter;
  disabled?: boolean;
  onPreview: (sample: SyntheticSampleLetter) => void;
  onSelect: (sample: SyntheticSampleLetter) => void;
}

/**
 * Compact PDF-sheet file icon card with a folded dog-ear corner,
 * crisp PDF badge, and miniature document lines.
 */
export function DocumentThumbnailCard({
  sample,
  disabled = false,
  onPreview,
  onSelect,
}: DocumentThumbnailCardProps) {
  const previewLines = sample.content
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6);

  return (
    <div className="paper-sheet state-transition group rounded-xl border border-border hover:border-foreground/40 p-3 flex flex-col justify-between gap-2.5">
      {/* Miniature Folded-Corner PDF Sheet */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => onPreview(sample)}
        className="relative w-full h-28 bg-secondary/40 rounded-lg p-2.5 flex items-center justify-center overflow-hidden cursor-pointer group-hover:bg-secondary/65 state-transition"
        aria-label={`Preview ${sample.title}`}
      >
        {/* Realistic File Sheet with Folded Top-Right Corner */}
        <div
          className="relative w-20 h-24 bg-card border border-border rounded-xs shadow-xs p-2 overflow-hidden text-start"
          style={{
            clipPath: "polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 0 100%)",
          }}
        >
          {/* Folded Dog-Ear Flap */}
          <span
            aria-hidden="true"
            className="absolute top-0 end-0 w-3.5 h-3.5 bg-secondary border-s border-b border-border/80"
          />

          {/* PDF File Type Tag */}
          <span className="inline-block px-1 py-0.2 rounded-[2px] bg-[var(--danger-red)] text-white text-[7px] font-mono font-bold tracking-wider mb-1">
            PDF
          </span>

          <div className="space-y-0.5">
            {previewLines.map((line, i) => (
              <p
                key={i}
                className="text-[5.5px] leading-[1.35] text-foreground/70 truncate serif-doc"
              >
                {line}
              </p>
            ))}
          </div>
        </div>

        {/* Subtle Preview Chip */}
        <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-card/95 border border-border text-[10px] font-semibold text-foreground shadow-2xs">
          <Eye className="w-2.5 h-2.5" />
          <span>Preview</span>
        </span>
      </button>

      {/* Compact Title & Action */}
      <div className="space-y-1.5">
        <div className="space-y-0.5">
          <span className="inline-block text-[10px] font-mono font-medium uppercase tracking-wider text-muted-foreground">
            {sample.badge}
          </span>
          <h3 className="font-semibold text-xs text-foreground leading-snug line-clamp-2">
            {sample.title}
          </h3>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelect(sample)}
          className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--local-teal)] hover:underline cursor-pointer disabled:opacity-50"
        >
          <span>Use File</span>
          <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 state-transition" />
        </button>
      </div>
    </div>
  );
}
