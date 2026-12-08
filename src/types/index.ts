import type { MultilingualString } from "#/parsers/multilingual.js";
import type { Prettify } from "#/types/utilities.js";
import type { Style, Webpage } from "#/types/website.js";

/**
Language-code tuple or array used by OCHRE multilingual fields.

Use the default when the consumer does not need to narrow a value to a
specific language tuple.
*/
export type LanguageCodes = ReadonlyArray<string>;

/**
The category of an item in OCHRE
*/
export type ItemCategory =
  | "tree"
  | "bibliography"
  | "concept"
  | "spatialUnit"
  | "period"
  | "person"
  | "propertyVariable"
  | "propertyValue"
  | "resource"
  | "text"
  | "set"
  | "dictionaryUnit"
  | "discourseUnit"
  | "epigraphicUnit"
  | "scriptUnit";

/**
OCHRE item categories that can contain other items in API payloads.
*/
export type ItemContainerCategory = Extract<ItemCategory, "tree" | "set">;

/**
OCHRE item categories that expose recursive embedded item payloads.
*/
export type ItemCategoryWithEmbeddedItems = Extract<
  ItemCategory,
  | "tree"
  | "bibliography"
  | "concept"
  | "spatialUnit"
  | "period"
  | "resource"
  | "set"
>;

/**
The category of items in a Tree
*/
export type TreeItemCategory = Exclude<ItemCategory, "tree">;

/**
The category of items in a Set
*/
export type SetItemCategory = ItemCategory;

export type ItemCategoryOption<U extends ItemCategory = ItemCategory> =
  | U
  | ReadonlyArray<U>;

export type ItemCategoryFromOption<
  U extends ItemCategoryOption | undefined = undefined,
> =
  U extends ReadonlyArray<infer V>
    ? Extract<V, ItemCategory>
    : U extends ItemCategory
      ? U
      : ItemCategory;

export type ContainedItemCategory<U extends ItemCategory = ItemCategory> =
  U extends "tree"
    ? TreeItemCategory
    : U extends "set"
      ? SetItemCategory
      : never;

export type ContainedItemCategoryOption<U extends ItemCategory = ItemCategory> =
  U extends "tree"
    ? TreeItemCategory
    : U extends "set"
      ? SetItemCategory | ReadonlyArray<SetItemCategory>
      : never;

export type ContainedItemCategoryFromOption<
  U extends ItemCategory = ItemCategory,
  V extends ContainedItemCategoryOption<U> | undefined = undefined,
> =
  V extends ReadonlyArray<infer W>
    ? Extract<W, ContainedItemCategory<U>>
    : V extends ContainedItemCategory<U>
      ? V
      : ContainedItemCategory<U>;

/**
The category of items in a heading
*/
export type HeadingItemCategory = Exclude<
  ItemCategory,
  "tree" | "bibliography" | "spatialUnit" | "concept" | "period"
>;

/**
The category names that can appear in OCHRE context paths
*/
export type ContextItemCategory = Exclude<
  ItemCategory,
  | "tree"
  | "person"
  | "set"
  | "dictionaryUnit"
  | "discourseUnit"
  | "epigraphicUnit"
  | "scriptUnit"
>;

/**
Basic identification information
*/
export type Identification<T extends LanguageCodes = LanguageCodes> = {
  label: MultilingualString<T>;
  abbreviation: MultilingualString<T> | null;
  code: string | null;
  email: string | null;
  website: string | null;
};

/**
Metadata in OCHRE
*/
export type Metadata<T extends LanguageCodes = LanguageCodes> = {
  dataset: string;
  description: string;
  publisher: string;
  identifier: string;
  project: {
    uuid: string;
    identification: Identification<T>;
    website: string | null;
    dateFormat: string | null;
    page: "item" | "entry" | null;
  } | null;
  collection: {
    uuid: string;
    identification: Identification<T>;
    page: "item" | "entry";
  } | null;
  publication: {
    uuid: string;
    identification: Identification<T>;
    page: "item" | "entry";
  } | null;
  item: {
    identification: Identification<T>;
    category: string;
    type: string;
    maxLength: number | null;
  } | null;
  defaultLanguage: T[number];
  languages: T;
};

export type BelongsTo = { uuid: string; abbreviation: string };

/**
Parsed item payload context.

Direct children of standalone non-Tree items are shallow. Items parsed from
Trees still use "embedded" and can expose recursive descendants.
*/
export type ItemPayloadKind = "topLevel" | "embedded" | "standaloneChild";

type RecursiveChildPayloadKind<U extends ItemPayloadKind> = U extends "topLevel"
  ? "standaloneChild"
  : "embedded";

type RecursiveItemChildren<
  U extends ItemPayloadKind,
  V,
> = U extends "standaloneChild" ? Array<never> : Array<V>;

type ItemEnvelopeFields<
  T extends LanguageCodes,
  U extends ItemPayloadKind,
> = U extends "topLevel"
  ? {
      belongsTo: BelongsTo;
      metadata: Metadata<T>;
      persistentUrl: string | null;
    }
  : { belongsTo: null; metadata: null; persistentUrl: null };

/**
License in OCHRE
*/
export type License = { content: string; target: string | null };

/**
Context item in OCHRE
*/
export type ContextItem = {
  uuid: string | null;
  publicationDateTime: Date | null;
  index: number;
  content: string;
};

/**
Context node in OCHRE
*/
export type ContextNode<U extends ContextItemCategory = ContextItemCategory> = {
  tree: ContextItem;
  project: ContextItem;
  heading: Array<ContextItem>;
} & Partial<Record<U, Array<ContextItem>>>;

/**
Context in OCHRE
*/
export type Context<U extends ContextItemCategory = ContextItemCategory> = {
  nodes: Array<ContextNode<U>>;
  displayPath: string;
};

