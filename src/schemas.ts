import * as v from "valibot";
import type {
  PropertyRelation,
  Query,
  QueryablePropertyValueDataType,
  QueryLeaf,
  SetItemsSort,
} from "#/types/index.js";
import type {
  WebCollectionVariant,
  WebElementComponent,
  WebIndexVariant,
} from "#/types/website.js";
import { DEFAULT_PAGE_SIZE } from "#/constants.js";
import { getOchreLanguageCode, isOchreLanguageCode } from "#/languages.js";

const PSEUDO_UUID_REGEX = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

/**
Validates a pseudo-UUID string
@param value - The string to validate
@returns True if the string is a valid pseudo-UUID, false otherwise
@internal
*/
export function isPseudoUuid(value: string): boolean {
  return PSEUDO_UUID_REGEX.test(value);
}

const positiveNumber = (message: string): v.GenericSchema<unknown, number> =>
  v.pipe(v.number(), v.minValue(1, message));
const defaultLanguageSchema = v.optional(v.string(), "eng");
const defaultFalseSchema = v.optional(v.boolean(), false);

const sortDirectionSchema = v.optional(v.picklist(["asc", "desc"]), "asc");

/**
Schema for validating UUIDs
@internal
*/
export const uuidSchema = v.pipe(
  v.string(),
  v.check(isPseudoUuid, "Invalid pseudo-UUID"),
);

/**
Schema for validating OCHRE language codes

Rejects standard codes OCHRE does not store, naming the OCHRE code to use
instead (`per` for ISO 639-3 `fas`).
@internal
*/
export const ochreLanguageCodeSchema = v.pipe(
  v.string("Language code must be a string"),
  v.check(isOchreLanguageCode, (issue) => {
    const input = issue.input;
    const ochreCode = getOchreLanguageCode(input);

    return ochreCode == null
      ? `Unknown OCHRE language code "${input}"`
      : `Unknown OCHRE language code "${input}"; OCHRE publishes this language as "${ochreCode}"`;
  }),
);

/**
Valid component types for web elements
@internal
*/
export const componentSchema = v.picklist(
  [
    "3d-viewer",
    "advanced-search",
    "annotated-document",
    "annotated-image",
    "audio-player",
    "bibliography",
    "button",
    "collection",
    "empty-space",
    "entries",
    "iframe",
    "iiif-viewer",
    "image",
    "image-gallery",
    "index",
    "map",
    "query",
    "search-bar",
    "table",
    "text",
    "timeline",
    "video",
  ] as const satisfies ReadonlyArray<WebElementComponent["component"]>,
  "Invalid/unknown web element component",
);

/**
Valid variants for the "collection" component
@internal
*/
export const collectionVariantSchema = v.picklist([
  "slide",
  "table",
  "card",
  "tile",
  "showcase",
] as const satisfies ReadonlyArray<WebCollectionVariant>);

/**
Valid variants for the "index" component
@internal
*/
export const indexVariantSchema = v.picklist([
  "default",
  "tabs-horizontal",
  "tabs-vertical",
] as const satisfies ReadonlyArray<WebIndexVariant>);

/**
Schema for validating gallery parameters
@internal
*/
export const gallerySchema = v.object({
  uuid: v.pipe(v.string(), v.check(isPseudoUuid, "Invalid pseudo-UUID")),
  filter: v.optional(v.string()),
  page: v.pipe(
    v.number("Page must be positive"),
    v.check((n) => n > 0, "Page must be positive"),
  ),
  perPage: v.pipe(
    v.number("Per page must be positive"),
    v.check((n) => n > 0, "Per page must be positive"),
  ),
});

/**
Schema for validating and parsing render options
@internal
*/
export const renderOptionsSchema = v.pipe(
  v.string(),
  v.transform((string) => string.split(" ")),
  v.array(v.picklist(["bold", "italic", "underline"])),
);

/**
Schema for validating date data types
@internal
*/
const dateDataTypeSchema = v.picklist([
  "date",
  "dateTime",
] as const satisfies ReadonlyArray<
  Extract<QueryablePropertyValueDataType, "date" | "dateTime">
>);

