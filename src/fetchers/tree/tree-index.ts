/* eslint-disable unicorn/no-incorrect-template-string-interpolation */
import * as v from "valibot";
import type {
  FetchBaseOptions,
  FetchLanguages,
  FetchRuntimeOptions,
  ParserOptions,
} from "#/parsers/helpers.js";
import type { TreeIndexEntry } from "#/types/index.js";
import type { XMLTreeIndexEntry } from "#/xml/types.js";
import type { OchreContentLanguage } from "#/xquery.js";
import { getErrorOutput } from "#/errors.js";
import { requestOchre } from "#/fetchers/request.js";
import { parseContentLike } from "#/parsers/helpers.js";
import { parseIdentification } from "#/parsers/index.js";
import {
  parseRequestedLanguages,
  resolveContentLanguages,
} from "#/parsers/languages.js";
import { uuidSchema } from "#/schemas.js";
import { XMLTreeIndexData as XMLTreeIndexDataSchema } from "#/xml/schemas.js";
import {
  compileOchreQuery,
  getContentLanguage,
  OCHRE_RESPONSE_PADDING,
  stringLiteral,
} from "#/xquery.js";

/**
Build an XQuery string projecting a Tree onto its index

Every heading keeps its name and abbreviation, and every item keeps only what
an index shows: its UUID, category, type, label, abbreviation and
description. Items nest under items of their own category, which is how a
recursive hierarchy holds them, and headings and items stay in Tree order.
@param uuid - The UUID of the Tree
@param contentLanguage - The one language to keep, or null to keep every language
@returns An XQuery string
*/
function buildXQuery(
  uuid: string,
  contentLanguage: OchreContentLanguage | null,
): string {
  return compileOchreQuery({
    contentLanguage,
    declarations: [
      `declare function local:index-entries($nodes as element()*) as element()* {
  for $node in $nodes
  let $name := local-name($node)
  return
    if ($name = "heading")
    then <indexEntry kind="heading" name="{$node/@name}">{
      $node/@abbreviation,
      local:index-entries($node/*)
    }</indexEntry>
    else if (exists($node/@uuid) and exists($node/identification))
    then <indexEntry kind="item" category="{$name}">{
      $node/@uuid,
      $node/@type,
      <identification>{$node/identification/label, $node/identification/abbreviation}</identification>,
      $node/description,
      local:index-entries($node/*[local-name() = ($name, "heading")])
    }</indexEntry>
    else ()
};`,
    ],
    body: ({ omitSupplemental }) => `
let $uuid-query := cts:element-attribute-value-query(xs:QName("ochre"), xs:QName("uuid"), ${stringLiteral(uuid)}, "exact")
let $tree := cts:search(fn:collection("ochre/tree")/ochre, $uuid-query)[1]/tree
return
  <ochre>${OCHRE_RESPONSE_PADDING}
    <treeIndex found="{exists($tree)}">{local:index-entries(${omitSupplemental("$tree/items/*")})}</treeIndex>
  </ochre>`,
  });
}

function parseTreeIndexEntries<T extends ReadonlyArray<string>>(
  rawEntries: ReadonlyArray<XMLTreeIndexEntry>,
  options: ParserOptions<T>,
): Array<TreeIndexEntry<T>> {
  const entries: Array<TreeIndexEntry<T>> = [];
  for (const rawEntry of rawEntries) {
    const childEntries = parseTreeIndexEntries(
      rawEntry.indexEntry ?? [],
      options,
    );

    if (rawEntry.kind === "heading") {
      entries.push({
        kind: "heading",
        name: rawEntry.name,
        abbreviation: rawEntry.abbreviation ?? null,
        entries: childEntries,
      });
      continue;
    }

    const { label, abbreviation } = parseIdentification(
      rawEntry.identification,
      options,
    );
    const description = parseContentLike(rawEntry.description, options);

    entries.push({
      kind: "item",
      uuid: rawEntry.uuid,
      category:
        rawEntry.category === "variable"
          ? "propertyVariable"
          : rawEntry.category === "value"
            ? "propertyValue"
            : rawEntry.category,
      type: rawEntry.type ?? null,
      label,
      abbreviation,
      description:
        description != null &&
        description.getText(description.getDefaultLanguage()).trim() !== ""
          ? description
          : null,
      entries: childEntries,
    });
  }

  return entries;
}

/**
Fetches the index of an OCHRE Tree: its headings and items, nested as the
Tree nests them, with only the fields an index shows

Reads Trees of any category, including the text, dictionary and writing
system categories the SDK does not parse as items yet, and stays small for a
Tree whose items carry full records, since the projection runs inside OCHRE.

@param uuid - The UUID of the Tree
@param options - Options for the fetch
@param options.languages - Language codes to parse. Inline arrays preserve literal types automatically.
@param options.fetch - The fetch function to use
@returns The Tree's top-level index entries, or an error message if the fetch/parse fails or the Tree does not exist
*/
export async function fetchTreeIndex<
  const TLanguages extends ReadonlyArray<string> | undefined = undefined,
>(
  uuid: string,
  options?: FetchBaseOptions<TLanguages>,
): Promise<
  | {
      entries: Array<TreeIndexEntry<FetchLanguages<TLanguages>>>;
      error: null;
      detailedError: null;
    }
  | { entries: null; error: string; detailedError: string }
>;
export async function fetchTreeIndex(
  uuid: string,
  options?: FetchRuntimeOptions,
): Promise<
  | {
      entries: Array<TreeIndexEntry<ReadonlyArray<string>>>;
      error: null;
      detailedError: null;
    }
  | { entries: null; error: string; detailedError: string }
> {
  try {
    const parsedUuid = v.parse(uuidSchema, uuid);
    const requestedLanguages = parseRequestedLanguages(options?.languages);

    const output = await requestOchre({
      xquery: buildXQuery(parsedUuid, getContentLanguage(options)),
      schema: XMLTreeIndexDataSchema,
      label: "OCHRE Tree index",
      options,
    });

    const { treeIndex } = output.result.ochre;
    if (treeIndex.found !== "true") {
      throw new Error(`No OCHRE Tree found for UUID: ${parsedUuid}`, {
        cause: parsedUuid,
      });
    }

    const languages = resolveContentLanguages(treeIndex, requestedLanguages);
    const entries = parseTreeIndexEntries(treeIndex.indexEntry ?? [], {
      languages,
    });

    return { entries, error: null, detailedError: null };
  } catch (error) {
    return {
      entries: null,
      ...getErrorOutput(error, "Failed to fetch OCHRE Tree index"),
    };
  }
}
