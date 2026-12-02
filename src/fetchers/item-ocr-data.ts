/* eslint-disable unicorn/no-incorrect-template-string-interpolation */
import * as v from "valibot";
import type { OchreRequestOptions } from "#/fetchers/request.js";
import type { OcrMatch, OcrString } from "#/types/index.js";
import { getErrorOutput } from "#/errors.js";
import { requestOchre } from "#/fetchers/request.js";
import { buildOcrLayerPath, buildOcrWordPath } from "#/ocr.js";
import { itemOcrDataParametersSchema } from "#/schemas.js";
import { OCHRE_RESPONSE_PADDING, stringLiteral } from "#/xquery.js";

const OCR_STRING_VERTEX_REGEX =
  /\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;

/**
Schema for a single OCR string of a match in the OCHRE API response
*/
const ocrStringSchema = v.object({
  content: v.optional(v.string(), ""),
  x: v.optional(v.string(), ""),
  y: v.optional(v.string(), ""),
  width: v.optional(v.string(), ""),
  height: v.optional(v.string(), ""),
  vertices: v.optional(v.string(), ""),
});

/**
Schema for a single OCR match in the OCHRE API response
*/
const ocrMatchSchema = v.object({
  id: v.string(),
  resourceUuid: v.optional(v.string(), ""),
  pageNumber: v.optional(v.string(), ""),
  text: v.optional(v.string(), ""),
  before: v.optional(v.string(), ""),
  after: v.optional(v.string(), ""),
  isTruncatedBefore: v.optional(v.string(), "false"),
  isTruncatedAfter: v.optional(v.string(), "false"),
  ocrString: v.optional(v.union([v.array(ocrStringSchema), ocrStringSchema])),
});

/**
Schema for the item OCR data OCHRE API response
*/
const responseSchema = v.object({
  result: v.object({
    ochre: v.object({
      ocrMatches: v.object({
        found: v.optional(v.string(), "false"),
        ocrMatch: v.optional(
          v.union([v.array(ocrMatchSchema), ocrMatchSchema]),
        ),
      }),
    }),
  }),
});

function getSearchTerms(parameters: {
  value: string;
  isCaseSensitive: boolean;
}): Array<string> {
  const { value, isCaseSensitive } = parameters;
  const terms: Array<string> = [];

  for (const term of value.split(/\s+/u)) {
    if (term !== "") {
      terms.push(isCaseSensitive ? term : term.toLocaleLowerCase("en-US"));
    }
  }

  return terms;
}

function parseOcrNumber(value: string): number | null {
  const trimmedValue = value.trim();

  if (trimmedValue === "") {
    return null;
  }

  const numericValue = Number(trimmedValue);

  return Number.isFinite(numericValue) ? numericValue : null;
}

function parseOcrStringVertices(
  value: string,
): Array<{ x: number; y: number }> {
  const vertices: Array<{ x: number; y: number }> = [];

  for (const match of value.matchAll(OCR_STRING_VERTEX_REGEX)) {
    const x = Number(match[1]);
    const y = Number(match[2]);

    if (Number.isFinite(x) && Number.isFinite(y)) {
      vertices.push({ x, y });
    }
  }

  return vertices;
}

