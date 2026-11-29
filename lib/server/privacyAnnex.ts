type AnnexEntry = {
  processor: string;
  data: string;
  purpose: string;
  countries: string;
  retention: string;
  deletion: string;
};

const fields = [
  "processor",
  "data",
  "purpose",
  "countries",
  "retention",
  "deletion",
] as const;

export function parsePrivacyAnnex(
  raw: string | undefined,
): AnnexEntry[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    if (
      !parsed.every(
        (row) =>
          row !== null &&
          typeof row === "object" &&
          fields.every((field) => {
            const text: unknown = (row as Record<string, unknown>)[field];
            return (
              typeof text === "string" &&
              text.trim().length > 0 &&
              !/(미확인|미정|추후\s*(확인|기재)|확인\s*중|\bTBD\b|\bunknown\b)/i.test(
                text,
              )
            );
          }),
      )
    )
      return null;
    return parsed as AnnexEntry[];
  } catch {
    return null;
  }
}