/**
Qualifier of a partial date, the EDTF `?`, `~` and `%`
*/
export type PartialDateQualifier =
  | "uncertain"
  | "approximate"
  | "uncertainAndApproximate";

/**
Season of a partial date, the EDTF months 21 to 24
*/
export type PartialDateSeason = "spring" | "summer" | "autumn" | "winter";

/**
Partial date in OCHRE

`year` has four characters, each a digit or `X` for an unspecified digit,
as in `1941` or `194X`. A date has a month or a season, never both, and a
day only with a month.
*/
export type PartialDateValue = {
  year: string;
  month: number | null;
  season: PartialDateSeason | null;
  day: number | null;
  qualifier: PartialDateQualifier | null;
};

/**
Start or end of a partial date range in OCHRE

`oneOf` is a year field that lists alternative years, as in `1951/1952`.
`unparsed` keeps the fields as entered when they are not a partial date.
*/
export type PartialDateBound =
  | { kind: "date"; value: PartialDateValue }
  | { kind: "oneOf"; values: Array<PartialDateValue> }
  | {
      kind: "unparsed";
      year: string | null;
      month: string | null;
      day: string | null;
    };

/**
Partial dates of an event in OCHRE

`edtf` is the range as an Extended Date/Time Format string, or `null` when
EDTF cannot express it
*/
export type PartialDate = {
  start: PartialDateBound | null;
  end: PartialDateBound | null;
  edtf: string | null;
};

/**
Event in OCHRE
*/
export type Event<T extends LanguageCodes = LanguageCodes> = {
  date: Date | { start: Date; end: Date } | null;
  partialDate: PartialDate | null;
  label: MultilingualString<T>;
  comment: MultilingualString<T> | null;
  agent: {
    uuid: string;
    label: MultilingualString<T>;
    publicationDateTime: Date | null;
  } | null;
  location: {
    uuid: string;
    label: MultilingualString<T>;
    publicationDateTime: Date | null;
  } | null;
  other: {
    uuid: string | null;
    category: ItemCategory | null;
    label: MultilingualString<T>;
    publicationDateTime: Date | null;
  } | null;
  period: {
    uuid: string;
    label: MultilingualString<T>;
    publicationDateTime: Date | null;
  } | null;
};

/**
Source of coordinates in OCHRE
*/
export type CoordinatesSource<T extends LanguageCodes = LanguageCodes> =
  | { context: "self"; uuid: string; label: MultilingualString<T> }
  | {
      context: "related";
      uuid: string;
      label: MultilingualString<T>;
      value: MultilingualString<T>;
    }
  | {
      context: "inherited";
      item: { uuid: string | null; label: MultilingualString<T> };
      uuid: string;
      label: MultilingualString<T>;
    };

/**
Coordinates in OCHRE
*/
export type Coordinates<T extends LanguageCodes = LanguageCodes> =
  | {
      type: "point";
      latitude: number;
      longitude: number;
      altitude: number | null;
      crs: { wkid: number; x: number; y: number; z: number | null } | null;
      source: CoordinatesSource<T> | null;
    }
  | {
      type: "plane";
      minimum: { latitude: number; longitude: number };
      maximum: { latitude: number; longitude: number };
      source: CoordinatesSource<T> | null;
    };

/**
Image in OCHRE
*/
export type Image<T extends LanguageCodes = LanguageCodes> = {
  publicationDateTime: Date | null;
  identification: Identification<T> | null;
  href: string | null;
  htmlImgSrcPrefix: string | null;
  height: number | null;
  width: number | null;
  fileSize: number | null;
  base64: string | null;
};

/**
Download option of an item in OCHRE
*/
export type DownloadOption = {
  type: "highQuality" | "iiifManifest" | "document" | "ocr" | "mets" | "alto";
  href: string;
  fileFormat: string;
  fileSize: number | null;
};

/**
Area of an image map in OCHRE
*/
export type ImageMapArea = {
  uuid: string;
  publicationDateTime: Date | null;
  type: string;
  title: string;
  slug: string | null;
  items: Array<
    | { shape: "rectangle"; coords: [number, number, number, number] }
    | { shape: "circle"; center: { x: number; y: number }; radius: number }
    | { shape: "polygon"; coords: Array<number> }
    | { shape: "point"; point: { x: number; y: number } }
  >;
};

/**
Image map in OCHRE
*/
export type ImageMap = {
  areas: Array<ImageMapArea>;
  width: number;
  height: number;
};

/**
Positioned OCR string in OCHRE

OCHRE gives no guarantee about the node hierarchy inside a Resource's
`<ocr>` layer, so only its word nodes are parsed, at whatever depth they
occur. A word node is any element named `String` or `string` in any
namespace, and its text is read from the `CONTENT` attribute.

`x` and `y` come from `HPOS` and `VPOS` and locate the top-left corner of
the word's box, while `vertices` comes from `VERTICES` and is its full
bounding polygon, which is not necessarily rectangular. Every geometry
attribute is optional in the source, so each one is null when absent or
unparseable, and `vertices` is then empty.
*/
export type OcrString = {
  content: string;
  x: number | null;
  y: number | null;
  width: number | null;
  height: number | null;
  vertices: Array<{ x: number; y: number }>;
};

/**
OCR search match in OCHRE

A match is one occurrence of the search phrase on one page: a run of
consecutive words in which each word matches its term. `strings` holds the
positioned words of the run, and a word hyphenated across two lines
contributes both halves.

`text` is the run as it reads, with hyphenated words rejoined from their
`SUBS_CONTENT`, which also count as one word in the phrase and in the
context. `context` holds the words on either side, within the same
page, and is null unless context was requested. Its `isTruncatedBefore` and
`isTruncatedAfter` flags are true when the page has more words beyond the
context.

`id` is unique among the matches of the requested item and is the same for
the same match on every fetch while its OCR layer is unchanged, so it can key
a list or a selection. It is opaque and is not meant to be parsed.

`resourceUuid` is the Resource that owns the page's OCR layer, which differs
from the requested item when the OCR lives on a child Resource.
`pageNumber` is the 1-based position of that Resource among its sibling
Resources, which is the page order of a multi-page document.
*/
export type OcrMatch = {
  id: string;
  resourceUuid: string | null;
  pageNumber: number | null;
  text: string;
  strings: Array<OcrString>;
  context: {
    before: string;
    after: string;
    isTruncatedBefore: boolean;
    isTruncatedAfter: boolean;
  } | null;
};

