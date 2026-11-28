import React from "react";

interface MarkdownTextProps {
  content: string;
  className?: string;
}

function renderInline(text: string): React.ReactNode[] {
  // Match `code`, **bold**, or *italic*
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-foreground/10 font-mono text-[0.85em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

export function MarkdownText({ content, className = "" }: MarkdownTextProps) {
  if (!content) return null;

  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: { type: "ul" | "ol"; items: React.ReactNode[] } | null = null;
  let inCodeBlock = false;
  let codeBlockLines: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (!listItems) return;
    if (listItems.type === "ul") {
      elements.push(
        <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1 my-1.5">
          {listItems.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    } else {
      elements.push(
        <ol key={`${keyPrefix}-ol`} className="list-decimal pl-5 space-y-1 my-1.5">
          {listItems.items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ol>
      );
    }
    listItems = null;
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();

    // Fenced code blocks
    if (line.trim().startsWith("```")) {
      flushList(`code-${idx}`);
      if (inCodeBlock) {
        elements.push(
          <pre
            key={`pre-${idx}`}
            className="p-3 my-2 rounded-lg bg-foreground/10 font-mono text-xs overflow-x-auto"
          >
            <code>{codeBlockLines.join("\n")}</code>
          </pre>
        );
        codeBlockLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeBlockLines.push(rawLine);
      return;
    }

    // Empty line
    if (!line.trim()) {
      flushList(`empty-${idx}`);
      return;
    }

    // Headings (#, ##, ###)
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      flushList(`h-${idx}`);
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const sizeClass =
        level === 1
          ? "text-base font-bold mt-2 mb-1"
          : level === 2
          ? "text-sm font-bold mt-2 mb-1"
          : "text-sm font-semibold mt-1.5 mb-0.5";
      elements.push(
        <div key={`h-${idx}`} className={`montserrat-font ${sizeClass}`}>
          {renderInline(text)}
        </div>
      );
      return;
    }

    // Unordered list (- or *)
    const ulMatch = line.match(/^\s*[-*•]\s+(.*)$/);
    if (ulMatch) {
      if (listItems && listItems.type !== "ul") {
        flushList(`ul-switch-${idx}`);
      }
      if (!listItems) {
        listItems = { type: "ul", items: [] };
      }
      listItems.items.push(renderInline(ulMatch[1]));
      return;
    }

    // Ordered list (1. 2. etc.)
    const olMatch = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (olMatch) {
      if (listItems && listItems.type !== "ol") {
        flushList(`ol-switch-${idx}`);
      }
      if (!listItems) {
        listItems = { type: "ol", items: [] };
      }
      listItems.items.push(renderInline(olMatch[1]));
      return;
    }

    // Regular paragraph line
    flushList(`p-${idx}`);
    elements.push(
      <p key={`p-${idx}`} className="leading-relaxed">
        {renderInline(line)}
      </p>
    );
  });

  if (inCodeBlock && codeBlockLines.length > 0) {
    elements.push(
      <pre
        key="pre-end"
        className="p-3 my-2 rounded-lg bg-foreground/10 font-mono text-xs overflow-x-auto"
      >
        <code>{codeBlockLines.join("\n")}</code>
      </pre>
    );
  }
  flushList("final");

  return <div className={`space-y-1.5 text-sm ${className}`}>{elements}</div>;
}

