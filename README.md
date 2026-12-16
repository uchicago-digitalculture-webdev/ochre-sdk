# OCHRE SDK

`ochre-sdk` is a TypeScript package for reading data from
[OCHRE](https://ochre.uchicago.edu/) (Online Cultural and Historical Research
Environment). It fetches OCHRE XML/XQuery responses, validates the payloads, and
parses them into typed objects that are easier to use in web applications,
digital collections, and research tools.

The package focuses on the public OCHRE v2 API and exposes higher-level helpers
for items, linked items, galleries, Set search results, Set facets, website
presentation records, multilingual text, and property access.

## Installation

```sh
npm install ochre-sdk
```

Use the equivalent command for your package manager if you do not use npm.

`ochre-sdk` is published as an ESM package. The runtime must provide `fetch`, or
you can pass a custom fetch implementation through each fetcher's `options.fetch`
field.

## Quick Start

```ts
import { fetchItem } from "ochre-sdk";

const result = await fetchItem("<item-uuid>", {
  category: "resource",
  languages: ["eng"],
});

if (result.error != null) {
  throw new Error("Failed to fetch item", { cause: result.error });
}

console.log(result.item.identification.label.getText("eng"));
```

Every fetcher returns a success/error object. On success, the parsed value is
present and `error` is `null`; on failure, the parsed value is `null` and
`error` contains the message.

## Core API

- `fetchItem(uuid, options)` fetches and parses a single OCHRE item of any category, including texts and the dictionary, discourse, epigraphic, and script units. A script unit also carries its allographs (each written form of the sign, with its glyph, its font, and the strokes of its drawing in the order they are drawn). Passing
  `category` as a single category narrows the returned TypeScript type to that
  category; passing an array narrows it to any category in that list and lets the
  parser resolve the actual category from the payload. `containedItemCategory`
  controls how nested Tree or Set contents are parsed. For large recursive item
  categories, pass `shouldOmitEmbeddedItems: true` to fetch the top-level item
  without its embedded item hierarchy.
- `fetchItemChildren(uuid, options)` fetches only the direct child items for an
  OCHRE item UUID. Passing
  `category` lets the XQuery search only the matching OCHRE collection.
- `fetchItemLinks(uuid, options)` fetches items linked from a source item and
  parses them as embedded OCHRE items.
- `fetchItemOcrData(uuid, value, options)` searches the OCR text of an item and returns each match with its page, the positioned words you need to draw hit boxes over the scanned page, and, if you ask for it, the words around the match for a result snippet.
- `fetchItemHasOcr(uuid, options)` tells you whether an item has OCR text you can search, which is what you need to decide whether to offer a search before you run one.
- `fetchWebsite(abbreviation, options)` fetches an OCHRE website presentation
  record, including pages, segments, components, navigation, footer, sidebar,
  style, collection, and item-page configuration.
- `fetchItems(params, containedItemCategories, options)` fetches one page of the items a Set or a Tree holds, with typed query and sort support. Pass `container: "set"` or `container: "tree"` with the container UUIDs in `scopeUuids`. Tree items nested under headings come back flat, in document order, with the Tree's publication date filling in for any item that has none. You can also use it to read a Tree too large to fetch whole.
- `fetchItemLocations(params, options)` fetches the identification, coordinates, and chosen property values of every Set or Tree item matching a query without paging, scoped by `setScopeUuids`, `treeScopeUuids`, or both, and each item lists the scope Sets and Trees it belongs to, which lets a map draw one layer per Set or Tree while a list pages through the same query. When an item has coordinates from several properties, such as a place of birth and a place of death, pass `coordinatesPropertyVariableUuids` to keep only the coordinates that came from those property variables; a map component lists the ones it was set up to use in `coordinatesProperties`.
- `fetchTreeIndex(uuid, options)` fetches the index of a Tree: its headings and items, nested as the Tree nests them and in Tree order, with only what an index shows (each heading's name and abbreviation, and each item's UUID, category, type, label, abbreviation, and description). The result stays small for a Tree whose items carry full records, because OCHRE builds the index before it sends it.
- `fetchPropertyValues(params, options)` fetches property-value facets, plus optional bibliography and period attribute facets, for the same `container`, `scopeUuids`, and query model.