/**
Note in OCHRE
*/
export type Note<T extends LanguageCodes = LanguageCodes> = {
  number: number;
  title: MultilingualString<T> | null;
  content: MultilingualString<T>;
  authors: Array<Person<T, "embedded">>;
};

/**
Property value content in OCHRE
*/
export type PropertyValueContent<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    {
      hierarchy: { isLeaf: boolean; level: number | null };
      label: MultilingualString<T> | null;
      isUncertain: boolean;
      derivation: PropertyDerivation | null;
      category: string | null;
      type: string | null;
      uuid: string | null;
      publicationDateTime: Date | null;
      unit: string | null;
      href: string | null;
      height: number | null;
      width: number | null;
      fileSize: number | null;
      slug: string | null;
    } & (
      | {
          dataType: "string" | "coordinate" | "IDREF" | "date" | "dateTime";
          content: string;
        }
      | { dataType: "integer" | "decimal" | "time"; content: number }
      | { dataType: "boolean"; content: boolean }
    )
  >;

/**
Property in OCHRE
*/
export type Property<T extends LanguageCodes = LanguageCodes> = {
  variable: {
    uuid: string;
    label: MultilingualString<T>;
    publicationDateTime: Date | null;
    relation: PropertyRelation | null;
  };
  values: Array<PropertyValueContent<T>>;
  comment: MultilingualString<T> | null;
  properties: Array<Property<T>>;
};

/**
Simplified property in OCHRE website payloads. Simplified property variables
expose scalar labels rather than multilingual labels.
*/
export type SimplifiedProperty<T extends LanguageCodes = LanguageCodes> = {
  variable: {
    uuid: string;
    label: string;
    publicationDateTime: Date | null;
    relation: PropertyRelation | null;
  };
  values: Array<PropertyValueContent<T>>;
  comment: MultilingualString<T> | null;
  properties: Array<SimplifiedProperty<T>>;
};

/**
Property in a Set item. OCHRE exposes Set item properties as a flat list.
*/
export type SetItemProperty<T extends LanguageCodes = LanguageCodes> = Omit<
  Property<T>,
  "properties"
>;

export type SetItemSimplifiedProperty<T extends LanguageCodes = LanguageCodes> =
  Omit<SimplifiedProperty<T>, "properties">;

export type PropertyLike<T extends LanguageCodes = LanguageCodes> =
  | Property<T>
  | SetItemProperty<T>
  | SimplifiedProperty<T>
  | SetItemSimplifiedProperty<T>;

export type PropertyValueDataType = PropertyValueContent["dataType"];

export type QueryablePropertyValueDataType = Exclude<
  PropertyValueDataType,
  "coordinate"
>;

export type PropertyRelation = "related" | "inverse";

/**
How OCHRE derived a property value from other data
*/
export type PropertyDerivation =
  | "aggregation"
  | "calculation"
  | "concatenation"
  | "conversion"
  | "count"
  | "definition"
  | "geolocation"
  | "maximum"
  | "minimum"
  | "selection"
  | "semanticWeb"
  | "substitution";

type WithSetItemProperties<
  U extends { properties: Array<Property<T>> },
  T extends LanguageCodes,
> = U extends { properties: Array<Property<T>> }
  ? Prettify<Omit<U, "properties"> & { properties: Array<SetItemProperty<T>> }>
  : never;

/**
Base item in OCHRE
*/
export type BaseItem<
  U extends ItemCategory = ItemCategory,
  T extends LanguageCodes = LanguageCodes,
  V extends ItemPayloadKind = "topLevel",
> = ItemEnvelopeFields<T, V> & {
  uuid: string;
  category: U;
  publicationDateTime: Date | null;
  context: Context<ContextItemCategory> | null;
  date: Date | null;
  license: License | null;
  copyright: MultilingualString<T> | null;
  watermark: MultilingualString<T> | null;
  identification: Identification<T>;
  creators: Array<Person<T, "embedded">>;
  description: MultilingualString<T> | null;
  events: Array<Event<T>>;
};

export type ItemLinkCategory = ItemCategory;

/**
Base item data exposed by OCHRE link and reverse-link payloads.
*/
export type BaseItemLink<
  U extends ItemLinkCategory = ItemLinkCategory,
  T extends LanguageCodes = LanguageCodes,
> = {
  uuid: string;
  category: U;
  publicationDateTime: Date | null;
  context: Context<ContextItemCategory> | null;
  date: Date | null;
  identification: Identification<T>;
  description: MultilingualString<T> | null;
};

export type BibliographySourceDocument = {
  uuid: string;
  content: string;
  href: string | null;
  publicationDateTime: Date | null;
};

export type BibliographyEntryInfo = {
  content: string | null;
  startIssue: string;
  startVolume: string;
  startPage: string;
  endPage: string;
};

export type ItemLinks<T extends LanguageCodes = LanguageCodes> = Array<
  ItemLink<ItemLinkCategory, T>
>;

export type TreeItemLink<T extends LanguageCodes = LanguageCodes> = Prettify<
  BaseItemLink<"tree", T> & {
    type: string | null;
    containedItemCategory: TreeItemCategory | null;
  }
>;

export type SetItemLink<T extends LanguageCodes = LanguageCodes> = Prettify<
  BaseItemLink<"set", T> & {
    type: string | null;
    containedItemCategories: Array<SetItemCategory> | null;
  }
>;

