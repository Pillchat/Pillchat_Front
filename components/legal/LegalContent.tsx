import { Fragment, type ReactNode } from "react";

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^\s)]+\))/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    const link = part.match(/^\[([^\]]+)\]\(([^\s)]+)\)$/);
    if (link && /^(https:\/\/|mailto:|\/(?!\/)|#)/.test(link[2]))
      return (
        <a
          key={i}
          href={link[2]}
          className="break-all text-primary underline underline-offset-4"
        >
          {inline(link[1])}
        </a>
      );
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function headingId(text: string) {
  const section = text.match(/^제\s*(\d+)\s*조(?:의(\d+))?/);
  return section
    ? `section-${section[1]}${section[2] ? `-${section[2]}` : ""}`
    : undefined;
}

/** Renders the limited Markdown used by the reviewed policy documents, without raw HTML. */
export function LegalContent({ content }: { content: string }) {
  const blocks = content.trim().split(/\n\s*\n/);
  return (
    <div className="space-y-5 break-words text-sm leading-7 text-foreground">
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.length >= 2 && /^\|[\s:|-]+\|$/.test(lines[1])) {
          const cells = (line: string) =>
            line
              .trim()
              .replace(/^\||\|$/g, "")
              .split("|")
              .map((cell) => cell.trim());
          return (
            <div
              key={i}
              className="overflow-x-auto rounded-lg border border-gray-200"
              tabIndex={0}
              aria-label="정책 비교 표"
            >
              <table className="w-full min-w-[32rem] border-collapse text-left text-xs leading-6">
                <thead className="bg-muted">
                  <tr>
                    {cells(lines[0]).map((cell, j) => (
                      <th
                        key={j}
                        scope="col"
                        className="border-b p-3 font-semibold"
                      >
                        {inline(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lines.slice(2).map((line, j) => (
                    <tr key={j}>
                      {cells(line).map((cell, k) => (
                        <td key={k} className="border-b p-3 align-top">
                          {inline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        const heading = block.match(/^(#{1,3}) (.+)$/);
        if (heading)
          return (
            <h2
              key={i}
              id={headingId(heading[2])}
              className="scroll-mt-24 pt-3 text-base font-semibold leading-7"
            >
              {inline(heading[2])}
            </h2>
          );
        if (lines.every((line) => /^\d+\. /.test(line)))
          return (
            <ol
              key={i}
              start={Number.parseInt(lines[0])}
              className="list-decimal space-y-2 pl-5"
            >
              {lines.map((line, j) => (
                <li key={j}>{inline(line.replace(/^\d+\. /, ""))}</li>
              ))}
            </ol>
          );
        if (lines.every((line) => /^- /.test(line)))
          return (
            <ul key={i} className="list-disc space-y-2 pl-5">
              {lines.map((line, j) => (
                <li key={j}>{inline(line.slice(2))}</li>
              ))}
            </ul>
          );
        return (
          <p key={i} className="whitespace-pre-wrap">
            {inline(block)}
          </p>
        );
      })}
    </div>
  );
}
