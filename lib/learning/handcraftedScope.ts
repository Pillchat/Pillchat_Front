import type { Catalog } from "./api";

export type HandcraftedSubject = Catalog["subjects"][number];
export type HandcraftedTopicFilter = { topicId?: string; topicIds?: string[] };

export const normalizeTopicIds = (ids: string[]) => [...new Set(ids)].sort();

export function handcraftedUnits(subject?: HandcraftedSubject) {
  const known = new Set(subject?.topics.map((topic) => topic.topicId));
  return (subject?.units ?? [])
    .map((unit) => ({
      ...unit,
      topicIds: normalizeTopicIds(unit.topicIds).filter((id) => known.has(id)),
    }))
    .filter((unit) => unit.topicIds.length > 0);
}

// null selects the whole subject; [] is an unfinished selection.
// Never drop an unsupported multi-topic filter: an old server could silently
// ignore topicIds and create an attempt across the entire subject.
export function handcraftedTopicFilter(
  subject: HandcraftedSubject,
  topicIds: string[] | null,
  supportsMultiple: boolean,
): HandcraftedTopicFilter | null {
  if (topicIds === null) return {};
  const ids = normalizeTopicIds(topicIds);
  if (
    !ids.length ||
    ids.some((id) => !subject.topics.some((topic) => topic.topicId === id))
  )
    return null;
  if (ids.length === 1) return { topicId: ids[0] };
  return supportsMultiple ? { topicIds: ids } : null;
}

export function handcraftedSelectionCount(
  subject: HandcraftedSubject,
  topicIds: string[] | null,
) {
  if (topicIds === null) return subject.availableCount;
  const selected = new Set(topicIds);
  return Math.min(
    subject.availableCount,
    subject.topics.reduce(
      (sum, topic) =>
        sum + (selected.has(topic.topicId) ? topic.availableCount : 0),
      0,
    ),
  );
}