export type BibliographyItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    BaseItemLink<"bibliography", T> & {
      type: string | null;
      zoteroId: string | null;
      citationDetails: string | null;
      citationFormat: MultilingualString<T> | null;
      citationFormatSpan: string | null;
      referenceFormatDiv: string | null;
      image: Image<T> | null;
      sourceDocument: BibliographySourceDocument | null;
      publicationInfo: {
        publishers: Array<ItemLink<"person", T>>;
        startDate: Date | null;
      } | null;
      entryInfo: BibliographyEntryInfo | null;
      source: ItemLink<TreeItemCategory, T> | null;
      authors: Array<ItemLink<"person", T>>;
      periods: Array<ItemLink<"period", T>>;
      properties: Array<Property<T>>;
    }
  >;

export type ConceptItemLink<T extends LanguageCodes = LanguageCodes> = Prettify<
  BaseItemLink<"concept", T> & {
    image: Image<T> | null;
    coordinates: Array<Coordinates<T>>;
  }
>;

export type SpatialUnitItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    BaseItemLink<"spatialUnit", T> & {
      image: Image<T> | null;
      coordinates: Array<Coordinates<T>>;
    }
  >;

export type PeriodItemLink<T extends LanguageCodes = LanguageCodes> = Prettify<
  BaseItemLink<"period", T> & {
    type: string | null;
    coordinates: Array<Coordinates<T>>;
  }
>;

export type PersonItemLink<T extends LanguageCodes = LanguageCodes> = Prettify<
  BaseItemLink<"person", T> & {
    type: string | null;
    coordinates: Array<Coordinates<T>>;
  }
>;

export type PropertyVariableItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    BaseItemLink<"propertyVariable", T> & {
      type: string | null;
      coordinates: Array<Coordinates<T>>;
    }
  >;

export type PropertyValueItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    BaseItemLink<"propertyValue", T> & { coordinates: Array<Coordinates<T>> }
  >;

export type ResourceItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    BaseItemLink<"resource", T> & {
      type: string | null;
      href: string | null;
      fileFormat: string | null;
      fileSize: number | null;
      isInline: boolean;
      isPrimary: boolean;
      height: number | null;
      width: number | null;
      image: Image<T> | null;
      coordinates: Array<Coordinates<T>>;
    }
  >;

export type TextItemLink<T extends LanguageCodes = LanguageCodes> = Prettify<
  BaseItemLink<"text", T> & {
    type: string | null;
    text: string | null;
    language: string | null;
    image: Image<T> | null;
    coordinates: Array<Coordinates<T>>;
  }
>;

export type DictionaryUnitItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<BaseItemLink<"dictionaryUnit", T>>;

export type DiscourseUnitItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<BaseItemLink<"discourseUnit", T>>;

export type EpigraphicUnitItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<BaseItemLink<"epigraphicUnit", T>>;

/**
A link to a script unit, with the reading of the sign the link points at
when it points at one
*/
export type ScriptUnitItemLink<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    BaseItemLink<"scriptUnit", T> & {
      reading: {
        uuid: string | null;
        type: string | null;
        text: string;
      } | null;
    }
  >;

/**
An abridged item reference exposed inside OCHRE links and reverse links.
*/
export type ItemLink<
  U extends ItemLinkCategory = ItemLinkCategory,
  T extends LanguageCodes = LanguageCodes,
> = U extends ItemLinkCategory
  ? U extends "tree"
    ? TreeItemLink<T>
    : U extends "set"
      ? SetItemLink<T>
      : U extends "bibliography"
        ? BibliographyItemLink<T>
        : U extends "concept"
          ? ConceptItemLink<T>
          : U extends "spatialUnit"
            ? SpatialUnitItemLink<T>
            : U extends "period"
              ? PeriodItemLink<T>
              : U extends "person"
                ? PersonItemLink<T>
                : U extends "propertyVariable"
                  ? PropertyVariableItemLink<T>
                  : U extends "propertyValue"
                    ? PropertyValueItemLink<T>
                    : U extends "resource"
                      ? ResourceItemLink<T>
                      : U extends "text"
                        ? TextItemLink<T>
                        : U extends "dictionaryUnit"
                          ? DictionaryUnitItemLink<T>
                          : U extends "discourseUnit"
                            ? DiscourseUnitItemLink<T>
                            : U extends "epigraphicUnit"
                              ? EpigraphicUnitItemLink<T>
                              : U extends "scriptUnit"
                                ? ScriptUnitItemLink<T>
                                : never
  : never;

/**
An Item in OCHRE (can be a tree, set, bibliography, concept, spatial unit, period, person, property value, property variable, resource, text, dictionary unit, discourse unit, epigraphic unit, or script unit)
*/
export type Item<
  U extends ItemCategory = ItemCategory,
  V extends ContainedItemCategory<U> = ContainedItemCategory<U>,
  T extends LanguageCodes = LanguageCodes,
  W extends ItemPayloadKind = "topLevel",
> = U extends ItemCategory
  ? U extends "tree"
    ? Tree<Extract<V, TreeItemCategory>, T, W>
    : U extends "set"
      ? Set<Extract<V, SetItemCategory>, T, W>
      : U extends "bibliography"
        ? Bibliography<T, W>
        : U extends "concept"
          ? Concept<T, W>
          : U extends "spatialUnit"
            ? SpatialUnit<T, W>
            : U extends "period"
              ? Period<T, W>
              : U extends "person"
                ? Person<T, W>
                : U extends "propertyVariable"
                  ? PropertyVariable<T, W>
                  : U extends "propertyValue"
                    ? PropertyValue<T, W>
                    : U extends "resource"
                      ? Resource<T, W>
                      : U extends "text"
                        ? Text<T, W>
                        : U extends "dictionaryUnit"
                          ? DictionaryUnit<T, W>
                          : U extends "discourseUnit"
                            ? DiscourseUnit<T, W>
                            : U extends "epigraphicUnit"
                              ? EpigraphicUnit<T, W>
                              : U extends "scriptUnit"
                                ? ScriptUnit<T, W>
                                : never
  : never;