/**
Shared schema for query fields
@internal
*/
const standardQueryFields = {
  matchMode: v.picklist(["includes", "exact"]),
  isCaseSensitive: v.boolean(),
  language: defaultLanguageSchema,
  fallbackLanguage: v.optional(v.string()),
  isNegated: defaultFalseSchema,
} as const;

const propertyRelationSchema = v.picklist([
  "related",
  "inverse",
] as const satisfies ReadonlyArray<PropertyRelation>);

/**
Shared schema for Set queries
@internal
*/
const setQueryLeafSchema = v.union([
  v.pipe(
    v.strictObject({
      target: v.literal("property"),
      propertyVariable: v.optional(uuidSchema),
      propertyRelation: v.optional(propertyRelationSchema),
      dataType: v.picklist([
        "string",
        "integer",
        "decimal",
        "boolean",
        "time",
        "IDREF",
      ] as const satisfies ReadonlyArray<
        Exclude<QueryablePropertyValueDataType, "date" | "dateTime">
      >),
      value: v.optional(v.string()),
      ...standardQueryFields,
    }),
    v.check(
      (value) =>
        value.propertyVariable != null ||
        value.propertyRelation != null ||
        value.value != null,
      "Property queries must include at least one propertyVariable, propertyRelation, or value",
    ),
  ),
  v.strictObject({
    target: v.literal("property"),
    propertyVariable: uuidSchema,
    propertyRelation: v.optional(propertyRelationSchema),
    dataType: dateDataTypeSchema,
    value: v.string(),
    from: v.optional(v.never()),
    to: v.optional(v.never()),
    ...standardQueryFields,
  }),
  v.strictObject({
    target: v.literal("property"),
    propertyVariable: uuidSchema,
    propertyRelation: v.optional(propertyRelationSchema),
    dataType: dateDataTypeSchema,
    value: v.optional(v.never()),
    from: v.string(),
    to: v.optional(v.string()),
    ...standardQueryFields,
  }),
  v.strictObject({
    target: v.literal("property"),
    propertyVariable: uuidSchema,
    propertyRelation: v.optional(propertyRelationSchema),
    dataType: dateDataTypeSchema,
    value: v.optional(v.never()),
    from: v.optional(v.string()),
    to: v.string(),
    ...standardQueryFields,
  }),
  v.strictObject({
    target: v.literal("property"),
    propertyVariable: v.optional(uuidSchema),
    propertyRelation: v.optional(propertyRelationSchema),
    dataType: v.literal("all"),
    value: v.string(),
    ...standardQueryFields,
  }),
  v.strictObject({
    target: v.literal("string"),
    value: v.string(),
    ...standardQueryFields,
  }),
  v.strictObject({
    target: v.literal("ocr"),
    value: v.string(),
    matchMode: standardQueryFields.matchMode,
    isCaseSensitive: standardQueryFields.isCaseSensitive,
    isNegated: standardQueryFields.isNegated,
  }),
  v.strictObject({
    target: v.picklist([
      "title",
      "description",
      "image",
      "periods",
      "bibliography",
      "notes",
    ]),
    value: v.string(),
    ...standardQueryFields,
  }),
]) satisfies v.GenericSchema<unknown, QueryLeaf>;

/**
Schema for validating Set queries
@internal
*/
const setQuerySchema: v.GenericSchema<unknown, Query> = v.lazy(() =>
  v.union([
    setQueryLeafSchema,
    v.strictObject({
      and: v.pipe(
        v.array(setQuerySchema),
        v.minLength(1, "AND groups must contain at least one query"),
      ),
    }),
    v.strictObject({
      or: v.pipe(
        v.array(setQuerySchema),
        v.minLength(1, "OR groups must contain at least one query"),
      ),
    }),
  ]),
);

/**
Schema for validating Set queries
@internal
*/
const setQueriesSchema = v.optional(v.nullable(setQuerySchema), null);