function toArray<T>(value: T | Array<T> | undefined): Array<T> {
  if (value == null) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

/**
Build an XQuery string to fetch the OCR matches of an item from the OCHRE API

The `<ocr>` layer is marked supplemental, so it is deliberately read without
the supplemental stripping the other fetchers apply. Word nodes are projected
at any depth, because OCHRE does not guarantee the shape of the surrounding
hierarchy.

Each layer is one page. A layer is skipped unless every term occurs somewhere
in its joined word text, which is a superset of every phrase match, so pages
without a match never pay for word-by-word matching. On the remaining pages
the words are read into a sequence once, a phrase is matched only from the
words matching its first term, and the context is sliced out of the sequence
by position rather than walked along the `preceding` and `following` axes.

A hyphenated word is split over two word nodes that both carry the whole
form in `SUBS_CONTENT`. The two nodes are read as one word, so a phrase
spanning a hyphenated word still lines up term by term, and the hyphenation
check only runs on pages that carry a `SUBS_TYPE` at all.

A match's ID joins the requested UUID, the position of its layer in the item,
and the position of its first word node in that layer. A phrase starts at
most one match per word, so the ID is unique, and it reads only document
positions, so it holds for any OCR source and repeats on every fetch.

The matches are wrapped in an `<ocrMatches>` element carrying a `found`
flag, which tells "no such item" apart from "no matches".
@param parameters - The parameters for the fetch
@param parameters.uuid - The UUID of the OCHRE item to read the OCR layer of
@param parameters.terms - The search terms to match, in phrase order, already lowercased for case-insensitive matching
@param parameters.matchMode - Whether a term has to be contained in its word or equal it
@param parameters.isCaseSensitive - Whether matching is case sensitive
@param parameters.contextWordCount - The number of words of context to return on either side of a match, or 0 for none
@returns An XQuery string
*/
function buildXQuery(parameters: {
  uuid: string;
  terms: Array<string>;
  matchMode: "includes" | "exact";
  isCaseSensitive: boolean;
  contextWordCount: number;
}): string {
  const { uuid, terms, matchMode, isCaseSensitive, contextWordCount } =
    parameters;

  const fold = (expression: string): string =>
    isCaseSensitive ? expression : `lower-case(${expression})`;
  const keyExpression =
    matchMode === "exact" ? `normalize-space(${fold("$text")})` : fold("$text");
  const matchExpression =
    matchMode === "exact"
      ? "$keys[$index + $offset - 1] eq $terms[$offset]"
      : "contains($keys[$index + $offset - 1], $terms[$offset])";
  const contextAttributes =
    contextWordCount > 0
      ? `
      before="{string-join(subsequence($texts, max(($index - ${contextWordCount}, 1)), min(($index - 1, ${contextWordCount}))), " ")}"
      after="{string-join(subsequence($texts, $last + 1, ${contextWordCount}), " ")}"
      isTruncatedBefore="{$index - ${contextWordCount} gt 1}"
      isTruncatedAfter="{$last + ${contextWordCount} lt $textCount}"`
      : "";

  return `xquery version "1.0-ml";

declare variable $terms := (${terms.map((term) => stringLiteral(term)).join(", ")});
declare variable $termCount := count($terms);

declare function local:joins-previous($words as element()*, $index as xs:integer) as xs:boolean {
  let $word := $words[$index]
  let $previous := $words[$index - 1]
  let $whole := string($word/@SUBS_CONTENT)
  return $whole ne ""
    and string($word/@SUBS_TYPE) eq "HypPart2"
    and string($previous/@SUBS_TYPE) eq "HypPart1"
    and string($previous/@SUBS_CONTENT) eq $whole
};

let $ochre := doc(${stringLiteral(uuid)})/ochre
let $ocrMatches :=
  for $layer at $layerIndex in ${buildOcrLayerPath("$ochre")}
  let $words := ${buildOcrWordPath("$layer")}
  let $layerText := ${fold('string-join(($words/@CONTENT, $words/@SUBS_CONTENT), " ")')}
  where (every $term in $terms satisfies contains($layerText, $term))
  return
    let $wordCount := count($words)
    let $heads :=
      if (exists($words/@SUBS_TYPE))
      then
        for $index in (1 to $wordCount)
        where not(local:joins-previous($words, $index))
        return $index
      else (1 to $wordCount)
    let $texts :=
      for $head in $heads
      let $word := $words[$head]
      return string(($word/@SUBS_CONTENT[. ne ""], $word/@CONTENT)[1])
    let $keys := for $text in $texts return ${keyExpression}
    let $textCount := count($texts)
    let $owner := $layer/ancestor::*[local-name(.) = "resource"][1]
    let $pageNumber :=
      if (exists($owner))
      then count($owner/preceding-sibling::*[local-name(.) = "resource"]) + 1
      else ()
    for $index in (1 to $textCount - $termCount + 1)
    where (every $offset in (1 to $termCount) satisfies ${matchExpression})
    return
      let $last := $index + $termCount - 1
      let $firstWord := $heads[$index]
      let $lastWord := if ($last lt $textCount) then $heads[$last + 1] - 1 else $wordCount
      return <ocrMatch
        id="{concat(${stringLiteral(uuid)}, ":", $layerIndex, ":", $firstWord)}"
        resourceUuid="{string($owner/@uuid)}"
        pageNumber="{$pageNumber}"
        text="{string-join(subsequence($texts, $index, $termCount), " ")}"${contextAttributes}>{
        for $string in subsequence($words, $firstWord, $lastWord - $firstWord + 1)
        return <ocrString
          content="{string($string/@CONTENT)}"
          x="{string($string/@HPOS)}"
          y="{string($string/@VPOS)}"
          width="{string($string/@WIDTH)}"
          height="{string($string/@HEIGHT)}"
          vertices="{string($string/@VERTICES)}"/>
      }</ocrMatch>

return <ochre>${OCHRE_RESPONSE_PADDING}<ocrMatches found="{exists($ochre)}">{$ocrMatches}</ocrMatches></ochre>`;
}

/**
Fetches the OCR matches of an OCHRE item for a search value

Resources may carry an `<ocr>` layer whose internal hierarchy is irregular
and therefore not parsed. Only its word nodes are read, wherever they occur
in that subtree. A word node is any element named `String` or `string` in
any namespace, and matching reads its `CONTENT` attribute, or its
`SUBS_CONTENT` attribute when the word is hyphenated across two lines.

Each word node holds a single OCR word, so the search value is split on
whitespace and read as a phrase: a match is a run of consecutive words in
which each word matches its term, so a single-term search matches every word
that matches the term. Every OCR layer is one page, and nested child Resources are
searched too, with `resourceUuid` and `pageNumber` naming the page each
match is on. Matches are returned in document order.

@param uuid - The UUID of the OCHRE item to read the OCR layer of
@param value - The search value, matched as a phrase of whitespace-separated terms
@param options - Options for the fetch
@param options.matchMode - Whether each term has to be contained in its word ("includes", the default) or equal it ("exact")
@param options.isCaseSensitive - Whether matching is case sensitive, defaulting to false
@param options.contextWordCount - The number of words of context to return on either side of each match, within its page, defaulting to 0 for no context
@param options.fetch - The fetch function to use
@returns The OCR matches, an empty array when the item has no OCR layer or
nothing matches, and a null output on fetch/parse errors
*/
export async function fetchItemOcrData(
  uuid: string,
  value: string,
  options?: OchreRequestOptions & {
    matchMode?: "includes" | "exact";
    isCaseSensitive?: boolean;
    contextWordCount?: number;
  },
): Promise<
  | { ocrMatches: Array<OcrMatch>; error: null; detailedError: null }
  | { ocrMatches: null; error: string; detailedError: string }
> {
  try {
    const parameters = v.parse(itemOcrDataParametersSchema, {
      uuid,
      value,
      matchMode: options?.matchMode,
      isCaseSensitive: options?.isCaseSensitive,
      contextWordCount: options?.contextWordCount,
    });

    const xquery = buildXQuery({
      uuid: parameters.uuid,
      terms: getSearchTerms({
        value: parameters.value,
        isCaseSensitive: parameters.isCaseSensitive,
      }),
      matchMode: parameters.matchMode,
      isCaseSensitive: parameters.isCaseSensitive,
      contextWordCount: parameters.contextWordCount,
    });

    const output = await requestOchre({
      xquery,
      schema: responseSchema,
      label: "OCHRE item OCR data",
      options,
    });

    const { found, ocrMatch } = output.result.ochre.ocrMatches;

    if (found !== "true") {
      throw new Error(`No OCHRE item found for UUID: ${parameters.uuid}`, {
        cause: parameters.uuid,
      });
    }

    const ocrMatches: Array<OcrMatch> = [];

    for (const parsedOcrMatch of toArray(ocrMatch)) {
      const strings: Array<OcrString> = Array.from(
        toArray(parsedOcrMatch.ocrString),
        (parsedOcrString) => ({
          content: parsedOcrString.content,
          x: parseOcrNumber(parsedOcrString.x),
          y: parseOcrNumber(parsedOcrString.y),
          width: parseOcrNumber(parsedOcrString.width),
          height: parseOcrNumber(parsedOcrString.height),
          vertices: parseOcrStringVertices(parsedOcrString.vertices),
        }),
      );

      ocrMatches.push({
        id: parsedOcrMatch.id,
        resourceUuid:
          parsedOcrMatch.resourceUuid !== ""
            ? parsedOcrMatch.resourceUuid
            : null,
        pageNumber: parseOcrNumber(parsedOcrMatch.pageNumber),
        text: parsedOcrMatch.text,
        strings,
        context:
          parameters.contextWordCount > 0
            ? {
                before: parsedOcrMatch.before,
                after: parsedOcrMatch.after,
                isTruncatedBefore: parsedOcrMatch.isTruncatedBefore === "true",
                isTruncatedAfter: parsedOcrMatch.isTruncatedAfter === "true",
              }
            : null,
      });
    }

    return { ocrMatches, error: null, detailedError: null };
  } catch (error) {
    return {
      ocrMatches: null,
      ...getErrorOutput(error, "Failed to fetch item OCR data"),
    };
  }
}