/**
An item as `fetchItem` returns it when `shouldOmitEmbeddedItems` is set: without `items` for categories that embed other items, and unchanged for the rest.
*/
export type ItemWithoutEmbeddedItems<
  U extends ItemCategory = ItemCategory,
  V extends ContainedItemCategory<U> = ContainedItemCategory<U>,
  T extends LanguageCodes = LanguageCodes,
  W extends ItemPayloadKind = "topLevel",
> =
  Item<U, V, T, W> extends infer I
    ? I extends unknown
      ? Prettify<Omit<I, "items">>
      : never
    : never;

/**
Heading in OCHRE
*/
export type Heading<
  U extends HeadingItemCategory = HeadingItemCategory,
  T extends LanguageCodes = LanguageCodes,
> = {
  name: string;
  headings: Array<Heading<U, T>>;
  items: Array<Item<U, never, T, "embedded">>;
};

/**
One entry of a Tree index, a heading or an item, holding the entries nested
under it in Tree order
*/
export type TreeIndexEntry<T extends LanguageCodes = LanguageCodes> =
  | {
      kind: "heading";
      name: string;
      abbreviation: string | null;
      entries: Array<TreeIndexEntry<T>>;
    }
  | {
      kind: "item";
      uuid: string;
      category: TreeItemCategory;
      type: string | null;
      label: MultilingualString<T>;
      abbreviation: MultilingualString<T> | null;
      description: MultilingualString<T> | null;
      entries: Array<TreeIndexEntry<T>>;
    };

/**
Tree in OCHRE
*/
export type Tree<
  U extends TreeItemCategory = TreeItemCategory,
  T extends LanguageCodes = LanguageCodes,
  V extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"tree", T, V> & {
    type: string | null;
    containedItemCategory: U | null;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    items: U extends HeadingItemCategory
      ? Array<Heading<U, T> | Item<U, never, T, "embedded">>
      : Array<Item<U, never, T, "embedded">>;
  }
>;

/**
Property of a Set style in OCHRE, with the look its values take
*/
export type SetStyleProperty<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    Omit<Property<T>, "properties"> & {
      properties: Array<SetStyleProperty<T>>;
      styles: Array<Style>;
    }
  >;

/**
Style of a Set in OCHRE
*/
export type SetStyle<T extends LanguageCodes = LanguageCodes> = {
  date: Date | null;
  title: MultilingualString<T> | null;
  content: MultilingualString<T> | null;
  authors: Array<Person<T, "embedded">>;
  properties: Array<SetStyleProperty<T>>;
};

/**
Set in OCHRE
*/
export type Set<
  U extends SetItemCategory = SetItemCategory,
  T extends LanguageCodes = LanguageCodes,
  V extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"set", T, V> & {
    containedItemCategories: Array<U>;
    isTabularStructure: boolean;
    isSuppressingBlanks: boolean;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    styles: Array<SetStyle<T>>;
    items: Array<SetItem<U, T>>;
  }
>;

export type SetBibliography<T extends LanguageCodes = LanguageCodes> =
  Bibliography<T, "embedded"> extends infer U
    ? U extends { properties: Array<Property<T>> }
      ? Prettify<
          Omit<U, "properties" | "items"> & {
            properties: Array<SetItemProperty<T>>;
          }
        >
      : never
    : never;

export type SetConcept<T extends LanguageCodes = LanguageCodes> = Prettify<
  Omit<Concept<T, "embedded">, "items"> & {
    properties: Array<SetItemProperty<T>>;
  }
>;

export type SetSpatialUnit<T extends LanguageCodes = LanguageCodes> = Prettify<
  Omit<SpatialUnit<T, "embedded">, "items"> & {
    properties: Array<SetItemProperty<T>>;
  }
>;

export type SetPeriod<T extends LanguageCodes = LanguageCodes> = Prettify<
  Omit<WithSetItemProperties<Period<T, "embedded">, T>, "items">
>;

export type SetResource<T extends LanguageCodes = LanguageCodes> = Prettify<
  Omit<WithSetItemProperties<Resource<T, "embedded">, T>, "items">
>;

export type SetTree<T extends LanguageCodes = LanguageCodes> = Prettify<
  Omit<WithSetItemProperties<Tree<TreeItemCategory, T, "embedded">, T>, "items">
>;

export type SetItem<
  U extends SetItemCategory = SetItemCategory,
  T extends LanguageCodes = LanguageCodes,
> = U extends "tree"
  ? SetTree<T>
  : U extends "bibliography"
    ? SetBibliography<T>
    : U extends "concept"
      ? SetConcept<T>
      : U extends "spatialUnit"
        ? SetSpatialUnit<T>
        : U extends "period"
          ? SetPeriod<T>
          : U extends "person"
            ? WithSetItemProperties<Person<T, "embedded">, T>
            : U extends "propertyVariable"
              ? PropertyVariable<T, "embedded">
              : U extends "propertyValue"
                ? WithSetItemProperties<PropertyValue<T, "embedded">, T>
                : U extends "resource"
                  ? SetResource<T>
                  : U extends "text"
                    ? Text<T, "embedded">
                    : U extends "set"
                      ? Omit<
                          WithSetItemProperties<
                            Set<SetItemCategory, T, "embedded">,
                            T
                          >,
                          "items"
                        >
                      : U extends "dictionaryUnit"
                        ? WithSetItemProperties<
                            DictionaryUnit<T, "embedded">,
                            T
                          >
                        : U extends "discourseUnit"
                          ? WithSetItemProperties<
                              DiscourseUnit<T, "embedded">,
                              T
                            >
                          : U extends "epigraphicUnit"
                            ? WithSetItemProperties<
                                EpigraphicUnit<T, "embedded">,
                                T
                              >
                            : U extends "scriptUnit"
                              ? WithSetItemProperties<
                                  ScriptUnit<T, "embedded">,
                                  T
                                >
                              : never;