/**
Schema for validating Set items sort
@internal
*/
const setItemsSortSchema = v.optional(
  v.variant("target", [
    v.strictObject({ target: v.literal("none") }),
    v.strictObject({
      target: v.literal("title"),
      direction: sortDirectionSchema,
      language: defaultLanguageSchema,
    }),
    v.strictObject({
      target: v.literal("date"),
      direction: sortDirectionSchema,
    }),
    v.strictObject({
      target: v.literal("propertyValue"),
      propertyVariableUuid: uuidSchema,
      dataType: v.picklist([
        "string",
        "integer",
        "decimal",
        "boolean",
        "date",
        "dateTime",
        "time",
        "IDREF",
      ] as const satisfies ReadonlyArray<QueryablePropertyValueDataType>),
      direction: sortDirectionSchema,
      language: defaultLanguageSchema,
    }),
    v.strictObject({
      target: v.literal("distance"),
      latitude: v.pipe(v.number(), v.minValue(-90), v.maxValue(90)),
      longitude: v.pipe(v.number(), v.minValue(-180), v.maxValue(180)),
      direction: sortDirectionSchema,
    }),
  ]),
  { target: "none" },
) satisfies v.GenericSchema<unknown, SetItemsSort>;

/**
Schema for validating the parameters for the Set property values fetching function
@internal
*/
export const setPropertyValuesParametersSchema = v.object({
  setScopeUuids: v.pipe(
    v.array(uuidSchema),
    v.minLength(1, "At least one set scope UUID is required"),
  ),
  belongsToCollectionScopeUuids: v.optional(v.array(uuidSchema), []),
  queries: setQueriesSchema,
  attributes: v.optional(
    v.object({
      bibliographies: defaultFalseSchema,
      periods: defaultFalseSchema,
    }),
    { bibliographies: false, periods: false },
  ),
  isLimitedToLeafPropertyValues: defaultFalseSchema,
  language: defaultLanguageSchema,
});

/**
Schema for validating the parameters for the item OCR data fetching function
@internal
*/
export const itemOcrDataParametersSchema = v.object({
  uuid: uuidSchema,
  value: v.pipe(
    v.string(),
    v.check((value) => value.trim() !== "", "A search value is required"),
  ),
  matchMode: v.optional(v.picklist(["includes", "exact"]), "includes"),
  isCaseSensitive: defaultFalseSchema,
  contextWordCount: v.optional(
    v.pipe(
      v.number(),
      v.integer("Context word count must be an integer"),
      v.minValue(0, "Context word count must not be negative"),
    ),
    0,
  ),
});

/**
Schema for validating Set items parameters
@internal
*/
const containerItemsParametersEntries = {
  belongsToCollectionScopeUuids: v.optional(v.array(uuidSchema), []),
  queries: setQueriesSchema,
  sort: setItemsSortSchema,
  page: v.optional(positiveNumber("Page must be positive"), 1),
  pageSize: v.optional(
    positiveNumber("Page size must be positive"),
    DEFAULT_PAGE_SIZE,
  ),
};

export const setItemsParametersSchema = v.object({
  setScopeUuids: v.pipe(
    v.array(uuidSchema),
    v.minLength(1, "At least one set scope UUID is required"),
  ),
  ...containerItemsParametersEntries,
});

/**
Schema for validating the parameters of the item locations fetching function
@internal
*/
export const itemLocationsParametersSchema = v.pipe(
  v.object({
    setScopeUuids: v.optional(v.array(uuidSchema), []),
    treeScopeUuids: v.optional(v.array(uuidSchema), []),
    belongsToCollectionScopeUuids: v.optional(v.array(uuidSchema), []),
    queries: setQueriesSchema,
    propertyVariableUuids: v.optional(v.array(uuidSchema), []),
    coordinatesPropertyVariableUuids: v.optional(v.array(uuidSchema), []),
    isMapDataIncluded: v.optional(v.boolean(), false),
  }),
  v.check(
    ({ setScopeUuids, treeScopeUuids }) =>
      setScopeUuids.length > 0 || treeScopeUuids.length > 0,
    "At least one Set or Tree scope UUID is required",
  ),
);

export const treeItemsParametersSchema = v.object({
  treeScopeUuids: v.pipe(
    v.array(uuidSchema),
    v.minLength(1, "At least one tree scope UUID is required"),
  ),
  ...containerItemsParametersEntries,
});
