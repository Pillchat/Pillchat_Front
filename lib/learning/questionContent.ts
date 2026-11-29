type QuestionTextPart = { kind: "prompt" | "reference"; text: string };

// Bracketed section headings introduce reference data, regardless of their
// wording. Only explicit question headings return to the prompt role.
const promptHeading =
  /^(?:(?:문제|질문|물음|문항)(?:본문|내용)?(?:\d+번?)?|Q\d*)$/i;

/** Some published stems contain reference sections instead of a separate field.
 * Preserve every character and the source order; only assign presentation roles.
 */
export function questionTextParts(text: string): QuestionTextPart[] {
  const lines = text.split(/(\r\n|\r|\n)/);
  const parts: QuestionTextPart[] = [];
  let kind: QuestionTextPart["kind"] = "prompt";
  for (let index = 0; index < lines.length; index += 2) {
    const line = lines[index];
    const heading = line.match(/^\s*\[([^\]\r\n]+)\]/)?.[1].replace(/\s/g, "");
    if (heading) {
      kind = promptHeading.test(heading) ? "prompt" : "reference";
    } else if (
      kind === "reference" &&
      /(?:[?？]|(?:고르|선택하|답하|쓰|작성하|설명하)시오[.!。]?)\s*$/.test(
        line,
      )
    ) {
      // A question may follow the reference data without an explicit heading.
      kind = "prompt";
    }
    const chunk = line + (lines[index + 1] ?? "");
    if (!chunk) continue;
    const previous = parts.at(-1);
    if (previous?.kind === kind) previous.text += chunk;
    else parts.push({ kind, text: chunk });
  }
  return parts;
}