/**
The location of a Set item, without its properties, for drawing and ordering
every match of a query at once
*/
export type ItemLocation<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  category: SetItemCategory;
  scopeUuids: Array<string>;
  publicationDateTime: Date | null;
  identification: Identification<T>;
  coordinates: Array<Coordinates<T>>;
  mapData: SpatialUnit<T>["mapData"];
  popupView: Webpage<T> | null;
  propertyValues: Array<{
    variableUuid: string;
    valueUuid: string;
    label: MultilingualString<T>;
  }>;
};

/**
A layer a map draws, from a Set or Tree of OCHRE items or from a geospatial
web service linked as a webpage Resource
*/
export type MapLayer<T extends LanguageCodes = LanguageCodes> =
  | {
      type: "ochre-set" | "ochre-tree";
      uuid: string;
      label: MultilingualString<T>;
      wkid: number | null;
    }
  | {
      type:
        | "arcgis-feature"
        | "arcgis-map"
        | "arcgis-image"
        | "wmts"
        | "wms"
        | "web-tile";
      uuid: string;
      label: MultilingualString<T>;
      url: string;
    }
  | {
      type: "arcgis-item";
      uuid: string;
      label: MultilingualString<T>;
      itemId: string;
      portalUrl: string;
    };

/**
Person in OCHRE
*/
export type Person<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"person", T, U> & {
    type: string;
    image: Image<T> | null;
    address: {
      country: string | null;
      city: string | null;
      state: string | null;
      postalCode: string | null;
    } | null;
    coordinates: Array<Coordinates<T>>;
    content: MultilingualString<T> | null;
    periods: Array<Period<T, "embedded">>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
  }
>;

/**
Period in OCHRE
*/
export type Period<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"period", T, U> & {
    type: string | null;
    coordinates: Array<Coordinates<T>>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    items: RecursiveItemChildren<U, Period<T, RecursiveChildPayloadKind<U>>>;
  }
>;

/**
Bibliography in OCHRE
*/
export type Bibliography<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"bibliography", T, U> & {
    citationDetails: string | null;
    citationFormat: MultilingualString<T> | null;
    citationFormatSpan: string | null;
    referenceFormatDiv: string | null;
    image: Image<T> | null;
    downloadOptions: Array<DownloadOption>;
    sourceDocument: BibliographySourceDocument | null;
    publicationInfo: {
      publishers: Array<Person<T, "embedded">>;
      startDate: Date | null;
    } | null;
    entryInfo: BibliographyEntryInfo | null;
    source: ItemLink<TreeItemCategory, T> | null;
    authors: Array<Person<T, "embedded">>;
    periods: Array<Period<T, "embedded">>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    items: RecursiveItemChildren<
      U,
      Bibliography<T, RecursiveChildPayloadKind<U>>
    >;
  } & (
      | { type: "zotero"; zoteroId: string; uuid: string | null }
      | { type: string | null }
    )
>;

/**
Concept in OCHRE
*/
export type Concept<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"concept", T, U> & {
    image: Image<T> | null;
    interpretations: Array<Interpretation<T>>;
    coordinates: Array<Coordinates<T>>;
    items: RecursiveItemChildren<U, Concept<T, RecursiveChildPayloadKind<U>>>;
  }
>;

/**
Interpretation in OCHRE
*/
export type Interpretation<T extends LanguageCodes = LanguageCodes> = {
  number: number;
  date: Date | null;
  interpreters: Array<Person<T, "embedded">>;
  periods: Array<Period<T, "embedded">>;
  links: ItemLinks<T>;
  reverseLinks: ItemLinks<T>;
  notes: Array<Note<T>>;
  properties: Array<Property<T>>;
  bibliographies: Array<Bibliography<T, "embedded">>;
};

/**
Spatial unit in OCHRE
*/
export type SpatialUnit<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"spatialUnit", T, U> & {
    image: Image<T> | null;
    coordinates: Array<Coordinates<T>>;
    mapData: { geoJSON: { multiPolygon: string; EPSG: number } } | null;
    observations: Array<Observation<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    items: RecursiveItemChildren<
      U,
      SpatialUnit<T, RecursiveChildPayloadKind<U>>
    >;
  }
>;

/**
Observation in OCHRE
*/
export type Observation<T extends LanguageCodes = LanguageCodes> = {
  number: number;
  date: Date | null;
  observers: Array<string> | Array<Person<T, "embedded">>;
  periods: Array<Period<T, "embedded">>;
  links: ItemLinks<T>;
  reverseLinks: ItemLinks<T>;
  downloadOptions: Array<DownloadOption>;
  notes: Array<Note<T>>;
  properties: Array<Property<T>>;
  bibliographies: Array<Bibliography<T, "embedded">>;
};

/**
Property variable in OCHRE
*/
export type PropertyVariable<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"propertyVariable", T, U> & {
    type: string | null;
    derivation: PropertyDerivation | null;
    coordinates: Array<Coordinates<T>>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    values: Array<PropertyValue<T, "embedded">>;
  }
>;

/**
Property value in OCHRE
*/
export type PropertyValue<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"propertyValue", T, U> & {
    coordinates: Array<Coordinates<T>>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    variables: Array<PropertyVariable<T, "embedded">>;
  }
>;

type ItemViews<
  T extends LanguageCodes,
  U extends ItemPayloadKind,
> = U extends "topLevel"
  ? { view: Webpage<T> | null; popupView: Webpage<T> | null }
  : unknown;

/**
The fields shared by the dictionary, discourse, epigraphic, and script units
of OCHRE
*/
type UnitItem<
  U extends Extract<
    ItemCategory,
    "dictionaryUnit" | "discourseUnit" | "epigraphicUnit" | "scriptUnit"
  >,
  T extends LanguageCodes,
  V extends ItemPayloadKind,