## Multilingual Text

OCHRE text fields are represented with `MultilingualString`. It preserves plain
text and rich text renderings, supports language fallback, and exposes helpers
for exact-language access when consumers need stricter behavior.

```ts
const title = result.item.identification.label;

title.getText("eng");
title.getRichText("eng");
title.getExactText("tur");
title.getAvailableLanguages();
```

Reads come in three widths. `getText` and `getRichText` resolve one entry through the language fallback, `getExactText` and `getExactRichText` skip the fallback, and `getEntries`, `getTexts` and `getExactTexts` return every entry when OCHRE carried more than one for a language.

Two questions look alike and are not the same. `isEmpty()` asks whether any language carries an entry at all. `hasContent()` asks whether any entry in any language holds text that is not whitespace, which is what a caller deciding whether to render something wants, because OCHRE does serve fields holding a single blank entry.

```ts
title.isEmpty();
title.hasContent();
title.hasLanguage("tur");
title.hasAliases();
title.isNonLinguistic();

title.getAvailableLanguages(); // languages that carry content
title.getSupportedLanguages(); // languages the string was built to hold
```

OCHRE publishes `zxx` content in two senses, and the string tells them apart by the only thing that distinguishes them: whether another language stands beside it. Beside a field's languages, `zxx` content names the same thing again, so it is read as aliases (`getAliases()`). Standing alone, it is the text itself in no language, such as an identifier, so it is read as non-linguistic text: `isNonLinguistic()` is true, every language reads it through `getText`, and it has no aliases. Every string, however it is built or edited, follows the same rule, so adding a language to a non-linguistic string turns its text into aliases, as the same content would be read.

Writes return a new string and never mutate the original.

```ts
title.with("tur", "Başlık");
title.with("tur", "another entry", { shouldAppend: true });
title.without("tur");
title.withAliases(["ABC"]);

title.mapText((text) => text.trim());
title.filterEntries((entry) => entry.isPrimary);
```

`mapText` runs against plain text and rebuilds each entry's rich text from the result, so a transform cannot corrupt the markup OCHRE wrote. A transform that needs to keep or rewrite markup returns `{ text, richText }` instead of a string.

For reusable language tuples, use `defineLanguages` to keep runtime validation
and literal TypeScript inference together.

```ts
import { defineLanguages, fetchWebsite } from "ochre-sdk";

const languages = defineLanguages("eng", "tur");
const result = await fetchWebsite("uchicago-node", { languages });
```

## Language Codes

OCHRE publishes ISO 639-2 language codes in their bibliographic (B) form, the Library of Congress MARC convention, and every language the SDK reads or accepts uses them: `per` for Persian, not ISO 639-3 `fas`, and likewise `fre`, `chi` and `ger`. There are three exceptions: the ISO 639-3 identifier where ISO 639-2 has no code (`yua`, `lzh`), the terminology (T) form for Dutch (`nld`, not `dut`), and a few codes of OCHRE's own for transliterations and vocabularies (`ota-xlt`, `rel`), some of which collide with unrelated ISO 639-3 languages. Requests in any other code are rejected, with the OCHRE code to use when one exists.

`OCHRE_LANGUAGES` maps every code OCHRE publishes to its name, what it tags (a `language`, a `transliteration`, a `vocabulary` or `non-linguistic` content), the standard the code itself is taken from (`iso639-2b`, or one of the exceptions: `iso639-3`, `iso639-2t` or `ochre`), its ISO 639-3 identifier and the BCP 47 tag to give `Intl` or an HTML `lang` attribute. Either standard is `null` when none fits.

```ts
import { getOchreLanguage, getOchreLanguageCode } from "ochre-sdk";

getOchreLanguage("per"); // { name: "Persian", kind: "language", standard: "iso639-2b", iso639_3: "fas", bcp47: "fa" }
getOchreLanguage("ota-xlt")?.bcp47; // "ota-Latn-t-ota-arab"
getOchreLanguageCode("fas"); // "per"
```

