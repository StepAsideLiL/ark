import fixture01 from "../../../packages/editor/test/fixtures/01-headings.md" with { type: "text" };
import fixture02 from "../../../packages/editor/test/fixtures/02-paragraphs.md" with { type: "text" };
import fixture03 from "../../../packages/editor/test/fixtures/03-empty.md" with { type: "text" };
import fixture04 from "../../../packages/editor/test/fixtures/04-inline-marks.md" with { type: "text" };
import fixture05 from "../../../packages/editor/test/fixtures/05-lists.md" with { type: "text" };
import fixture06 from "../../../packages/editor/test/fixtures/06-blockquote.md" with { type: "text" };
import fixture07 from "../../../packages/editor/test/fixtures/07-code-blocks.md" with { type: "text" };
import fixture08 from "../../../packages/editor/test/fixtures/08-table.md" with { type: "text" };
import fixture09 from "../../../packages/editor/test/fixtures/09-escaped.md" with { type: "text" };
import fixture10 from "../../../packages/editor/test/fixtures/10-long-lines.md" with { type: "text" };
import fixture11 from "../../../packages/editor/test/fixtures/11-hard-breaks.md" with { type: "text" };
import fixture12 from "../../../packages/editor/test/fixtures/12-mixed-nesting.md" with { type: "text" };
import fixture13 from "../../../packages/editor/test/fixtures/13-horizontal-rule.md" with { type: "text" };
import fixture14 from "../../../packages/editor/test/fixtures/14-task-list.md" with { type: "text" };
import fixture15 from "../../../packages/editor/test/fixtures/15-deep-blockquote.md" with { type: "text" };
import fixture16 from "../../../packages/editor/test/fixtures/16-links.md" with { type: "text" };
import fixture17 from "../../../packages/editor/test/fixtures/17-order-start.md" with { type: "text" };
import fixture18 from "../../../packages/editor/test/fixtures/18-code-meta.md" with { type: "text" };
import fixture19 from "../../../packages/editor/test/fixtures/19-empty-inlines.md" with { type: "text" };

export interface SampleDocument {
  id: string;
  label: string;
  markdown: string;
}

const fixtureEntries: ReadonlyArray<readonly [string, string]> = [
  ["01-headings.md", fixture01],
  ["02-paragraphs.md", fixture02],
  ["03-empty.md", fixture03],
  ["04-inline-marks.md", fixture04],
  ["05-lists.md", fixture05],
  ["06-blockquote.md", fixture06],
  ["07-code-blocks.md", fixture07],
  ["08-table.md", fixture08],
  ["09-escaped.md", fixture09],
  ["10-long-lines.md", fixture10],
  ["11-hard-breaks.md", fixture11],
  ["12-mixed-nesting.md", fixture12],
  ["13-horizontal-rule.md", fixture13],
  ["14-task-list.md", fixture14],
  ["15-deep-blockquote.md", fixture15],
  ["16-links.md", fixture16],
  ["17-order-start.md", fixture17],
  ["18-code-meta.md", fixture18],
  ["19-empty-inlines.md", fixture19],
];

function toLabel(id: string): string {
  return id
    .replace(/^\d+-/, "")
    .replace(/\.md$/, "")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

/** Fixture documents exposed in the playground sample dropdown. */
export const samples: SampleDocument[] = fixtureEntries
  .map(([id, markdown]) => ({
    id,
    label: toLabel(id),
    markdown,
  }))
  .toSorted((a, b) => a.id.localeCompare(b.id));

export const defaultSample: SampleDocument = samples.find(
  (sample) => sample.id === "04-inline-marks.md",
) ??
  samples[0] ?? {
    id: "fallback",
    label: "Fallback",
    markdown: "# ARK Playground\n\nStart typing here.",
  };