> = BaseItem<U, T, V> & {
  image: Image<T> | null;
  coordinates: Array<Coordinates<T>>;
  periods: Array<Period<T, "embedded">>;
  links: ItemLinks<T>;
  reverseLinks: ItemLinks<T>;
  notes: Array<Note<T>>;
  properties: Array<Property<T>>;
  bibliographies: Array<Bibliography<T, "embedded">>;
};

/**
Dictionary unit in OCHRE
*/
export type DictionaryUnit<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<UnitItem<"dictionaryUnit", T, U>>;

/**
Discourse unit in OCHRE
*/
export type DiscourseUnit<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<UnitItem<"discourseUnit", T, U>>;

/**
Epigraphic unit in OCHRE
*/
export type EpigraphicUnit<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<UnitItem<"epigraphicUnit", T, U>>;

/**
Script unit in OCHRE, a sign of a writing system with the forms it is written
in and the values it is read as
*/
export type ScriptUnit<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  UnitItem<"scriptUnit", T, U> & { allographs: Array<Allograph<T>> }
>;

/**
One stroke of an allograph drawing, in the order it is drawn
*/
export type AllographStroke = {
  points: Array<{ x: number; y: number }>;
  color: string | null;
  width: number | null;
};

/**
One written form of a script unit
*/
export type Allograph<T extends LanguageCodes = LanguageCodes> = {
  label: MultilingualString<T> | null;
  font: { name: string; characterIndex: number | null } | null;
  strokes: Array<AllographStroke>;
  notes: Array<Note<T>>;
};

/**
Resource in OCHRE
*/
export type Resource<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"resource", T, U> & {
    language: string | null;
    type: string;
    href: string | null;
    fileFormat: string | null;
    fileSize: number | null;
    isInline: boolean;
    height: number | null;
    width: number | null;
    image: Image<T> | null;
    document: MultilingualString<T> | null;
    imageMap: ImageMap | null;
    downloadOptions: Array<DownloadOption>;
    coordinates: Array<Coordinates<T>>;
    periods: Array<Period<T, "embedded">>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    properties: Array<Property<T>>;
    bibliographies: Array<Bibliography<T, "embedded">>;
    items: RecursiveItemChildren<U, Resource<T, RecursiveChildPayloadKind<U>>>;
  } & ItemViews<T, U>
>;

/**
Text in OCHRE
*/
export type Text<
  T extends LanguageCodes = LanguageCodes,
  U extends ItemPayloadKind = "topLevel",
> = Prettify<
  BaseItem<"text", T, U> & {
    type: string;
    text: string | null;
    language: string | null;
    image: Image<T> | null;
    coordinates: Array<Coordinates<T>>;
    links: ItemLinks<T>;
    reverseLinks: ItemLinks<T>;
    notes: Array<Note<T>>;
    sections: Array<Section<T>>;
    periods: Array<Period<T, "embedded">>;
    creators: Array<Person<T, "embedded">>;
    editions: Array<Person<T, "embedded">>;
  } & ItemViews<T, U>
>;

/**
Section in OCHRE
*/
export type Section<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  publicationDateTime: Date | null;
  identification: Identification<T>;
  project: { identification: Identification<T> } | null;
};

/**
Represents a gallery with its identification, project identification, resources and max length
*/
export type Gallery<T extends LanguageCodes = LanguageCodes> = {
  identification: Identification<T>;
  projectIdentification: Identification<T>;
  resources: Array<Resource<T, "embedded">>;
  maxLength: number;
};

/**
Represents a property query item with its UUID, raw value, count, and content
*/
export type PropertyValueQueryItem = {
  uuid: string | null;
  count: number;
  dataType: QueryablePropertyValueDataType;
  content: string | number | boolean | null;
  label: MultilingualString | null;
};

/**
Represents a grouped Set attribute value query item

`content` is the label in the requested language, which facet queries match
on; `label` carries the label in every language for display.
*/
export type SetAttributeValueQueryItem = {
  count: number;
  content: string;
  label: MultilingualString | null;
};

/**
Represents sorting direction for Set items
*/
export type SetItemsSortDirection = "asc" | "desc";

/**
Represents sorting options for Set items
*/
export type SetItemsSort =
  | { target: "none" }
  | { target: "title"; direction?: SetItemsSortDirection; language?: string }
  /**
  Sort on the item's own date, falling back to its first interpretation's
  date. A Concept carries no date of its own and dates its interpretations
  instead, so the two together are the one date an item has.
  */
  | { target: "date"; direction?: SetItemsSortDirection }
  | {
      target: "propertyValue";
      propertyVariableUuid: string;
      dataType: QueryablePropertyValueDataType;
      direction?: SetItemsSortDirection;
      language?: string;
    }
  /**
  Sort on the distance from a point, using an item's first point or, failing
  that, the center of its first plane. Items without coordinates sort last.
  */
  | {
      target: "distance";
      latitude: number;
      longitude: number;
      direction?: SetItemsSortDirection;
    };

