import * as v from "valibot";
import type { OchreRequestOptions } from "#/fetchers/request.js";
import { getErrorOutput } from "#/errors.js";
import { requestOchre } from "#/fetchers/request.js";
import { buildOcrLayerPath, buildOcrWordPath } from "#/ocr.js";
import { uuidSchema } from "#/schemas.js";
import { OCHRE_RESPONSE_PADDING, stringLiteral } from "#/xquery.js";

/**
Schema for the item OCR presence OCHRE API response
*/
const responseSchema = v.object({
  result: v.object({
    ochre: v.object({
      ocrPresence: v.object({
        found: v.optional(v.string(), "false"),
        hasOcr: v.optional(v.string(), "false"),
      }),
    }),
  }),
});

/**
Build an XQuery string to check whether an item has searchable OCR text

It reads the same document and the same layer and word paths as
`fetchItemOcrData`, so it reports text exactly when a search could match it.
A layer alone is not enough, because OCHRE keeps layers for pages with no
recognized text, such as a page holding only an illustration.
@param uuid - The UUID of the OCHRE item to check
@returns An XQuery string
*/
function buildXQuery(uuid: string): string {
  return `xquery version "1.0-ml";

let $ochre := doc(${stringLiteral(uuid)})/ochre
let $words := ${buildOcrWordPath(buildOcrLayerPath("$ochre"))}
return <ochre>${OCHRE_RESPONSE_PADDING}<ocrPresence found="{exists($ochre)}" hasOcr="{exists($words[normalize-space(@CONTENT) ne ""][1])}"/></ochre>`;
}

/**
Fetches whether an OCHRE item has OCR text to search

An item has OCR text when an OCR layer anywhere in its document, including
the layers of nested page Resources, holds at least one recognized word. Use
it to decide whether to offer a search before calling `fetchItemOcrData`,
since it stops at the first word instead of reading every page.

@param uuid - The UUID of the OCHRE item to check
@param options - Options for the fetch
@param options.fetch - The fetch function to use
@returns Whether the item has OCR text, and a null output on fetch/parse
errors or when the item does not exist
*/
export async function fetchItemHasOcr(
  uuid: string,
  options?: OchreRequestOptions,
): Promise<
  | { hasOcr: boolean; error: null; detailedError: null }
  | { hasOcr: null; error: string; detailedError: string }
> {
  try {
    const parsedUuid = v.parse(uuidSchema, uuid);

    const output = await requestOchre({
      xquery: buildXQuery(parsedUuid),
      schema: responseSchema,
      label: "OCHRE item OCR presence",
      options,
    });

    const { found, hasOcr } = output.result.ochre.ocrPresence;

    if (found !== "true") {
      throw new Error(`No OCHRE item found for UUID: ${parsedUuid}`, {
        cause: parsedUuid,
      });
    }

    return { hasOcr: hasOcr === "true", error: null, detailedError: null };
  } catch (error) {
    return {
      hasOcr: null,
      ...getErrorOutput(error, "Failed to check item OCR presence"),
    };
  }
}