## Item Queries

`fetchItems` and `fetchPropertyValues` accept a recursive `Query` tree. Each leaf query can target full text, specific fields, property values, bibliographies, periods, notes, images, and other supported OCHRE search surfaces.

```ts
import { fetchItems, type Query } from "ochre-sdk";

const queries: Query = {
  target: "string",
  value: "Chicago",
  matchMode: "includes",
  isCaseSensitive: false,
  language: "eng",
};

const result = await fetchItems(
  {
    container: "set",
    scopeUuids: ["<set-uuid>"],
    queries,
    page: 1,
    pageSize: 48,
  },
  ["resource", "bibliography"],
  { languages: ["eng"] },
);
```

Use `fetchPropertyValues` with the same query shape when you need facet data for a filtered result set.

Sort by distance from a point with `{ target: "distance", latitude, longitude }`. Items are ordered by their first point, or by the center of their first plane (items without coordinates come last).

A Tree takes the same `Query` tree and the same sort options, because both containers compile the same query model against their own searchable path. The difference is in what the payload carries: OCHRE publishes Tree items as identification-only stubs unless the Tree is published with item properties, so a `property` query or a `propertyValue` sort works only on a Tree that carries them.

```ts
import { fetchItems } from "ochre-sdk";

const result = await fetchItems(
  {
    container: "tree",
    scopeUuids: ["<tree-uuid>"],
    sort: { target: "title" },
    page: 1,
  },
  ["concept"],
  { languages: ["eng"] },
);
```

### OCR Text Queries

The `ocr` target searches the OCR text layer of the Resource items in a Set. It takes no `language`, because OCR text carries none.

```ts
const queries: Query = {
  and: [
    {
      target: "ocr",
      value: "Cappaert",
      matchMode: "includes",
      isCaseSensitive: false,
    },
    {
      target: "title",
      value: "Convocation",
      matchMode: "includes",
      isCaseSensitive: false,
      language: "eng",
    },
  ],
};
```

Every word node in that layer holds a single OCR word in its `CONTENT` attribute, so `includes` matches each search term as its own word anywhere in the layer, in any order, with `*` and `?` wildcards supported. `exact` instead matches the terms as a run of adjacent whole words, so `"THE COLLEGE"` matches a page carrying that phrase but not one where the two words merely appear apart. An item matches when the OCR layer of the item itself or of any of its child Resources matches.

Set item projections do not carry the OCR layer, so an `ocr` leaf is resolved by an extra index-only search over the Resource documents whose matching UUIDs are then joined back onto the Set items. It still composes with `and`, `or`, and `isNegated` like any other leaf, and repeating the same OCR search inside one tree only costs one search.

## OCR Data

A Resource can carry an `<ocr>` layer with the positioned output of an OCR run, and a multi-page document usually keeps one layer on each of its child Resources, one per page. The node hierarchy inside a layer is irregular and is not parsed, but any word node within it, at any depth, is read as one positioned OCR string. A word node is any element named `String` or `string` in any namespace, and its text comes from the `CONTENT` attribute rather than from the element's text content.

```ts
import { fetchItemOcrData } from "ochre-sdk";

const result = await fetchItemOcrData("<item-uuid>", "Madeline", {
  contextWordCount: 8,
});

for (const match of result.ocrMatches ?? []) {
  console.log(
    match.pageNumber,
    match.context?.before,
    match.text,
    match.context?.after,
  );
}
```

Because a word node holds a single OCR word, matching runs against each word, which defaults to case-insensitive `includes`, and the search value is split on whitespace and matched as a phrase. A match is a run of consecutive words in which the first word matches the first term, the second word matches the second term, and so on. With `includes`, each word only has to contain its term, so searching for `"whitman madeline"` finds `Whitman, Madeline` despite the comma, while `exact` requires each word to equal its term. Searching for `"Chicago University"` does not match `University of Chicago`, and a single-term search matches every word that matches the term, each as its own match. Matches come back in document order, and an item with no OCR layer, or with no matches, returns an empty array, though requesting an item that does not exist is an error.