/**
Represents a leaf query for Set items

The `ocr` target matches the OCR text layer of Resource items. Set item
projections do not carry `<ocr>`, so it is resolved by a document join rather
than by a CTS term, and it composes with `and`, `or`, and `isNegated` at the
cost of one extra search per distinct OCR value. Each `<string>` in that
layer holds a single OCR word, so `includes` matches every search term as its
own word and `exact` matches the terms as an adjacent run of whole words. OCR
text carries no language, so `ocr` leaves take no `language`.

An `IDREF` property leaf matches by identity under `exact`, where `value` is
the UUID of the linked item, and by the linked item's displayed name under
`includes`, which OCHRE copies into the value's `content`. The `all` data
type searches the text of every value, linked names included.

`fallbackLanguage` searches a field in that language only when the field has
no content in `language`, so a match follows the text a reader of `language`
is shown. Leave it unset to search `language` alone.
*/
export type QueryLeaf =
  | {
      target: "property";
      propertyVariable?: string;
      propertyRelation?: PropertyRelation;
      dataType: Exclude<QueryablePropertyValueDataType, "date" | "dateTime">;
      value?: string;
      from?: never;
      to?: never;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    }
  | {
      target: "property";
      propertyVariable: string;
      propertyRelation?: PropertyRelation;
      dataType: "date" | "dateTime";
      value: string;
      from?: never;
      to?: never;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    }
  | {
      target: "property";
      propertyVariable: string;
      propertyRelation?: PropertyRelation;
      dataType: "date" | "dateTime";
      value?: never;
      from: string;
      to?: string;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    }
  | {
      target: "property";
      propertyVariable: string;
      propertyRelation?: PropertyRelation;
      dataType: "date" | "dateTime";
      value?: never;
      from?: string;
      to: string;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    }
  | {
      target: "property";
      propertyVariable?: string;
      propertyRelation?: PropertyRelation;
      dataType: "all";
      value: string;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    }
  | {
      target: "string";
      value: string;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    }
  | {
      target: "ocr";
      value: string;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      isNegated?: boolean;
    }
  | {
      target:
        | "title"
        | "description"
        | "image"
        | "periods"
        | "bibliography"
        | "notes";
      value: string;
      matchMode: "includes" | "exact";
      isCaseSensitive: boolean;
      language: string;
      fallbackLanguage?: string;
      isNegated?: boolean;
    };

/**
Represents a boolean query group for Set items
*/
export type QueryGroup = { and: Array<Query> } | { or: Array<Query> };

/**
Represents a query for Set items
*/
export type Query = QueryLeaf | QueryGroup;

export type AnyBibliography<T extends LanguageCodes = LanguageCodes> =
  Bibliography<T, ItemPayloadKind>;

export type AnyConcept<T extends LanguageCodes = LanguageCodes> = Concept<
  T,
  ItemPayloadKind
>;

export type AnyItem<
  U extends ItemCategory = ItemCategory,
  V extends ContainedItemCategory<U> = ContainedItemCategory<U>,
  T extends LanguageCodes = LanguageCodes,
> = Item<U, V, T, ItemPayloadKind>;

export type AnyPeriod<T extends LanguageCodes = LanguageCodes> = Period<
  T,
  ItemPayloadKind
>;

export type AnyPerson<T extends LanguageCodes = LanguageCodes> = Person<
  T,
  ItemPayloadKind
>;

export type AnyPropertyValue<T extends LanguageCodes = LanguageCodes> =
  PropertyValue<T, ItemPayloadKind>;

export type AnyPropertyVariable<T extends LanguageCodes = LanguageCodes> =
  PropertyVariable<T, ItemPayloadKind>;

export type AnyResource<T extends LanguageCodes = LanguageCodes> = Resource<
  T,
  ItemPayloadKind
>;

export type AnySet<
  U extends SetItemCategory = SetItemCategory,
  T extends LanguageCodes = LanguageCodes,
> = Set<U, T, ItemPayloadKind>;

export type AnySpatialUnit<T extends LanguageCodes = LanguageCodes> =
  SpatialUnit<T, ItemPayloadKind>;

export type AnyText<T extends LanguageCodes = LanguageCodes> = Text<
  T,
  ItemPayloadKind
>;

export type AnyTree<
  U extends TreeItemCategory = TreeItemCategory,
  T extends LanguageCodes = LanguageCodes,
> = Tree<U, T, ItemPayloadKind>;

export type EmbeddedBibliography<T extends LanguageCodes = LanguageCodes> =
  Bibliography<T, "embedded">;

export type EmbeddedConcept<T extends LanguageCodes = LanguageCodes> = Concept<
  T,
  "embedded"
>;

export type EmbeddedItem<
  U extends ItemCategory = ItemCategory,
  V extends ContainedItemCategory<U> = ContainedItemCategory<U>,
  T extends LanguageCodes = LanguageCodes,
> = Item<U, V, T, "embedded">;

export type EmbeddedPeriod<T extends LanguageCodes = LanguageCodes> = Period<
  T,
  "embedded"
>;

export type EmbeddedPerson<T extends LanguageCodes = LanguageCodes> = Person<
  T,
  "embedded"
>;

export type EmbeddedPropertyValue<T extends LanguageCodes = LanguageCodes> =
  PropertyValue<T, "embedded">;

export type EmbeddedPropertyVariable<T extends LanguageCodes = LanguageCodes> =
  PropertyVariable<T, "embedded">;

export type EmbeddedResource<T extends LanguageCodes = LanguageCodes> =
  Resource<T, "embedded">;

export type EmbeddedSet<
  U extends SetItemCategory = SetItemCategory,
  T extends LanguageCodes = LanguageCodes,
> = Set<U, T, "embedded">;

export type EmbeddedSpatialUnit<T extends LanguageCodes = LanguageCodes> =
  SpatialUnit<T, "embedded">;

export type EmbeddedText<T extends LanguageCodes = LanguageCodes> = Text<
  T,
  "embedded"
>;

export type EmbeddedTree<
  U extends TreeItemCategory = TreeItemCategory,
  T extends LanguageCodes = LanguageCodes,
> = Tree<U, T, "embedded">;

export type ItemProperty<T extends LanguageCodes = LanguageCodes> =
  | Property<T>
  | SetItemProperty<T>;

/**
The category of items that expose recursive subitem structures.
*/
export type RecursiveItemCategory = Exclude<
  ItemCategory,
  "tree" | "person" | "propertyVariable" | "propertyValue" | "set"
>;

export type TopLevelItem<
  U extends ItemCategory = ItemCategory,
  V extends ContainedItemCategory<U> = ContainedItemCategory<U>,
  T extends LanguageCodes = LanguageCodes,
> = Item<U, V, T, "topLevel">;
