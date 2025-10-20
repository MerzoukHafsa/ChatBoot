import type React from "react";

interface MarkdownMessageProps {
  content: string;
}

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  // Parse markdown and render with proper styling
  const parseMarkdown = (text: string) => {
    const lines = text.split("\n");
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Ignore les titres markdown
      if (line.startsWith("###")) {
        i++;
        continue;
      }

      // Bold text avec **
      if (line.includes("**")) {
        const parts = line.split(/\*\*(.*?)\*\*/g);
        elements.push(
          <p key={i} className="mb-2">
            {parts.map((part, idx) => (
              <span key={idx} className={idx % 2 === 1 ? "font-semibold text-blue-300" : ""}>
                {part}
              </span>
            ))}
          </p>,
        );
      }
      // Bullet points
      else if (line.trim().startsWith("•") || line.trim().startsWith("-")) {
        elements.push(
          <li key={i} className="ml-4 mb-1 text-slate-100">
            {line.trim().substring(1).trim()}
          </li>,
        );
      }
      // Empty lines
      else if (line.trim() === "") {
        elements.push(<div key={i} className="h-2" />);
      }
      // Regular text
      else {
        elements.push(
          <p key={i} className="mb-2 text-slate-100 leading-relaxed">
            {line}
          </p>,
        );
      }

      i++;
    }

    return elements;
  };

  return <div className="space-y-1">{parseMarkdown(content)}</div>;
}