To check whether a search is worth offering at all, call `fetchItemHasOcr`, which reads the same layers as `fetchItemOcrData`, including the layers on nested page Resources, and returns `hasOcr: true` as soon as it finds one recognized word, so it stays fast on long documents. Like the search, it returns an error when the item does not exist. An item can carry OCR layers without any text, such as a scanned page that only holds an illustration, and for such an item `hasOcr` is `false`, because a search could never match.

Every match has an `id` that is unique among the matches of the requested item and stays the same for the same match on every fetch, as long as the page's OCR layer is unchanged. It is built from where the match sits in the document, not from its geometry or text, which means you can use it as a key for a list of results or to remember a selected match; treat it as opaque and don't parse it.

`resourceUuid` names the Resource that owns the page's OCR layer, which differs from the requested item when the OCR lives on a child Resource, and `pageNumber` gives the 1-based position of that Resource among its sibling Resources. You can use `resourceUuid` to navigate to the page and `pageNumber` to label it.

Pass `contextWordCount` to get that many words on either side of each match in `context.before` and `context.after`. The context crosses lines and blocks but never leaves the page, and `context.isTruncatedBefore` and `context.isTruncatedAfter` tell you whether the page has more words beyond it, so you know when to draw an ellipsis. The context is counted in whole words, and if you need snippets of an even length, you can trim it to a character budget in your UI. Without `contextWordCount`, `context` is null and the search skips the extra work.

`strings` holds the positioned words of the match, and `x` and `y` come from `HPOS` and `VPOS` and give the top-left corner of each box, `width` and `height` give its size, and `vertices` comes from `VERTICES` and is its full bounding polygon, which is not always rectangular. Each geometry field is null when the source attribute is absent or unparseable, in which case `vertices` is empty.

A word hyphenated across two lines is matched by its whole form from `SUBS_CONTENT`, so it counts as one word in both a phrase and the context, and searching for `"He conceived of"` finds `He con-` at the end of one line and `ceived of` at the start of the next, with the match holding both halves in `strings` (one box on each line) and its `text` and context showing the word whole.

## Helpers And Types

The root export includes the SDK's public TypeScript model, website component
types, query types, property getters, and small data helpers:

- `Item`, `SetItem`, `ItemLink`, `Website`, `WebElementOf`,
  `WebElementComponentOf`, `WebBlockProperties`, `Query`, and related types.
- `getProperty`, `getPropertyValues`, `getPropertyValue`,
  `getUniqueProperties`, `getUniquePropertyVariableLabels`,
  `isPropertyMatchingFilter`, and `getLeafPropertyValues` for reading
  properties off a parsed item.
- `flattenItemProperties` and `DEFAULT_PAGE_SIZE` for common collection UI
  workflows.

### Property Access

Every property lookup takes a `PropertySelector`, which names a property either
by its variable UUID or by its variable label. A label can be narrowed by the
values the property carries.

```ts
import { getProperty, getPropertyValue, getPropertyValues } from "ochre-sdk";

const properties = result.item.properties;

getProperty(properties, { uuid: "<variable-uuid>" });
getProperty(properties, { label: "Material" });
getProperty(properties, { label: "Material", valueContent: "Ceramic" });

getPropertyValues(properties, { label: "Material" });
getPropertyValue(properties, { label: "Material" })?.content;
```

Labels are matched case-insensitively, and spaces and underscores are treated
as hyphens, so `"Media type"`, `"media_type"` and `"media-type"` all name the
same property.

Pass `{ includeNestedProperties: true }` to descend into nested properties, and
`{ limitToLeafPropertyValues: false }` to keep non-leaf values. Leaf filtering
applies to `getPropertyValues` and `getPropertyValue`; `getProperty` returns a
property exactly as the item carries it.

## Development

The package source lives in `src/`, and `src/index.ts` is the public entrypoint.
Published files are generated into `dist/`. See `package.json` for the
available repository scripts.

## License

[MIT](LICENSE)
