import * as v from "valibot";
import type { ParserOptions } from "#/parsers/helpers.js";
import type {
  Allograph,
  AllographStroke,
  BaseItem,
  BaseItemLink,
  Bibliography,
  BibliographyEntryInfo,
  BibliographySourceDocument,
  Concept,
  ContainedItemCategory,
  ContainedItemCategoryFromOption,
  ContainedItemCategoryOption,
  Context,
  ContextItem,
  ContextItemCategory,
  ContextNode,
  Coordinates,
  CoordinatesSource,
  DictionaryUnit,
  DiscourseUnit,
  DownloadOption,
  EpigraphicUnit,
  Event,
  Gallery,
  Heading,
  HeadingItemCategory,
  Identification,
  Image,
  ImageMap,
  ImageMapArea,
  Interpretation,
  Item,
  ItemCategory,
  ItemCategoryFromOption,
  ItemCategoryOption,
  ItemContainerCategory,
  ItemLink,
  ItemLinkCategory,
  ItemLinks,
  Metadata,
  Note,
  Observation,
  Period,
  Person,
  Property,
  PropertyValue,
  PropertyValueContent,
  PropertyVariable,
  Resource,
  ScriptUnit,
  Section,
  Set,
  SetBibliography,
  SetConcept,
  SetItem,
  SetItemCategory,
  SetItemProperty,
  SetPeriod,
  SetResource,
  SetSpatialUnit,
  SetStyle,
  SetStyleProperty,
  SetTree,
  SimplifiedProperty,
  SpatialUnit,
  Text,
  Tree,
  TreeItemCategory,
} from "#/types/index.js";
import type { Style, Webpage } from "#/types/website.js";
import type {
  XMLAllograph,
  XMLAllographStroke,
  XMLBaseItem,
  XMLBibliography,
  XMLConcept,
  XMLContent,
  XMLContext,
  XMLContextGroup,
  XMLContextItem,
  XMLContextValue,
  XMLCoordinate,
  XMLCoordinates,
  XMLData,
  XMLDataItem,
  XMLDictionaryUnit,
  XMLDiscourseUnit,
  XMLDownloadOptions,
  XMLEpigraphicUnit,
  XMLEvent,
  XMLGalleryData,
  XMLHeading,
  XMLIdentification,
  XMLImage,
  XMLImageMap,
  XMLImageMapArea,
  XMLInterpretation,
  XMLItemLinks,
  XMLItemView,
  XMLLink,
  XMLLinkedBibliography,
  XMLLinkedConcept,
  XMLLinkedDictionaryUnit,
  XMLLinkedDiscourseUnit,
  XMLLinkedEpigraphicUnit,
  XMLLinkedPeriod,
  XMLLinkedPerson,
  XMLLinkedPropertyValue,
  XMLLinkedPropertyVariable,
  XMLLinkedResource,
  XMLLinkedScriptUnit,
  XMLLinkedSet,
  XMLLinkedSpatialUnit,
  XMLLinkedText,
  XMLLinkedTree,
  XMLMetadata,
  XMLNote,
  XMLObservation,
  XMLPeriod,
  XMLPerson,
  XMLProperty,
  XMLPropertyValue as XMLPropertyValueItem,
  XMLPropertyVariable,
  XMLResource,
  XMLScriptUnit,
  XMLSection,
  XMLSet,
  XMLSetItems,
  XMLSetStyle,
  XMLSimplifiedProperty,
  XMLSpatialUnit,
  XMLString,
  XMLText,
  XMLTree,
  XMLUnitItem,
} from "#/xml/types.js";
import {
  CONTEXT_CATEGORY_ALIASES,
  isHeadingItemCategory,
  ITEM_CATEGORY_BY_ALIAS,
  ITEM_CATEGORY_FACTS,
  normalizeItemCategory,
  SET_ITEM_CATEGORIES,
} from "#/categories.js";
import {
  getParserOptions,
  multilingualFromText,
  parseContentLike,
  parseContentLikeText,
  parseLicense,
  parseRequiredContentLike,
  parseStringLike,
} from "#/parsers/helpers.js";
import {
  parseMetadataLanguages,
  resolveDefaultLanguage,
  resolveLanguages,
} from "#/parsers/languages.js";
import { MultilingualString } from "#/parsers/multilingual.js";
import { parsePartialDate } from "#/parsers/partial-date.js";
import { readPropertyValueText } from "#/parsers/property-token.js";
import {
  parseXMLString,
  transformPermanentIdentificationUrl,
} from "#/parsers/string.js";
import { readEntries, readProperty } from "#/reflection.js";
import { getXMLSourceIndex } from "#/xml/metadata.js";

export type { ParserOptions } from "#/parsers/helpers.js";
export { getParserOptions, parseStringLike } from "#/parsers/helpers.js";

type XMLItemHierarchy = Partial<{
  heading: Array<XMLHeading>;
  tree: Array<XMLTree>;
  bibliography: Array<XMLBibliography>;
  concept: Array<XMLConcept>;
  spatialUnit: Array<XMLSpatialUnit>;
  period: Array<XMLPeriod>;
  person: Array<XMLPerson>;
  propertyVariable: Array<XMLPropertyVariable>;
  variable: Array<XMLPropertyVariable>;
  propertyValue: Array<XMLPropertyValueItem>;
  value: Array<XMLPropertyValueItem>;
  resource: Array<XMLResource | { resource: Array<XMLResource> }>;
  text: Array<XMLText>;
  set: Array<XMLSet>;
  dictionaryUnit: Array<XMLDictionaryUnit>;
  discourseUnit: Array<XMLDiscourseUnit>;
  epigraphicUnit: Array<XMLEpigraphicUnit>;
  scriptUnit: Array<XMLScriptUnit>;
}>;

type XMLItemLinkHierarchy = Partial<{
  tree: Array<XMLLinkedTree>;
  bibliography: Array<XMLLinkedBibliography>;
  concept: Array<XMLLinkedConcept>;
  spatialUnit: Array<XMLLinkedSpatialUnit>;
  period: Array<XMLLinkedPeriod>;
  person: Array<XMLLinkedPerson>;
  propertyVariable: Array<XMLLinkedPropertyVariable>;
  variable: Array<XMLLinkedPropertyVariable>;
  propertyValue: Array<XMLLinkedPropertyValue>;
  value: Array<XMLLinkedPropertyValue>;
  resource: Array<XMLLinkedResource | { resource: Array<XMLLinkedResource> }>;
  text: Array<XMLLinkedText>;
  set: Array<XMLLinkedSet>;
  dictionaryUnit: Array<XMLLinkedDictionaryUnit>;
  discourseUnit: Array<XMLLinkedDiscourseUnit>;
  epigraphicUnit: Array<XMLLinkedEpigraphicUnit>;
  scriptUnit: Array<XMLLinkedScriptUnit>;
}>;

export type RawOchre = XMLData["result"]["ochre"];

type ItemViewParser<T extends ReadonlyArray<string>> = (
  view: XMLItemView | undefined,
  context: Pick<Resource<T, "topLevel">, "belongsTo" | "metadata">,
) => Webpage<T> | null;

type SetItemCategoryFromCategories<
  T extends ReadonlyArray<SetItemCategory> | undefined,
> =
  T extends ReadonlyArray<infer U>
    ? Extract<U, SetItemCategory>
    : SetItemCategory;

type PropertyDataType =
  | "string"
  | "coordinate"
  | "IDREF"
  | "date"
  | "dateTime"
  | "integer"
  | "decimal"
  | "time"
  | "boolean";

type XMLPropertyValueNode = NonNullable<XMLProperty["value"]>[number] & {
  payload?: string;
};

function isXMLContextGroup(
  context: XMLContext[number],
): context is XMLContextGroup {
  return "context" in context;
}

function isXMLContextItem(
  context: XMLContextGroup["context"][number],
): context is XMLContextItem {
  return "project" in context;
}

type HierarchyEntryCategory = ItemLinkCategory | "heading";

type HierarchyEntry = {
  category: HierarchyEntryCategory;
  item: unknown;
  fallbackIndex: number;
};

type EmbeddedItemParserOptions<T extends ReadonlyArray<string>> =
  ParserOptions<T> & {
    containedItemCategory?: ContainedItemCategoryOption<ItemCategory>;
  };

type RegistryParserOptions = ParserOptions<ReadonlyArray<string>>;
type RegistryEmbeddedOptions = EmbeddedItemParserOptions<ReadonlyArray<string>>;

/**
Everything the parsers need to know about one OCHRE item category

The category list used to be spelled out in four `switch` statements and four
constant tables, so adding a category meant finding all eight. It is one
table now: a category is whatever has a row here.
*/
type ItemCategoryEntry = {
  parseEmbedded:
    | ((item: unknown, options: RegistryEmbeddedOptions) => unknown)
    | null;
  parseSetItem:
    | ((item: unknown, options: RegistryParserOptions) => unknown)
    | null;
  parseLink:
    | ((item: unknown, options: RegistryParserOptions) => unknown)
    | null;
};

const ITEM_CATEGORIES = {
  tree: {
    parseEmbedded: (item, options) =>
      parseTree(item as XMLTree, {
        ...options,
        containedItemCategory: normalizeTreeItemCategory(
          options.containedItemCategory,
        ),
      }),
    parseSetItem: (item, options) => parseSetTree(item as XMLTree, options),
    parseLink: (item, options) =>
      parseTreeItemLink(item as XMLLinkedTree, options),
  },
  bibliography: {
    parseEmbedded: (item, options) =>
      parseBibliography(item as XMLBibliography, options),
    parseSetItem: (item, options) =>
      parseSetBibliography(item as XMLBibliography, options),
    parseLink: (item, options) =>
      parseBibliographyItemLink(item as XMLLinkedBibliography, options),
  },
  concept: {
    parseEmbedded: (item, options) => parseConcept(item as XMLConcept, options),
    parseSetItem: (item, options) =>
      parseSetConcept(item as XMLConcept, options),
    parseLink: (item, options) =>
      parseConceptItemLink(item as XMLLinkedConcept, options),
  },
  spatialUnit: {
    parseEmbedded: (item, options) =>
      parseSpatialUnit(item as XMLSpatialUnit, options),
    parseSetItem: (item, options) =>
      parseSetSpatialUnit(item as XMLSpatialUnit, options),
    parseLink: (item, options) =>
      parseSpatialUnitItemLink(item as XMLLinkedSpatialUnit, options),
  },
  period: {
    parseEmbedded: (item, options) => parsePeriod(item as XMLPeriod, options),
    parseSetItem: (item, options) => parseSetPeriod(item as XMLPeriod, options),
    parseLink: (item, options) =>
      parsePeriodItemLink(item as XMLLinkedPeriod, options),
  },
  person: {
    parseEmbedded: (item, options) => parsePerson(item as XMLPerson, options),
    parseSetItem: (item, options) => {
      const person = item as XMLPerson;
      return withSetItemProperties(
        parsePerson(person, options),
        person.properties,
        options,
      );
    },
    parseLink: (item, options) =>
      parsePersonItemLink(item as XMLLinkedPerson, options),
  },
  propertyVariable: {
    parseEmbedded: (item, options) =>
      parsePropertyVariable(item as XMLPropertyVariable, options),
    parseSetItem: (item, options) =>
      parsePropertyVariable(item as XMLPropertyVariable, options),
    parseLink: (item, options) =>
      parsePropertyVariableItemLink(item as XMLLinkedPropertyVariable, options),
  },
  propertyValue: {
    parseEmbedded: (item, options) =>
      parsePropertyValue(item as XMLPropertyValueItem, options),
    parseSetItem: (item, options) => {
      const propertyValue = item as XMLPropertyValueItem;
      return withSetItemProperties(
        parsePropertyValue(propertyValue, options),
        propertyValue.properties,
        options,
      );
    },
    parseLink: (item, options) =>
      parsePropertyValueItemLink(item as XMLLinkedPropertyValue, options),
  },
  resource: {
    parseEmbedded: (item, options) =>
      parseResource(item as XMLResource, options),
    parseSetItem: (item, options) =>
      parseSetResource(item as XMLResource, options),
    parseLink: (item, options) =>
      parseResourceItemLink(item as XMLLinkedResource, options),
  },
  text: {
    parseEmbedded: (item, options) => parseText(item as XMLText, options),
    parseSetItem: (item, options) => parseText(item as XMLText, options),
    parseLink: (item, options) =>
      parseTextItemLink(item as XMLLinkedText, options),
  },
  set: {
    parseEmbedded: (item, options) => parseSet(item as XMLSet, options),
    parseSetItem: (item, options) => parseSetSet(item as XMLSet, options),
    parseLink: (item, options) =>
      parseSetItemLink(item as XMLLinkedSet, options),
  },
  dictionaryUnit: {
    parseEmbedded: (item, options) =>
      parseDictionaryUnit(item as XMLDictionaryUnit, options),
    parseSetItem: (item, options) => {
      const dictionaryUnit = item as XMLDictionaryUnit;
      return withSetItemProperties(
        parseDictionaryUnit(dictionaryUnit, options),
        dictionaryUnit.properties,
        options,
      );
    },
    parseLink: (item, options) =>
      parseBaseItemLink(
        "dictionaryUnit",
        item as XMLLinkedDictionaryUnit,
        options,
      ),
  },
  discourseUnit: {
    parseEmbedded: (item, options) =>
      parseDiscourseUnit(item as XMLDiscourseUnit, options),
    parseSetItem: (item, options) => {
      const discourseUnit = item as XMLDiscourseUnit;
      return withSetItemProperties(
        parseDiscourseUnit(discourseUnit, options),
        discourseUnit.properties,
        options,
      );
    },
    parseLink: (item, options) =>
      parseBaseItemLink(
        "discourseUnit",
        item as XMLLinkedDiscourseUnit,
        options,
      ),
  },
  epigraphicUnit: {
    parseEmbedded: (item, options) =>
      parseEpigraphicUnit(item as XMLEpigraphicUnit, options),
    parseSetItem: (item, options) => {
      const epigraphicUnit = item as XMLEpigraphicUnit;
      return withSetItemProperties(
        parseEpigraphicUnit(epigraphicUnit, options),
        epigraphicUnit.properties,
        options,
      );
    },
    parseLink: (item, options) =>
      parseBaseItemLink(
        "epigraphicUnit",
        item as XMLLinkedEpigraphicUnit,
        options,
      ),
  },
  scriptUnit: {
    parseEmbedded: (item, options) =>
      parseScriptUnit(item as XMLScriptUnit, options),
    parseSetItem: (item, options) => {
      const scriptUnit = item as XMLScriptUnit;
      return withSetItemProperties(
        parseScriptUnit(scriptUnit, options),
        scriptUnit.properties,
        options,
      );
    },
    parseLink: (item, options) =>
      parseScriptUnitItemLink(item as XMLLinkedScriptUnit, options),
  },
  heading: { parseEmbedded: null, parseSetItem: null, parseLink: null },
} as const satisfies Record<HierarchyEntryCategory, ItemCategoryEntry>;

const PROPERTY_DATA_TYPES = [
  "string",
  "coordinate",
  "IDREF",
  "date",
  "dateTime",
  "integer",
  "decimal",
  "time",
  "boolean",
] as const satisfies ReadonlyArray<PropertyDataType>;

export function parseIdentification<T extends ReadonlyArray<string>>(
  rawIdentification: XMLIdentification,
  options: ParserOptions<T>,
): Identification<T> {
  const label = parseRequiredContentLike(rawIdentification.label, options);
  const abbreviation = parseContentLike(
    rawIdentification.abbreviation,
    options,
  );

  return {
    label,
    abbreviation,
    code: parseStringLike(rawIdentification.code),
    email: parseStringLike(rawIdentification.email),
    website: parseStringLike(rawIdentification.website),
  };
}

function emptyIdentification<T extends ReadonlyArray<string>>(
  options: ParserOptions<T>,
): Identification<T> {
  return {
    label: MultilingualString.empty(options.languages),
    abbreviation: null,
    code: null,
    email: null,
    website: null,
  };
}

function parseOptionalIdentification<T extends ReadonlyArray<string>>(
  rawIdentification: XMLIdentification | undefined,
  options: ParserOptions<T>,
): Identification<T> {
  return rawIdentification == null
    ? emptyIdentification(options)
    : parseIdentification(rawIdentification, options);
}

function parseContextItem(contextItem: XMLContextValue): ContextItem {
  return {
    uuid: contextItem.uuid ?? null,
    publicationDateTime: contextItem.publicationDateTime ?? null,
    index: contextItem.n,
    content: contextItem.payload,
  };
}

function emptyContextItem(): ContextItem {
  return { uuid: null, publicationDateTime: null, index: 0, content: "" };
}

function parseContextNode(
  rawContextItem: XMLContextItem,
): ContextNode<ContextItemCategory> {
  const node: ContextNode<ContextItemCategory> = {
    tree:
      rawContextItem.tree[0] == null
        ? emptyContextItem()
        : parseContextItem(rawContextItem.tree[0]),
    project: parseContextItem(rawContextItem.project),
    heading: [],
  };

  const headings = rawContextItem.heading ?? [];
  for (const heading of headings) {
    node.heading.push(parseContextItem(heading));
  }

  for (const { alias, category } of CONTEXT_CATEGORY_ALIASES) {
    const contextValues =
      rawContextItem[
        alias as Exclude<
          keyof XMLContextItem,
          "project" | "tree" | "displayPath"
        >
      ] ?? [];
    for (const contextValue of contextValues) {
      const parsedItems = node[category] ?? [];
      parsedItems.push(parseContextItem(contextValue));
      node[category] = parsedItems;
    }
  }

  return node;
}

function parseContext(rawContext: XMLContext): Context<ContextItemCategory> {
  const nodes: Array<ContextNode<ContextItemCategory>> = [];
  let displayPath = "";

  for (const rawContextOuterItem of rawContext) {
    if (!isXMLContextGroup(rawContextOuterItem)) {
      continue;
    }

    displayPath ||= rawContextOuterItem.displayPath;

    for (const rawContextItem of rawContextOuterItem.context) {
      if (!isXMLContextItem(rawContextItem)) {
        continue;
      }

      nodes.push(parseContextNode(rawContextItem));
    }
  }

  return { nodes, displayPath };
}

function parseEventReference<T extends ReadonlyArray<string>>(
  rawReference:
    | (XMLContent & { uuid: string; publicationDateTime?: Date })
    | undefined,
  options: ParserOptions<T>,
): {
  uuid: string;
  label: MultilingualString<T>;
  publicationDateTime: Date | null;
} | null {
  if (rawReference == null) {
    return null;
  }

  return {
    uuid: rawReference.uuid,
    label: parseRequiredContentLike(rawReference, options),
    publicationDateTime: rawReference.publicationDateTime ?? null,
  };
}

function parseEvent<T extends ReadonlyArray<string>>(
  rawEvent: XMLEvent,
  options: ParserOptions<T>,
): Event<T> {
  const startDate = rawEvent.dateTime ?? null;
  const endDate = rawEvent.endDateTime ?? null;
  const date =
    startDate == null
      ? null
      : endDate == null
        ? startDate
        : { start: startDate, end: endDate };

  return {
    date,
    partialDate: parsePartialDate(rawEvent.partialDates),
    label: parseRequiredContentLike(rawEvent.label, options),
    comment: parseContentLike(rawEvent.comment, options),
    agent: parseEventReference(rawEvent.agent, options),
    location: parseEventReference(rawEvent.location, options),
    other:
      rawEvent.other == null
        ? null
        : {
            uuid: rawEvent.other.uuid ?? null,
            category: normalizeItemCategory(rawEvent.other.category),
            label: parseRequiredContentLike(rawEvent.other, options),
            publicationDateTime: rawEvent.other.publicationDateTime ?? null,
          },
    period: parseEventReference(rawEvent.period, options),
  };
}

function parseBaseItem<U extends ItemCategory, T extends ReadonlyArray<string>>(
  category: U,
  rawItem: Partial<XMLBaseItem> & {
    uuid?: string;
    publicationDateTime?: Date;
    date?: Date | XMLString;
  },
  options: ParserOptions<T>,
): BaseItem<U, T, "embedded"> {
  const events: Array<Event<T>> = Array.from(
    rawItem.events?.event ?? [],
    (event) => parseEvent(event, options),
  );

  const creators: Array<Person<T, "embedded">> = Array.from(
    rawItem.creators?.creator ?? [],
    (creator) => parsePerson(creator, options),
  );

  return {
    uuid: rawItem.uuid ?? "",
    category,
    belongsTo: null,
    metadata: null,
    persistentUrl: null,
    publicationDateTime: rawItem.publicationDateTime ?? null,
    context: rawItem.context == null ? null : parseContext(rawItem.context),
    date: rawItem.date instanceof Date ? rawItem.date : null,
    license: parseLicense(rawItem.availability),
    copyright:
      rawItem.copyright == null
        ? null
        : parseContentLike(rawItem.copyright, options),
    watermark:
      rawItem.watermark == null
        ? null
        : parseContentLike(rawItem.watermark, options),
    identification: parseOptionalIdentification(
      rawItem.identification,
      options,
    ),
    creators,
    description: parseContentLike(rawItem.description, options),
    events,
  };
}

function pushCategory(
  categories: Array<SetItemCategory>,
  category: SetItemCategory,
): void {
  if (!categories.includes(category)) {
    categories.push(category);
  }
}

function getHierarchyEntryCategory(key: string): HierarchyEntryCategory | null {
  return ITEM_CATEGORY_BY_ALIAS.get(key) ?? null;
}

/**
A group element wrapping child resources rather than being one itself

A schema rather than a hand-written predicate: `v.is` narrows to exactly what
it checked, and a wrapper is distinguished from a resource by carrying no
`uuid`, which the `undefined` entry states rather than leaving to a
`!("uuid" in value)` test whose false branch means nothing in particular.
*/
const resourceWrapperSchema = v.looseObject({
  uuid: v.undefined(),
  resource: v.array(v.unknown()),
});

function isResourceWrapper(
  value: unknown,
): value is { resource: Array<unknown> } {
  return v.is(resourceWrapperSchema, value);
}

function sourceOrderSort(left: HierarchyEntry, right: HierarchyEntry): number {
  const leftIndex = getXMLSourceIndex(left.item);
  const rightIndex = getXMLSourceIndex(right.item);
  if (leftIndex !== rightIndex && leftIndex != null && rightIndex != null) {
    return leftIndex - rightIndex;
  }

  return left.fallbackIndex - right.fallbackIndex;
}

function collectHierarchyEntries(
  hierarchy: unknown,
  categories?: ReadonlyArray<HierarchyEntryCategory>,
): Array<HierarchyEntry> {
  const entries: Array<HierarchyEntry> = [];

  let fallbackIndex = 0;
  for (const [key, values] of readEntries(hierarchy)) {
    const category = getHierarchyEntryCategory(key);
    if (
      category == null ||
      !(categories == null || categories.includes(category))
    ) {
      continue;
    }

    if (!Array.isArray(values)) {
      continue;
    }

    for (const value of values) {
      const items =
        category === "resource" && isResourceWrapper(value)
          ? value.resource
          : [value];
      for (const item of items) {
        entries.push({ category, item, fallbackIndex });
        fallbackIndex += 1;
      }
    }
  }

  entries.sort(sourceOrderSort);
  return entries;
}

function inferItemCategories(
  hierarchy: XMLItemHierarchy | undefined,
): Array<SetItemCategory> {
  const categories: Array<SetItemCategory> = [];
  if (hierarchy == null) {
    return categories;
  }

  for (const entry of collectHierarchyEntries(hierarchy)) {
    if (entry.category === "heading") {
      for (const category of inferItemCategories(
        entry.item as XMLItemHierarchy,
      )) {
        pushCategory(categories, category);
      }
      continue;
    }

    if (entry.category === "dictionaryUnit") {
      continue;
    }

    pushCategory(categories, entry.category);
  }

  return categories;
}

function normalizeSetItemCategories<U extends SetItemCategory>(
  containedItemCategory: U | ReadonlyArray<U> | undefined,
): Array<U> | null {
  if (containedItemCategory == null) {
    return null;
  }

  const categories =
    typeof containedItemCategory === "string"
      ? [containedItemCategory]
      : containedItemCategory;
  const uniqueCategories: Array<U> = [];
  for (const category of categories) {
    if (!uniqueCategories.includes(category)) {
      uniqueCategories.push(category);
    }
  }

  return uniqueCategories;
}

function normalizeTreeItemCategory(
  containedItemCategory:
    | SetItemCategory
    | ReadonlyArray<SetItemCategory>
    | undefined,
): TreeItemCategory | undefined {
  if (
    typeof containedItemCategory !== "string" &&
    containedItemCategory != null
  ) {
    throw new Error("Tree containedItemCategory must be a single category", {
      cause: containedItemCategory,
    });
  }

  if (containedItemCategory === "tree") {
    throw new Error('Tree containedItemCategory cannot be "tree"', {
      cause: containedItemCategory,
    });
  }

  return containedItemCategory;
}

function resolveTreeItemCategory<U extends TreeItemCategory>(
  rawTree: XMLTree,
  containedItemCategory: U | undefined,
): U | null {
  const inferredCategories = inferItemCategories(rawTree.items);
  if (inferredCategories.length > 1) {
    throw new Error(
      `Expected Tree items to contain one category, received ${inferredCategories.join(", ")}`,
      { cause: inferredCategories },
    );
  }

  const inferredCategory = inferredCategories[0] ?? null;
  if (inferredCategory === "tree") {
    throw new Error('Tree items cannot contain category "tree"', {
      cause: inferredCategory,
    });
  }

  if (
    containedItemCategory !== inferredCategory &&
    containedItemCategory != null &&
    inferredCategory != null
  ) {
    throw new Error(
      `Tree containedItemCategory "${containedItemCategory}" does not match XML items category "${inferredCategory}"`,
      { cause: { containedItemCategory, inferredCategory } },
    );
  }

  return containedItemCategory ?? (inferredCategory as U | null);
}

function parseImage<T extends ReadonlyArray<string>>(
  rawImage: XMLImage | undefined,
  options: ParserOptions<T>,
): Image<T> | null {
  if (rawImage == null) {
    return null;
  }

  return {
    publicationDateTime: rawImage.publicationDateTime ?? null,
    identification:
      rawImage.identification == null
        ? null
        : parseIdentification(rawImage.identification, options),
    href: parseHref(rawImage.href),
    htmlImgSrcPrefix: rawImage.htmlImgSrcPrefix ?? null,
    height: rawImage.height ?? null,
    width: rawImage.width ?? null,
    fileSize: rawImage.fileSize ?? null,
    base64: rawImage.payload ?? null,
  };
}

function parseDownloadOptions(
  rawDownloadOptions: XMLDownloadOptions | undefined,
): Array<DownloadOption> {
  return Array.from(rawDownloadOptions?.option ?? [], (option) => ({
    type: option.type,
    href: transformPermanentIdentificationUrl(option.href),
    fileFormat: option.fileFormat,
    fileSize: option.fileSize ?? null,
  }));
}

function parseHref(href: string | undefined): string | null {
  return href == null ? null : transformPermanentIdentificationUrl(href);
}

function parseCoordinatesSource<T extends ReadonlyArray<string>>(
  source: XMLCoordinate["source"] | undefined,
  options: ParserOptions<T>,
): CoordinatesSource<T> | null {
  if (source == null) {
    return null;
  }

  switch (source.context) {
    case "self": {
      return {
        context: "self",
        uuid: source.label.uuid,
        label: parseRequiredContentLike(source.label, options),
      };
    }
    case "related": {
      const value = source.value[0];
      return {
        context: "related",
        uuid: source.label.uuid,
        label: parseRequiredContentLike(source.label, options),
        value:
          value == null
            ? MultilingualString.empty(options.languages)
            : parseRequiredContentLike(value, options),
      };
    }
    case "inherited": {
      const itemLabel = source.item?.label ?? source.value?.[0];
      return {
        context: "inherited",
        uuid: source.label.uuid,
        label: parseRequiredContentLike(source.label, options),
        item: {
          uuid: itemLabel?.uuid ?? source.item?.uuid ?? null,
          label:
            itemLabel == null
              ? MultilingualString.empty(options.languages)
              : parseRequiredContentLike(itemLabel, options),
        },
      };
    }
  }
}

function parseCoordinate<T extends ReadonlyArray<string>>(
  coordinate: XMLCoordinate,
  options: ParserOptions<T>,
): Coordinates<T> {
  switch (coordinate.type) {
    case "point": {
      const [x, y, z] = (coordinate.rawValue ?? "")
        .split(",")
        .map((part) => (part.trim() === "" ? NaN : Number(part)));

      return {
        type: "point",
        latitude: coordinate.latitude,
        longitude: coordinate.longitude,
        altitude: coordinate.altitude ?? null,
        crs:
          x != null &&
          y != null &&
          coordinate.WKID != null &&
          coordinate.WKID !== 4326 &&
          Number.isFinite(x) &&
          Number.isFinite(y)
            ? {
                wkid: coordinate.WKID,
                x,
                y,
                z: z != null && Number.isFinite(z) ? z : null,
              }
            : null,
        source: parseCoordinatesSource(coordinate.source, options),
      };
    }
    case "plane": {
      return {
        type: "plane",
        minimum: {
          latitude: coordinate.minimum.latitude,
          longitude: coordinate.minimum.longitude,
        },
        maximum: {
          latitude: coordinate.maximum.latitude,
          longitude: coordinate.maximum.longitude,
        },
        source: parseCoordinatesSource(coordinate.source, options),
      };
    }
  }
}

export function parseCoordinates<T extends ReadonlyArray<string>>(
  rawCoordinates: XMLCoordinates | undefined,
  options: ParserOptions<T>,
): Array<Coordinates<T>> {
  const coordinates: Array<Coordinates<T>> = Array.from(
    rawCoordinates?.coord ?? [],
    (coordinate) => parseCoordinate(coordinate, options),
  );

  return coordinates;
}

function parseImageMapArea(area: XMLImageMapArea): ImageMapArea {
  const coords: Array<number> = [];
  for (const coord of area.coords.split(",")) {
    const parsedCoord = Number(coord.trim());
    coords.push(Number.isNaN(parsedCoord) ? 0 : parsedCoord);
  }

  const shape =
    area.shape === "rect"
      ? "rectangle"
      : area.shape === "circle"
        ? "circle"
        : area.shape === "point"
          ? "point"
          : "polygon";

  return {
    uuid: area.uuid,
    publicationDateTime: area.publicationDateTime ?? null,
    type: area.type,
    title: area.title,
    slug: area.slug ?? null,
    items: [
      shape === "rectangle"
        ? {
            shape,
            coords: [
              coords[0] ?? 0,
              coords[1] ?? 0,
              coords[2] ?? 0,
              coords[3] ?? 0,
            ],
          }
        : shape === "circle"
          ? {
              shape,
              center: { x: coords[0] ?? 0, y: coords[1] ?? 0 },
              radius: coords[2] ?? 0,
            }
          : shape === "point"
            ? { shape, point: { x: coords[0] ?? 0, y: coords[1] ?? 0 } }
            : { shape, coords },
    ],
  };
}

function parseImageMap(rawImageMap: XMLImageMap | undefined): ImageMap | null {
  if (rawImageMap == null) {
    return null;
  }

  const areas: Array<ImageMapArea> = Array.from(rawImageMap.area, (area) =>
    parseImageMapArea(area),
  );

  return { areas, width: rawImageMap.width, height: rawImageMap.height };
}

function parseNote<T extends ReadonlyArray<string>>(
  rawNote: XMLNote,
  options: ParserOptions<T>,
): Note<T> {
  const authors: Array<Person<T, "embedded">> = Array.from(
    rawNote.authors?.author ?? [],
    (author) => parsePerson(author, options),
  );

  const content =
    rawNote.content == null
      ? multilingualFromText(parseXMLString(rawNote), options)
      : parseRequiredContentLike(rawNote as XMLContent, options);

  return {
    number: rawNote.noteNo ?? 0,
    title: parseNoteTitle(rawNote, options),
    content,
    authors,
  };
}

function parseNoteTitle<T extends ReadonlyArray<string>>(
  rawNote: XMLNote,
  options: ParserOptions<T>,
): MultilingualString<T> | null {
  if (rawNote.title != null) {
    return multilingualFromText(rawNote.title, options);
  }

  const titleContent: Partial<Record<T[number], string>> = {};
  const noteContents = rawNote.content ?? [];
  for (const content of noteContents) {
    if (!options.languages.includes(content.lang) || content.title == null) {
      continue;
    }

    titleContent[content.lang as T[number]] = content.title;
  }

  if (Object.keys(titleContent).length > 0) {
    return MultilingualString.fromObject(titleContent, options.languages);
  }

  for (const content of noteContents) {
    if (content.lang !== "zxx" && content.title != null) {
      return multilingualFromText(content.title, options);
    }
  }

  return null;
}

export function parseNotes<T extends ReadonlyArray<string>>(
  rawNotes: { note: Array<XMLNote> } | undefined,
  options: ParserOptions<T>,
): Array<Note<T>> {
  const notes: Array<Note<T>> = Array.from(rawNotes?.note ?? [], (note) =>
    parseNote(note, options),
  );

  return notes;
}

function parsePropertyDataType(dataType: string | undefined): PropertyDataType {
  if (dataType === "" || dataType == null) {
    return "string";
  }

  const normalizedDataType = dataType.startsWith("xs:")
    ? dataType.slice(3)
    : dataType;

  for (const propertyDataType of PROPERTY_DATA_TYPES) {
    if (normalizedDataType === propertyDataType) {
      return propertyDataType;
    }
  }

  throw new Error(`Invalid property value data type: ${dataType}`, {
    cause: dataType,
  });
}

function parsePropertyValueContent<T extends ReadonlyArray<string>>(
  value: XMLPropertyValueNode,
  options: ParserOptions<T>,
): PropertyValueContent<T> {
  const dataType = parsePropertyDataType(value.dataType);
  const rawLabel =
    value.content != null
      ? parseRequiredContentLike(value as XMLContent, options)
      : value.payload != null && value.payload !== ""
        ? multilingualFromText(value.payload, options)
        : null;
  const contentText = readPropertyValueText(
    value,
    () => rawLabel?.getText(rawLabel.getDefaultLanguage()) ?? null,
  );
  const common = {
    hierarchy: {
      isLeaf: value.inherited == null || !value.inherited,
      level: value.i ?? null,
    },
    label: rawLabel,
    isUncertain: value.isUncertain === "true",
    derivation: value.derivation ?? null,
    category: value.category ?? null,
    type: value.type ?? null,
    uuid: value.uuid == null || value.uuid === "" ? null : value.uuid,
    publicationDateTime: value.publicationDateTime ?? null,
    unit: value.unit ?? null,
    href: parseHref(value.href),
    height: value.height ?? null,
    width: value.width ?? null,
    fileSize: value.fileSize ?? null,
    slug: value.slug ?? null,
  };

  switch (dataType) {
    case "integer":
    case "decimal":
    case "time": {
      const numericContent = Number(contentText);
      return {
        ...common,
        dataType,
        content: Number.isNaN(numericContent) ? 0 : numericContent,
      };
    }
    case "boolean": {
      return { ...common, dataType, content: contentText === "true" };
    }
    case "string":
    case "coordinate":
    case "IDREF":
    case "date":
    case "dateTime": {
      return { ...common, dataType, content: contentText };
    }
  }
}

function parseProperty<T extends ReadonlyArray<string>>(
  rawProperty: XMLProperty,
  options: ParserOptions<T>,
): Property<T> {
  const values: Array<PropertyValueContent<T>> = Array.from(
    rawProperty.value ?? [],
    (value) => parsePropertyValueContent(value, options),
  );

  const properties: Array<Property<T>> = Array.from(
    rawProperty.property ?? [],
    (property) => parseProperty(property, options),
  );

  return {
    variable: {
      uuid: rawProperty.label.uuid,
      label: parseRequiredContentLike(rawProperty.label, options),
      publicationDateTime: rawProperty.label.publicationDateTime ?? null,
      relation: rawProperty.label.relation ?? null,
    },
    values,
    comment: parseContentLike(rawProperty.comment, options),
    properties,
  };
}

export function parseProperties<T extends ReadonlyArray<string>>(
  rawProperties: { property: Array<XMLProperty> } | undefined,
  options: ParserOptions<T>,
): Array<Property<T>> {
  const properties: Array<Property<T>> = Array.from(
    rawProperties?.property ?? [],
    (property) => parseProperty(property, options),
  );

  return properties;
}

function parseSimplifiedProperty<T extends ReadonlyArray<string>>(
  rawProperty: XMLSimplifiedProperty,
  options: ParserOptions<T>,
): SimplifiedProperty<T> {
  const values: Array<PropertyValueContent<T>> = Array.from(
    rawProperty.value ?? [],
    (value) => parsePropertyValueContent(value, options),
  );

  const properties: Array<SimplifiedProperty<T>> = Array.from(
    rawProperty.property ?? [],
    (property) => parseSimplifiedProperty(property, options),
  );

  return {
    variable: {
      uuid: rawProperty.label.uuid,
      label: parseContentLikeText(rawProperty.label, options),
      publicationDateTime: rawProperty.label.publicationDateTime ?? null,
      relation: rawProperty.label.relation ?? null,
    },
    values,
    comment: parseContentLike(rawProperty.comment, options),
    properties,
  };
}

export function parseSimplifiedProperties<T extends ReadonlyArray<string>>(
  rawProperties: { property: Array<XMLSimplifiedProperty> } | undefined,
  options: ParserOptions<T>,
): Array<SimplifiedProperty<T>> {
  const properties: Array<SimplifiedProperty<T>> = Array.from(
    rawProperties?.property ?? [],
    (property) => parseSimplifiedProperty(property, options),
  );

  return properties;
}

function parseSetItemProperty<T extends ReadonlyArray<string>>(
  rawProperty: XMLProperty,
  options: ParserOptions<T>,
): SetItemProperty<T> {
  const property = parseProperty(rawProperty, options);
  return {
    variable: property.variable,
    values: property.values,
    comment: property.comment,
  };
}

function parseSetItemProperties<T extends ReadonlyArray<string>>(
  rawProperties: { property: Array<XMLProperty> } | undefined,
  options: ParserOptions<T>,
): Array<SetItemProperty<T>> {
  const properties: Array<SetItemProperty<T>> = Array.from(
    rawProperties?.property ?? [],
    (property) => parseSetItemProperty(property, options),
  );

  return properties;
}

function withSetItemProperties<
  U extends { properties: Array<Property<T>> },
  T extends ReadonlyArray<string>,
>(
  item: U,
  rawProperties: { property: Array<XMLProperty> } | undefined,
  options: ParserOptions<T>,
): Omit<U, "properties"> & { properties: Array<SetItemProperty<T>> } {
  return {
    ...item,
    properties: parseSetItemProperties(rawProperties, options),
  };
}

function withoutItems<U extends { items: unknown }>(item: U): Omit<U, "items"> {
  const { items: _items, ...itemWithoutItems } = item;
  return itemWithoutItems;
}

function parseEmbeddedItemEntry<T extends ReadonlyArray<string>>(
  entry: HierarchyEntry,
  options: EmbeddedItemParserOptions<T>,
): Item<ItemCategory, SetItemCategory, T, "embedded"> | null {
  const parse = ITEM_CATEGORIES[entry.category].parseEmbedded;

  return parse == null ? null : parse(entry.item, options);
}

function parseItemHierarchy<T extends ReadonlyArray<string>>(
  hierarchy: XMLItemHierarchy | undefined,
  options: ParserOptions<T>,
  categories?: ReadonlyArray<ItemCategory>,
): Array<Item<ItemCategory, SetItemCategory, T, "embedded">> {
  const items: Array<Item<ItemCategory, SetItemCategory, T, "embedded">> = [];
  if (hierarchy == null) {
    return items;
  }

  for (const entry of collectHierarchyEntries(hierarchy, categories)) {
    const item = parseEmbeddedItemEntry(entry, options);
    if (item != null) {
      items.push(item);
    }
  }

  return items;
}

function parseSetItemHierarchy<T extends ReadonlyArray<string>>(
  hierarchy: XMLItemHierarchy | undefined,
  options: ParserOptions<T>,
  categories?: ReadonlyArray<SetItemCategory>,
): Array<SetItem<SetItemCategory, T>> {
  const items: Array<SetItem<SetItemCategory, T>> = [];
  if (hierarchy == null) {
    return items;
  }

  for (const entry of collectHierarchyEntries(hierarchy, categories)) {
    const parse = ITEM_CATEGORIES[entry.category].parseSetItem;

    if (parse != null) {
      items.push(parse(entry.item, options));
    }
  }

  return items;
}

function normalizeTreeLinkItemsCategory(
  type: string | undefined,
): TreeItemCategory | null {
  const category = normalizeItemCategory(type);
  if (category === "tree" || category == null) {
    return null;
  }

  return category;
}

function normalizeSetLinkItemsCategory(
  type: string | undefined,
): Array<SetItemCategory> | null {
  const category = normalizeItemCategory(type);
  return category == null ? null : [category];
}

function parseBaseItemLink<
  U extends ItemLinkCategory,
  T extends ReadonlyArray<string>,
>(
  category: U,
  rawItem: {
    uuid?: string;
    publicationDateTime?: Date;
    context?: XMLContext;
    date?: Date | XMLString;
    identification?: XMLIdentification;
    description?: XMLContent;
  },
  options: ParserOptions<T>,
): BaseItemLink<U, T> {
  return {
    uuid: rawItem.uuid ?? "",
    category,
    publicationDateTime: rawItem.publicationDateTime ?? null,
    context: rawItem.context == null ? null : parseContext(rawItem.context),
    date: rawItem.date instanceof Date ? rawItem.date : null,
    identification: parseOptionalIdentification(
      rawItem.identification,
      options,
    ),
    description: parseContentLike(rawItem.description, options),
  };
}

function parseBibliographySourceDocument(
  sourceDocument: XMLBibliography["sourceDocument"] | undefined,
): BibliographySourceDocument | null {
  if (sourceDocument == null) {
    return null;
  }

  return {
    uuid: sourceDocument.uuid,
    content: sourceDocument.payload,
    href: parseHref(sourceDocument.href),
    publicationDateTime: sourceDocument.publicationDateTime ?? null,
  };
}

function parseBibliographyStartDate(
  startDate:
    | NonNullable<NonNullable<XMLBibliography["publicationInfo"]>["startDate"]>
    | undefined,
): Date | null {
  if (startDate == null) {
    return null;
  }

  return new Date(
    startDate.year ?? 0,
    Math.max((startDate.month ?? 0) - 1, 0),
    startDate.day ?? 0,
  );
}

function parseBibliographyEntryInfo(
  entryInfo: XMLBibliography["entryInfo"] | undefined,
): BibliographyEntryInfo | null {
  if (
    entryInfo == null ||
    (entryInfo.payload == null &&
      entryInfo.startIssue == null &&
      entryInfo.startVolume == null &&
      entryInfo.startPage == null &&
      entryInfo.endPage == null)
  ) {
    return null;
  }

  return {
    content: entryInfo.payload ?? null,
    startIssue: entryInfo.startIssue ?? "",
    startVolume: entryInfo.startVolume ?? "",
    startPage: entryInfo.startPage ?? "",
    endPage: entryInfo.endPage ?? "",
  };
}

function firstItemLink<
  U extends ItemLinkCategory,
  T extends ReadonlyArray<string>,
>(
  rawLinks: XMLLink | XMLDataItem | undefined,
  options: ParserOptions<T>,
): ItemLink<U, T> | null {
  const links = parseLinks(rawLinks, options);
  const link = links[0];
  return (link ?? null) as ItemLink<U, T> | null;
}

function parsePersonItemLinks<T extends ReadonlyArray<string>>(
  rawPersons: Array<XMLLinkedPerson> | undefined,
  options: ParserOptions<T>,
): Array<ItemLink<"person", T>> {
  const people: Array<ItemLink<"person", T>> = Array.from(
    rawPersons ?? [],
    (person) => parsePersonItemLink(person, options),
  );

  return people;
}

function parsePeriodItemLinks<T extends ReadonlyArray<string>>(
  rawPeriods: Array<XMLLinkedPeriod> | undefined,
  options: ParserOptions<T>,
): Array<ItemLink<"period", T>> {
  const periods: Array<ItemLink<"period", T>> = Array.from(
    rawPeriods ?? [],
    (period) => parsePeriodItemLink(period, options),
  );

  return periods;
}

function parseTreeItemLink<T extends ReadonlyArray<string>>(
  rawTree: XMLLinkedTree,
  options: ParserOptions<T>,
): ItemLink<"tree", T> {
  return {
    ...parseBaseItemLink("tree", rawTree, options),
    type: rawTree.type ?? null,
    containedItemCategory: normalizeTreeLinkItemsCategory(rawTree.type),
  };
}

function parseSetItemLink<T extends ReadonlyArray<string>>(
  rawSet: XMLLinkedSet,
  options: ParserOptions<T>,
): ItemLink<"set", T> {
  return {
    ...parseBaseItemLink("set", rawSet, options),
    type: rawSet.type ?? null,
    containedItemCategories: normalizeSetLinkItemsCategory(rawSet.type),
  };
}

function parseBibliographyItemLink<T extends ReadonlyArray<string>>(
  rawBibliography: XMLLinkedBibliography,
  options: ParserOptions<T>,
): ItemLink<"bibliography", T> {
  return {
    ...parseBaseItemLink("bibliography", rawBibliography, options),
    type: rawBibliography.type ?? null,
    zoteroId: rawBibliography.zoteroId ?? null,
    citationDetails: rawBibliography.citationDetails ?? null,
    citationFormat: parseContentLike(rawBibliography.citationFormat, options),
    citationFormatSpan: parseStringLike(rawBibliography.citationFormatSpan),
    referenceFormatDiv: parseStringLike(rawBibliography.referenceFormatDiv),
    image: parseImage(rawBibliography.image, options),
    sourceDocument: parseBibliographySourceDocument(
      rawBibliography.sourceDocument,
    ),
    publicationInfo:
      rawBibliography.publicationInfo == null
        ? null
        : {
            publishers: parsePersonItemLinks(
              rawBibliography.publicationInfo.publishers == null
                ? undefined
                : "publisher" in rawBibliography.publicationInfo.publishers
                  ? rawBibliography.publicationInfo.publishers.publisher
                  : rawBibliography.publicationInfo.publishers.publishers
                      .person,
              options,
            ),
            startDate: parseBibliographyStartDate(
              rawBibliography.publicationInfo.startDate,
            ),
          },
    entryInfo: parseBibliographyEntryInfo(rawBibliography.entryInfo),
    source: firstItemLink<TreeItemCategory, T>(rawBibliography.source, options),
    authors: parsePersonItemLinks(rawBibliography.authors?.person, options),
    periods: parsePeriodItemLinks(rawBibliography.periods?.period, options),
    properties: parseProperties(rawBibliography.properties, options),
  };
}

function parseConceptItemLink<T extends ReadonlyArray<string>>(
  rawConcept: XMLLinkedConcept,
  options: ParserOptions<T>,
): ItemLink<"concept", T> {
  return {
    ...parseBaseItemLink("concept", rawConcept, options),
    image: parseImage(rawConcept.image, options),
    coordinates: parseCoordinates(rawConcept.coordinates, options),
  };
}

function parseSpatialUnitItemLink<T extends ReadonlyArray<string>>(
  rawSpatialUnit: XMLLinkedSpatialUnit,
  options: ParserOptions<T>,
): ItemLink<"spatialUnit", T> {
  return {
    ...parseBaseItemLink("spatialUnit", rawSpatialUnit, options),
    image: parseImage(rawSpatialUnit.image, options),
    coordinates: parseCoordinates(rawSpatialUnit.coordinates, options),
  };
}

function parsePeriodItemLink<T extends ReadonlyArray<string>>(
  rawPeriod: XMLLinkedPeriod,
  options: ParserOptions<T>,
): ItemLink<"period", T> {
  return {
    ...parseBaseItemLink("period", rawPeriod, options),
    type: rawPeriod.type ?? null,
    coordinates: parseCoordinates(rawPeriod.coordinates, options),
  };
}

function parsePersonItemLink<T extends ReadonlyArray<string>>(
  rawPerson: XMLLinkedPerson,
  options: ParserOptions<T>,
): ItemLink<"person", T> {
  return {
    ...parseBaseItemLink("person", rawPerson, options),
    type: rawPerson.type ?? null,
    coordinates: parseCoordinates(rawPerson.coordinates, options),
  };
}

function parsePropertyVariableItemLink<T extends ReadonlyArray<string>>(
  rawPropertyVariable: XMLLinkedPropertyVariable,
  options: ParserOptions<T>,
): ItemLink<"propertyVariable", T> {
  return {
    ...parseBaseItemLink("propertyVariable", rawPropertyVariable, options),
    type: rawPropertyVariable.type ?? null,
    coordinates: parseCoordinates(rawPropertyVariable.coordinates, options),
  };
}

function parsePropertyValueItemLink<T extends ReadonlyArray<string>>(
  rawPropertyValue: XMLLinkedPropertyValue,
  options: ParserOptions<T>,
): ItemLink<"propertyValue", T> {
  return {
    ...parseBaseItemLink("propertyValue", rawPropertyValue, options),
    coordinates: parseCoordinates(rawPropertyValue.coordinates, options),
  };
}

function parseResourceItemLink<T extends ReadonlyArray<string>>(
  rawResource: XMLLinkedResource,
  options: ParserOptions<T>,
): ItemLink<"resource", T> {
  return {
    ...parseBaseItemLink("resource", rawResource, options),
    type: rawResource.type ?? null,
    href: parseHref(rawResource.href),
    fileFormat: rawResource.fileFormat ?? null,
    fileSize: rawResource.fileSize ?? null,
    isInline: rawResource.rend === "inline",
    isPrimary: rawResource.isPrimary ?? false,
    height: rawResource.height ?? null,
    width: rawResource.width ?? null,
    image: parseImage(rawResource.image, options),
    coordinates: parseCoordinates(rawResource.coordinates, options),
  };
}

function parseTextItemLink<T extends ReadonlyArray<string>>(
  rawText: XMLLinkedText,
  options: ParserOptions<T>,
): ItemLink<"text", T> {
  return {
    ...parseBaseItemLink("text", rawText, options),
    type: rawText.type ?? null,
    text: rawText.text ?? null,
    language: rawText.language ?? null,
    image: parseImage(rawText.image, options),
    coordinates: parseCoordinates(rawText.coordinates, options),
  };
}

function parseScriptUnitItemLink<T extends ReadonlyArray<string>>(
  rawScriptUnit: XMLLinkedScriptUnit,
  options: ParserOptions<T>,
): ItemLink<"scriptUnit", T> {
  const rawReading = rawScriptUnit.reading?.[0];
  const readingUuid = parseStringLike(rawReading?.uuid);
  const readingText = rawReading?.payload?.trim() ?? "";

  return {
    ...parseBaseItemLink("scriptUnit", rawScriptUnit, options),
    reading:
      rawReading == null || (readingUuid == null && readingText === "")
        ? null
        : {
            uuid: readingUuid,
            type: parseStringLike(rawReading.type),
            text: readingText,
          },
  };
}

export function parseLinks<T extends ReadonlyArray<string>>(
  rawLinks: XMLLink | XMLDataItem | undefined,
  options: ParserOptions<T>,
): ItemLinks<T> {
  const links: ItemLinks<T> = [];
  if (rawLinks == null) {
    return links;
  }

  const hierarchy = rawLinks as XMLItemLinkHierarchy;

  for (const entry of collectHierarchyEntries(hierarchy)) {
    const parse = ITEM_CATEGORIES[entry.category].parseLink;

    if (parse != null) {
      links.push(parse(entry.item, options));
    }
  }

  return links;
}

function parseReverseLinks<T extends ReadonlyArray<string>>(
  rawLinks: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem> | undefined,
  options: ParserOptions<T>,
): ItemLinks<T> {
  const links: ItemLinks<T> = [];
  const rawLinksToParse =
    rawLinks == null ? [] : Array.isArray(rawLinks) ? rawLinks : [rawLinks];
  for (const rawLink of rawLinksToParse) {
    links.push(...parseLinks(rawLink, options));
  }

  return links;
}

function parsePeriodList<T extends ReadonlyArray<string>>(
  rawPeriods: { period: Array<XMLPeriod> } | undefined,
  options: ParserOptions<T>,
): Array<Period<T, "embedded">> {
  const periods: Array<Period<T, "embedded">> = Array.from(
    rawPeriods?.period ?? [],
    (period) => parsePeriod(period, options),
  );

  return periods;
}

export function parseBibliographyList<T extends ReadonlyArray<string>>(
  rawBibliographies: { bibliography: Array<XMLBibliography> } | undefined,
  options: ParserOptions<T>,
): Array<Bibliography<T, "embedded">> {
  const bibliographies: Array<Bibliography<T, "embedded">> = Array.from(
    rawBibliographies?.bibliography ?? [],
    (bibliography) => parseBibliography(bibliography, options),
  );

  return bibliographies;
}

export function parsePersonList<T extends ReadonlyArray<string>>(
  rawPersons: Array<XMLPerson> | undefined,
  options: ParserOptions<T>,
): Array<Person<T, "embedded">> {
  const persons: Array<Person<T, "embedded">> = Array.from(
    rawPersons ?? [],
    (person) => parsePerson(person, options),
  );

  return persons;
}

function parseInterpretation<T extends ReadonlyArray<string>>(
  rawInterpretation: XMLInterpretation,
  options: ParserOptions<T>,
): Interpretation<T> {
  return {
    number: rawInterpretation.interpretationNo,
    date: rawInterpretation.date ?? null,
    interpreters: parsePersonList(
      rawInterpretation.interpreters?.interpreter,
      options,
    ),
    periods: parsePeriodList(rawInterpretation.periods, options),
    links: parseLinks(rawInterpretation.links, options),
    reverseLinks: parseReverseLinks(rawInterpretation.reverseLinks, options),
    notes: parseNotes(rawInterpretation.notes, options),
    properties: parseProperties(rawInterpretation.properties, options),
    bibliographies: parseBibliographyList(
      rawInterpretation.bibliographies,
      options,
    ),
  };
}

function parseObservation<T extends ReadonlyArray<string>>(
  rawObservation: XMLObservation,
  options: ParserOptions<T>,
): Observation<T> {
  return {
    number: rawObservation.observationNo,
    date: rawObservation.date ?? null,
    observers: parsePersonList(rawObservation.observers?.observer, options),
    periods: parsePeriodList(rawObservation.periods, options),
    links: parseLinks(rawObservation.links, options),
    reverseLinks: parseReverseLinks(rawObservation.reverseLinks, options),
    downloadOptions: parseDownloadOptions(rawObservation.downloadOptions),
    notes: parseNotes(rawObservation.notes, options),
    properties: parseProperties(rawObservation.properties, options),
    bibliographies: parseBibliographyList(
      rawObservation.bibliographies,
      options,
    ),
  };
}

function parseSection<T extends ReadonlyArray<string>>(
  rawSection: XMLSection,
  options: ParserOptions<T>,
): Section<T> {
  return {
    uuid: rawSection.uuid,
    publicationDateTime: rawSection.publicationDateTime ?? null,
    identification: parseIdentification(rawSection.identification, options),
    project:
      rawSection.project == null
        ? null
        : {
            identification: parseIdentification(
              rawSection.project.identification,
              options,
            ),
          },
  };
}

function parseSections<T extends ReadonlyArray<string>>(
  rawSections: XMLText["sections"] | undefined,
  options: ParserOptions<T>,
): Array<Section<T>> {
  const sections: Array<Section<T>> = [];
  if (
    rawSections == null ||
    (!("translation" in rawSections) && !("phonemic" in rawSections))
  ) {
    return sections;
  }

  const translations = rawSections.translation ?? [];
  for (const translation of translations) {
    for (const section of translation.section) {
      sections.push(parseSection(section, options));
    }
  }

  const phonemics = rawSections.phonemic ?? [];
  for (const phonemic of phonemics) {
    for (const section of phonemic.section) {
      sections.push(parseSection(section, options));
    }
  }

  return sections;
}

function parseHeading<
  U extends HeadingItemCategory,
  T extends ReadonlyArray<string>,
>(
  rawHeading: XMLHeading,
  containedItemCategory: U,
  options: ParserOptions<T>,
): Heading<U, T> {
  const headings: Array<Heading<U, T>> = Array.from(
    rawHeading.heading ?? [],
    (heading) => parseHeading(heading, containedItemCategory, options),
  );

  return {
    name: rawHeading.name,
    headings,
    items: parseItemHierarchy(rawHeading as XMLItemHierarchy, options, [
      containedItemCategory,
    ]) as Array<Item<U, never, T, "embedded">>,
  };
}

function parseTree<
  U extends TreeItemCategory = TreeItemCategory,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(
  rawTree: XMLTree,
  options: ParserOptions<T> & { containedItemCategory?: U },
): Tree<U, T, "embedded"> {
  const childOptions = getParserOptions(options);
  const containedItemCategory = resolveTreeItemCategory(
    rawTree,
    normalizeTreeItemCategory(options.containedItemCategory),
  );

  const items: Array<
    Heading<U & HeadingItemCategory, T> | Item<U, never, T, "embedded">
  > = [];
  if (containedItemCategory != null) {
    const itemCategories: Array<HierarchyEntryCategory> = [
      containedItemCategory,
    ];
    if (isHeadingItemCategory(containedItemCategory)) {
      itemCategories.push("heading");
    }

    for (const entry of collectHierarchyEntries(
      rawTree.items,
      itemCategories,
    )) {
      if (entry.category === "heading") {
        if (!isHeadingItemCategory(containedItemCategory)) {
          continue;
        }

        items.push(
          parseHeading(
            entry.item as XMLHeading,
            containedItemCategory,
            childOptions,
          ),
        );
        continue;
      }

      const item = parseEmbeddedItemEntry(entry, childOptions);
      if (item != null) {
        items.push(item as Item<U, never, T, "embedded">);
      }
    }
  }

  return {
    ...parseBaseItem("tree", rawTree, childOptions),
    type: rawTree.type ?? null,
    containedItemCategory: containedItemCategory as U | null,
    links: parseLinks(rawTree.links, childOptions),
    reverseLinks: parseReverseLinks(rawTree.reverseLinks, childOptions),
    notes: parseNotes(rawTree.notes, childOptions),
    properties: parseProperties(rawTree.properties, childOptions),
    bibliographies: parseBibliographyList(rawTree.bibliographies, childOptions),
    items: items as Tree<U, T, "embedded">["items"],
  };
}

function parseSetStyleProperty<T extends ReadonlyArray<string>>(
  rawProperty: XMLProperty,
  options: ParserOptions<T>,
): SetStyleProperty<T> {
  const declarations = rawProperty.styleProperties?.payload.split(";") ?? [];
  const styles: Array<Style> = [];
  for (const declaration of declarations) {
    const separatorIndex = declaration.indexOf("=");
    const label = (
      separatorIndex === -1 ? declaration : declaration.slice(0, separatorIndex)
    ).trim();
    if (label === "") {
      continue;
    }

    styles.push({
      label,
      value:
        separatorIndex === -1
          ? ""
          : declaration.slice(separatorIndex + 1).trim(),
    });
  }

  return {
    ...parseProperty(rawProperty, options),
    properties: Array.from(rawProperty.property ?? [], (property) =>
      parseSetStyleProperty(property, options),
    ),
    styles,
  };
}

function parseSetStyle<T extends ReadonlyArray<string>>(
  rawStyle: XMLSetStyle,
  options: ParserOptions<T>,
): SetStyle<T> {
  return {
    date: rawStyle.date ?? null,
    title: parseNoteTitle(rawStyle, options),
    content:
      rawStyle.content == null
        ? null
        : parseRequiredContentLike(rawStyle as XMLContent, options),
    authors: Array.from(rawStyle.authors?.author ?? [], (author) =>
      parsePerson(author, options),
    ),
    properties: Array.from(rawStyle.properties?.property ?? [], (property) =>
      parseSetStyleProperty(property, options),
    ),
  };
}

function parseSet<
  U extends SetItemCategory = SetItemCategory,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(
  rawSet: XMLSet,
  options: ParserOptions<T> & { containedItemCategory?: U | ReadonlyArray<U> },
): Set<U, T, "embedded"> {
  const childOptions = getParserOptions(options);
  const optionCategories = normalizeSetItemCategories(
    options.containedItemCategory,
  );
  const containedItemCategories =
    optionCategories ?? inferItemCategories(rawSet.items);

  return {
    ...parseBaseItem("set", rawSet, childOptions),
    containedItemCategories: containedItemCategories as Array<U>,
    isTabularStructure: rawSet.tabularStructure ?? false,
    isSuppressingBlanks: rawSet.suppressBlanks ?? false,
    links: parseLinks(rawSet.links, childOptions),
    reverseLinks: parseReverseLinks(rawSet.reverseLinks, childOptions),
    notes: parseNotes(rawSet.notes, childOptions),
    properties: parseProperties(rawSet.properties, childOptions),
    styles: Array.from(rawSet.styles?.style ?? [], (style) =>
      parseSetStyle(style, childOptions),
    ),
    items: parseSetItemHierarchy(
      rawSet.items,
      childOptions,
      containedItemCategories,
    ) as Array<SetItem<U, T>>,
  };
}

function parseSetBibliography<T extends ReadonlyArray<string>>(
  rawBibliography: XMLBibliography,
  options: ParserOptions<T>,
): SetBibliography<T> {
  return withoutItems(
    withSetItemProperties(
      parseBibliography(rawBibliography, options),
      rawBibliography.properties,
      options,
    ),
  );
}

function parseSetConcept<T extends ReadonlyArray<string>>(
  rawConcept: XMLConcept,
  options: ParserOptions<T>,
): SetConcept<T> {
  return {
    ...parseBaseItem("concept", rawConcept, options),
    image: parseImage(rawConcept.image, options),
    interpretations: Array.from(
      rawConcept.interpretations?.interpretation ??
        rawConcept.interpretation ??
        [],
      (interpretation) => parseInterpretation(interpretation, options),
    ),
    coordinates: parseCoordinates(rawConcept.coordinates, options),
    properties: parseSetItemProperties(rawConcept.properties, options),
  };
}

export function parseSpatialUnitMapData(
  mapData: XMLSpatialUnit["mapData"],
): SpatialUnit<ReadonlyArray<string>, "embedded">["mapData"] {
  if (mapData == null) {
    return null;
  }

  return {
    geoJSON: {
      multiPolygon: mapData.geoJSON.multiPolygon.payload,
      EPSG: mapData.geoJSON.EPSG,
    },
  };
}

function parseSetSpatialUnit<T extends ReadonlyArray<string>>(
  rawSpatialUnit: XMLSpatialUnit,
  options: ParserOptions<T>,
): SetSpatialUnit<T> {
  return {
    ...parseBaseItem("spatialUnit", rawSpatialUnit, options),
    image: parseImage(rawSpatialUnit.image, options),
    coordinates: parseCoordinates(rawSpatialUnit.coordinates, options),
    mapData: parseSpatialUnitMapData(rawSpatialUnit.mapData),
    observations: Array.from(
      rawSpatialUnit.observations?.observation ??
        rawSpatialUnit.observation ??
        [],
      (observation) => parseObservation(observation, options),
    ),
    properties: parseSetItemProperties(rawSpatialUnit.properties, options),
    bibliographies: parseBibliographyList(
      rawSpatialUnit.bibliographies,
      options,
    ),
  };
}

function parseSetPeriod<T extends ReadonlyArray<string>>(
  rawPeriod: XMLPeriod,
  options: ParserOptions<T>,
): SetPeriod<T> {
  return withoutItems(
    withSetItemProperties(
      parsePeriod(rawPeriod, options),
      rawPeriod.properties,
      options,
    ),
  );
}

function parseSetResource<T extends ReadonlyArray<string>>(
  rawResource: XMLResource,
  options: ParserOptions<T>,
): SetResource<T> {
  return withoutItems(
    withSetItemProperties(
      parseResource(rawResource, options),
      rawResource.properties,
      options,
    ),
  );
}

function parseSetTree<T extends ReadonlyArray<string>>(
  rawTree: XMLTree,
  options: ParserOptions<T>,
): SetTree<T> {
  return withoutItems(
    withSetItemProperties(
      parseTree(rawTree, options),
      rawTree.properties,
      options,
    ),
  );
}

function parseSetSet<T extends ReadonlyArray<string>>(
  rawSet: XMLSet,
  options: ParserOptions<T>,
): SetItem<"set", T> {
  return withoutItems(
    withSetItemProperties(
      parseSet(rawSet, options),
      rawSet.properties,
      options,
    ),
  );
}

function parseBibliography<T extends ReadonlyArray<string>>(
  rawBibliography: XMLBibliography,
  options: ParserOptions<T>,
): Bibliography<T, "embedded"> {
  const sourceItems =
    rawBibliography.source == null
      ? []
      : parseLinks(rawBibliography.source, options);
  const bibliographies = parseBibliographyList(
    rawBibliography.bibliographies,
    options,
  );
  const items: Array<Bibliography<T, "embedded">> = Array.from(
    rawBibliography.bibliography ?? [],
    (bibliography) => parseBibliography(bibliography, options),
  );

  const baseBibliography = {
    ...parseBaseItem("bibliography", rawBibliography, options),
    citationDetails: rawBibliography.citationDetails ?? null,
    citationFormat: parseContentLike(rawBibliography.citationFormat, options),
    citationFormatSpan: parseStringLike(rawBibliography.citationFormatSpan),
    referenceFormatDiv: parseStringLike(rawBibliography.referenceFormatDiv),
    image: parseImage(rawBibliography.image, options),
    downloadOptions: parseDownloadOptions(rawBibliography.downloadOptions),
    sourceDocument: parseBibliographySourceDocument(
      rawBibliography.sourceDocument,
    ),
    publicationInfo:
      rawBibliography.publicationInfo == null
        ? null
        : {
            publishers: parsePersonList(
              rawBibliography.publicationInfo.publishers == null
                ? undefined
                : "publisher" in rawBibliography.publicationInfo.publishers
                  ? rawBibliography.publicationInfo.publishers.publisher
                  : rawBibliography.publicationInfo.publishers.publishers
                      .person,
              options,
            ),
            startDate: parseBibliographyStartDate(
              rawBibliography.publicationInfo.startDate,
            ),
          },
    entryInfo: parseBibliographyEntryInfo(rawBibliography.entryInfo),
    source: (sourceItems[0] ?? null) as ItemLink<TreeItemCategory, T> | null,
    authors: parsePersonList(rawBibliography.authors?.person, options),
    periods: parsePeriodList(rawBibliography.periods, options),
    links: parseLinks(rawBibliography.links, options),
    reverseLinks: parseReverseLinks(rawBibliography.reverseLinks, options),
    notes: parseNotes(rawBibliography.notes, options),
    properties: parseProperties(rawBibliography.properties, options),
    bibliographies,
    items,
  };

  if (rawBibliography.type === "zotero" && rawBibliography.zoteroId != null) {
    return {
      ...baseBibliography,
      type: "zotero",
      zoteroId: rawBibliography.zoteroId,
    };
  }

  return { ...baseBibliography, type: rawBibliography.type ?? null };
}

function parseConcept<T extends ReadonlyArray<string>>(
  rawConcept: XMLConcept,
  options: ParserOptions<T>,
): Concept<T, "embedded"> {
  const interpretations: Array<Interpretation<T>> = Array.from(
    rawConcept.interpretations?.interpretation ??
      rawConcept.interpretation ??
      [],
    (interpretation) => parseInterpretation(interpretation, options),
  );

  const items: Array<Concept<T, "embedded">> = Array.from(
    rawConcept.concept ?? [],
    (concept) => parseConcept(concept, options),
  );

  return {
    ...parseBaseItem("concept", rawConcept, options),
    image: parseImage(rawConcept.image, options),
    interpretations,
    coordinates: parseCoordinates(rawConcept.coordinates, options),
    items,
  };
}

function parseSpatialUnit<T extends ReadonlyArray<string>>(
  rawSpatialUnit: XMLSpatialUnit,
  options: ParserOptions<T>,
): SpatialUnit<T, "embedded"> {
  const observations: Array<Observation<T>> = Array.from(
    rawSpatialUnit.observations?.observation ??
      rawSpatialUnit.observation ??
      [],
    (observation) => parseObservation(observation, options),
  );

  const items: Array<SpatialUnit<T, "embedded">> = Array.from(
    rawSpatialUnit.spatialUnit ?? [],
    (spatialUnit) => parseSpatialUnit(spatialUnit, options),
  );

  return {
    ...parseBaseItem("spatialUnit", rawSpatialUnit, options),
    image: parseImage(rawSpatialUnit.image, options),
    coordinates: parseCoordinates(rawSpatialUnit.coordinates, options),
    mapData: parseSpatialUnitMapData(rawSpatialUnit.mapData),
    observations,
    bibliographies: parseBibliographyList(
      rawSpatialUnit.bibliographies,
      options,
    ),
    items,
  };
}

function parsePeriod<T extends ReadonlyArray<string>>(
  rawPeriod: XMLPeriod,
  options: ParserOptions<T>,
): Period<T, "embedded"> {
  const items: Array<Period<T, "embedded">> = Array.from(
    rawPeriod.period ?? [],
    (period) => parsePeriod(period, options),
  );

  return {
    ...parseBaseItem("period", rawPeriod, options),
    type: rawPeriod.type ?? null,
    coordinates: parseCoordinates(rawPeriod.coordinates, options),
    links: parseLinks(rawPeriod.links, options),
    reverseLinks: parseReverseLinks(rawPeriod.reverseLinks, options),
    notes: parseNotes(rawPeriod.notes, options),
    properties: parseProperties(rawPeriod.properties, options),
    bibliographies: parseBibliographyList(rawPeriod.bibliographies, options),
    items,
  };
}

function parsePerson<T extends ReadonlyArray<string>>(
  rawPerson: XMLPerson,
  options: ParserOptions<T>,
): Person<T, "embedded"> {
  return {
    ...parseBaseItem("person", rawPerson, options),
    type: rawPerson.type ?? "",
    image: parseImage(rawPerson.image, options),
    address:
      rawPerson.address == null
        ? null
        : {
            country: parseStringLike(rawPerson.address.country),
            city: parseStringLike(rawPerson.address.city),
            state: parseStringLike(rawPerson.address.state),
            postalCode: parseStringLike(rawPerson.address.postalCode),
          },
    coordinates: parseCoordinates(rawPerson.coordinates, options),
    content:
      rawPerson.content == null
        ? null
        : parseRequiredContentLike(rawPerson as XMLContent, options),
    periods: parsePeriodList(rawPerson.periods, options),
    links: parseLinks(rawPerson.links, options),
    reverseLinks: parseReverseLinks(rawPerson.reverseLinks, options),
    notes: parseNotes(rawPerson.notes, options),
    properties: parseProperties(rawPerson.properties, options),
    bibliographies: parseBibliographyList(rawPerson.bibliographies, options),
  };
}

function parsePropertyVariable<T extends ReadonlyArray<string>>(
  rawPropertyVariable: XMLPropertyVariable,
  options: ParserOptions<T>,
): PropertyVariable<T, "embedded"> {
  return {
    ...parseBaseItem("propertyVariable", rawPropertyVariable, options),
    type: rawPropertyVariable.type ?? null,
    derivation: rawPropertyVariable.derivation ?? null,
    coordinates: parseCoordinates(rawPropertyVariable.coordinates, options),
    links: parseLinks(rawPropertyVariable.links, options),
    reverseLinks: parseReverseLinks(rawPropertyVariable.reverseLinks, options),
    notes: parseNotes(rawPropertyVariable.notes, options),
    bibliographies: parseBibliographyList(
      rawPropertyVariable.bibliographies,
      options,
    ),
    values: Array.from(rawPropertyVariable.propertyValue ?? [], (value) =>
      parsePropertyValue(value, options),
    ),
  };
}

function parsePropertyValue<T extends ReadonlyArray<string>>(
  rawPropertyValue: XMLPropertyValueItem,
  options: ParserOptions<T>,
): PropertyValue<T, "embedded"> {
  return {
    ...parseBaseItem("propertyValue", rawPropertyValue, options),
    coordinates: parseCoordinates(rawPropertyValue.coordinates, options),
    links: parseLinks(rawPropertyValue.links, options),
    reverseLinks: parseReverseLinks(rawPropertyValue.reverseLinks, options),
    notes: parseNotes(rawPropertyValue.notes, options),
    properties: parseProperties(rawPropertyValue.properties, options),
    bibliographies: parseBibliographyList(
      rawPropertyValue.bibliographies,
      options,
    ),
    variables: Array.from(rawPropertyValue.propertyVariable ?? [], (variable) =>
      parsePropertyVariable(variable, options),
    ),
  };
}

function parseResource<T extends ReadonlyArray<string>>(
  rawResource: XMLResource,
  options: ParserOptions<T>,
): Resource<T, "embedded"> {
  const items: Array<Resource<T, "embedded">> = Array.from(
    rawResource.resource ?? [],
    (resource) => parseResource(resource, options),
  );

  return {
    ...parseBaseItem("resource", rawResource, options),
    language: rawResource.lang ?? null,
    type: rawResource.type ?? "",
    href: parseHref(rawResource.href),
    fileFormat: rawResource.fileFormat ?? null,
    fileSize: rawResource.fileSize ?? null,
    isInline: rawResource.rend === "inline",
    height: rawResource.height ?? null,
    width: rawResource.width ?? null,
    image: parseImage(rawResource.image, options),
    document: parseContentLike(rawResource.document, options),
    imageMap: parseImageMap(rawResource.imagemap),
    downloadOptions: parseDownloadOptions(rawResource.downloadOptions),
    coordinates: parseCoordinates(rawResource.coordinates, options),
    periods: parsePeriodList(rawResource.periods, options),
    links: parseLinks(rawResource.links, options),
    reverseLinks: parseReverseLinks(rawResource.reverseLinks, options),
    notes: parseNotes(rawResource.notes, options),
    properties: parseProperties(rawResource.properties, options),
    bibliographies: parseBibliographyList(rawResource.bibliographies, options),
    items,
  };
}

function parseText<T extends ReadonlyArray<string>>(
  rawText: XMLText,
  options: ParserOptions<T>,
): Text<T, "embedded"> {
  const editions: Array<Person<T, "embedded">> = Array.from(
    rawText.editions?.edition ?? [],
    (edition) => parsePerson(edition, options),
  );
  const editors = rawText.editions?.editor ?? [];
  for (const editor of editors) {
    editions.push(parsePerson(editor, options));
  }
  const publishers = rawText.editions?.publisher ?? [];
  for (const publisher of publishers) {
    editions.push(parsePerson(publisher, options));
  }

  return {
    ...parseBaseItem("text", rawText, options),
    type: rawText.type ?? "",
    text: rawText.text ?? null,
    language: rawText.language ?? null,
    image: parseImage(rawText.image, options),
    coordinates: parseCoordinates(rawText.coordinates, options),
    links: parseLinks(rawText.links, options),
    reverseLinks: parseReverseLinks(rawText.reverseLinks, options),
    notes: parseNotes(rawText.notes, options),
    sections: parseSections(rawText.sections, options),
    periods: parsePeriodList(rawText.periods, options),
    creators: parsePersonList(rawText.creators?.creator, options),
    editions,
  };
}

function parseUnitItemFields<T extends ReadonlyArray<string>>(
  rawUnit: XMLUnitItem,
  options: ParserOptions<T>,
): Omit<
  DictionaryUnit<T, "embedded">,
  keyof BaseItem<"dictionaryUnit", T, "embedded">
> {
  return {
    image: parseImage(rawUnit.image, options),
    coordinates: parseCoordinates(rawUnit.coordinates, options),
    periods: parsePeriodList(rawUnit.periods, options),
    links: parseLinks(rawUnit.links, options),
    reverseLinks: parseReverseLinks(rawUnit.reverseLinks, options),
    notes: parseNotes(rawUnit.notes, options),
    properties: parseProperties(rawUnit.properties, options),
    bibliographies: parseBibliographyList(rawUnit.bibliographies, options),
  };
}

function parseDictionaryUnit<T extends ReadonlyArray<string>>(
  rawDictionaryUnit: XMLDictionaryUnit,
  options: ParserOptions<T>,
): DictionaryUnit<T, "embedded"> {
  return {
    ...parseBaseItem("dictionaryUnit", rawDictionaryUnit, options),
    ...parseUnitItemFields(rawDictionaryUnit, options),
  };
}

function parseDiscourseUnit<T extends ReadonlyArray<string>>(
  rawDiscourseUnit: XMLDiscourseUnit,
  options: ParserOptions<T>,
): DiscourseUnit<T, "embedded"> {
  return {
    ...parseBaseItem("discourseUnit", rawDiscourseUnit, options),
    ...parseUnitItemFields(rawDiscourseUnit, options),
  };
}

function parseEpigraphicUnit<T extends ReadonlyArray<string>>(
  rawEpigraphicUnit: XMLEpigraphicUnit,
  options: ParserOptions<T>,
): EpigraphicUnit<T, "embedded"> {
  return {
    ...parseBaseItem("epigraphicUnit", rawEpigraphicUnit, options),
    ...parseUnitItemFields(rawEpigraphicUnit, options),
  };
}

function parseFiniteNumber(value: string | undefined): number | null {
  if (value == null || value.trim() === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseAllographStroke(rawStroke: XMLAllographStroke): AllographStroke {
  const points: AllographStroke["points"] = [];
  const rawPoints = rawStroke.points?.trim().split(/\s+/) ?? [];
  for (const point of rawPoints) {
    const [x, y] = point.split(",", 2);
    const parsedX = parseFiniteNumber(x);
    const parsedY = parseFiniteNumber(y);
    if (parsedX != null && parsedY != null) {
      points.push({ x: parsedX, y: parsedY });
    }
  }

  return {
    points,
    color: parseStringLike(rawStroke.stroke),
    width: parseFiniteNumber(rawStroke["stroke-width"]),
  };
}

function parseAllograph<T extends ReadonlyArray<string>>(
  rawAllograph: XMLAllograph,
  options: ParserOptions<T>,
): Allograph<T> {
  const identification = rawAllograph.identification;
  const fontName = parseStringLike(identification?.fontURI);

  const strokes: Array<AllographStroke> = [];
  const rawStrokes = rawAllograph.svg?.polyline ?? [];
  for (const rawStroke of rawStrokes) {
    const stroke = parseAllographStroke(rawStroke);
    if (stroke.points.length > 0) {
      strokes.push(stroke);
    }
  }

  return {
    label: parseContentLike(identification?.label, options),
    font:
      fontName == null
        ? null
        : {
            name: fontName,
            characterIndex: parseFiniteNumber(
              identification?.fontIndex_decimal,
            ),
          },
    strokes,
    notes: parseNotes(rawAllograph.notes, options),
  };
}

function parseScriptUnit<T extends ReadonlyArray<string>>(
  rawScriptUnit: XMLScriptUnit,
  options: ParserOptions<T>,
): ScriptUnit<T, "embedded"> {
  return {
    ...parseBaseItem("scriptUnit", rawScriptUnit, options),
    ...parseUnitItemFields(rawScriptUnit, options),
    allographs: Array.from(
      rawScriptUnit.allographs?.allograph ?? [],
      (allograph) => parseAllograph(allograph, options),
    ),
  };
}

function parseMetadataPublisher(
  rawPublisher: RawOchre["metadata"]["publisher"],
): string {
  const publisher = Array.isArray(rawPublisher)
    ? rawPublisher[0]
    : rawPublisher;
  return parseStringLike(publisher) ?? "";
}

export function parseMetadata<T extends ReadonlyArray<string>>(
  rawOchre: { uuidBelongsTo: string; metadata: XMLMetadata },
  options: ParserOptions<T>,
  defaultLanguage: T[number],
): Metadata<T> {
  const metadataOptions = options;
  const rawMetadata = rawOchre.metadata;

  return {
    dataset: parseStringLike(rawMetadata.dataset) ?? "",
    description: parseStringLike(rawMetadata.description) ?? "",
    publisher: parseMetadataPublisher(rawMetadata.publisher),
    identifier: transformPermanentIdentificationUrl(
      parseStringLike(rawMetadata.identifier) ?? "",
    ),
    project:
      rawMetadata.project == null
        ? null
        : {
            uuid: rawMetadata.project.uuid ?? rawOchre.uuidBelongsTo,
            identification: parseIdentification(
              rawMetadata.project.identification,
              metadataOptions,
            ),
            website: parseStringLike(
              rawMetadata.project.identification.website,
            ),
            dateFormat: rawMetadata.project.dateFormat ?? null,
            page: rawMetadata.project.page ?? null,
          },
    collection:
      rawMetadata.collection == null
        ? null
        : {
            uuid: rawMetadata.collection.uuid,
            identification: parseIdentification(
              rawMetadata.collection.identification,
              metadataOptions,
            ),
            page: rawMetadata.collection.page,
          },
    publication:
      rawMetadata.publication == null
        ? null
        : {
            uuid: rawMetadata.publication.uuid,
            identification: parseIdentification(
              rawMetadata.publication.identification,
              metadataOptions,
            ),
            page: rawMetadata.publication.page,
          },
    item:
      rawMetadata.item == null
        ? null
        : {
            identification: parseIdentification(
              rawMetadata.item.identification,
              metadataOptions,
            ),
            category:
              normalizeItemCategory(rawMetadata.item.category) ??
              rawMetadata.item.category,
            type: rawMetadata.item.type,
            maxLength: rawMetadata.item.maxLength ?? null,
          },
    defaultLanguage,
    languages: options.languages,
  };
}

function inferTopLevelCategory(rawOchre: RawOchre): ItemCategory {
  for (const category of SET_ITEM_CATEGORIES) {
    if (Object.hasOwn(rawOchre, category)) {
      return category;
    }
  }

  if ("variable" in rawOchre) {
    return "propertyVariable";
  }

  if ("value" in rawOchre) {
    return "propertyValue";
  }

  throw new Error("Could not infer OCHRE item category", { cause: rawOchre });
}

function getSingleTopLevelRawItem<T>(
  items: ReadonlyArray<T> | null | undefined,
  category: string,
): T {
  if (items == null || items.length === 0) {
    throw new Error(`${category} not found`, { cause: items });
  }

  if (items.length > 1) {
    throw new Error(`Expected one ${category}, received ${items.length}`, {
      cause: items,
    });
  }

  return items[0]!;
}

function parseTopLevelItem<
  U extends ItemCategory,
  V extends ContainedItemCategory<U>,
  T extends ReadonlyArray<string>,
>(
  rawOchre: RawOchre,
  category: U,
  options: ParserOptions<T> & { containedItemCategory?: V | ReadonlyArray<V> },
): Item<U, V, T, "embedded"> {
  const entry = ITEM_CATEGORIES[category];
  const facts = ITEM_CATEGORY_FACTS[category];

  let rawCategoryItems: ReadonlyArray<unknown> | undefined;
  for (const alias of facts.aliases) {
    const aliasItems = readProperty(rawOchre, alias);
    if (Array.isArray(aliasItems)) {
      rawCategoryItems = aliasItems;
      break;
    }
  }

  const parsedItem = entry.parseEmbedded(
    getSingleTopLevelRawItem(rawCategoryItems, facts.label),
    options,
  );

  return parsedItem as Item<U, V, T, "embedded">;
}

export function parseLinkedItems<
  const TContainedItemCategory extends
    | ContainedItemCategoryOption<ItemCategory>
    | undefined = undefined,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(
  rawItems: XMLItemLinks | undefined,
  options: { containedItemCategory?: TContainedItemCategory; languages: T },
): Array<
  Item<
    ItemCategory,
    ContainedItemCategoryFromOption<ItemCategory, TContainedItemCategory>,
    T,
    "embedded"
  >
> {
  const parserOptions: ParserOptions<T> & {
    containedItemCategory?: ContainedItemCategoryOption<ItemCategory>;
  } = {
    languages: options.languages,
    containedItemCategory: options.containedItemCategory,
  };
  const items: Array<Item<ItemCategory, SetItemCategory, T, "embedded">> = [];

  for (const entry of collectHierarchyEntries(rawItems)) {
    const item = parseEmbeddedItemEntry(entry, parserOptions);
    if (item != null) {
      items.push(item);
    }
  }

  return items as Array<
    Item<
      ItemCategory,
      ContainedItemCategoryFromOption<ItemCategory, TContainedItemCategory>,
      T,
      "embedded"
    >
  >;
}

export function parseSetItems<
  const TContainedItemCategories extends
    | ReadonlyArray<SetItemCategory>
    | undefined = undefined,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(
  rawItems: XMLSetItems | undefined,
  options: { containedItemCategories?: TContainedItemCategories; languages: T },
): Array<SetItem<SetItemCategoryFromCategories<TContainedItemCategories>, T>> {
  const parserOptions: ParserOptions<T> = { languages: options.languages };
  const categories = normalizeSetItemCategories(
    options.containedItemCategories,
  );

  return parseSetItemHierarchy(
    rawItems,
    parserOptions,
    categories ?? undefined,
  ) as Array<
    SetItem<SetItemCategoryFromCategories<TContainedItemCategories>, T>
  >;
}

export function parseGallery<T extends ReadonlyArray<string>>(
  rawData: XMLGalleryData,
  options: ParserOptions<T>,
): Gallery<T> {
  const gallery = rawData.result.ochre.gallery;
  const resources: Array<Resource<T, "embedded">> = Array.from(
    gallery.resource ?? [],
    (resource) => parseResource(resource, options),
  );

  return {
    identification: parseIdentification(gallery.item.identification, options),
    projectIdentification: parseIdentification(
      gallery.project.identification,
      options,
    ),
    resources,
    maxLength: gallery.maxLength,
  };
}

export function parseItem<
  const TContainedItemCategory extends
    | ContainedItemCategoryOption<ItemCategory>
    | undefined = undefined,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(
  rawData: XMLData,
  options: {
    category?: undefined;
    containedItemCategory?: TContainedItemCategory;
    languages: T;
    parseView?: ItemViewParser<T>;
  },
): Item<
  ItemCategory,
  ContainedItemCategoryFromOption<ItemCategory, TContainedItemCategory>,
  T
>;
export function parseItem<
  const TCategory extends ItemCategoryOption,
  const TContainedItemCategory extends
    | ContainedItemCategoryOption<
        Extract<ItemCategoryFromOption<TCategory>, ItemContainerCategory>
      >
    | undefined = undefined,
  T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(
  rawData: XMLData,
  options: {
    category: TCategory;
    containedItemCategory?: TContainedItemCategory;
    languages: T;
    parseView?: ItemViewParser<T>;
  },
): Item<
  ItemCategoryFromOption<TCategory>,
  ContainedItemCategoryFromOption<
    ItemCategoryFromOption<TCategory>,
    TContainedItemCategory
  >,
  T
>;
export function parseItem(
  rawData: XMLData,
  options: {
    category?: ItemCategoryOption;
    containedItemCategory?: ContainedItemCategoryOption<ItemCategory>;
    languages: ReadonlyArray<string>;
    parseView?: ItemViewParser<ReadonlyArray<string>>;
  },
): Item<ItemCategory, SetItemCategory, ReadonlyArray<string>>;
export function parseItem(
  rawData: XMLData,
  options: {
    category?: ItemCategoryOption;
    containedItemCategory?: ContainedItemCategoryOption<ItemCategory>;
    languages: ReadonlyArray<string>;
    parseView?: ItemViewParser<ReadonlyArray<string>>;
  },
): Item<ItemCategory, SetItemCategory, ReadonlyArray<string>> {
  const rawOchre = rawData.result.ochre;
  const metadataLanguages = parseMetadataLanguages(rawOchre);
  const languagesToUse = resolveLanguages(options.languages, metadataLanguages);
  const defaultLanguage = resolveDefaultLanguage(rawOchre, languagesToUse);
  const parserOptions: ParserOptions<ReadonlyArray<string>> & {
    containedItemCategory?: ContainedItemCategoryOption<ItemCategory>;
  } = {
    languages: languagesToUse,
    defaultLanguage,
    containedItemCategory: options.containedItemCategory,
  };
  const inferredCategory =
    normalizeItemCategory(rawOchre.metadata.item?.category) ??
    inferTopLevelCategory(rawOchre);
  let category = inferredCategory;
  if (options.category != null) {
    if (typeof options.category === "string") {
      category = options.category;
    } else if (!options.category.includes(inferredCategory)) {
      throw new Error(
        `OCHRE item category "${inferredCategory}" is not one of the expected categories: ${options.category.join(", ")}`,
        { cause: { category: inferredCategory, categories: options.category } },
      );
    }
  }
  const belongsTo = {
    uuid: rawOchre.uuidBelongsTo,
    abbreviation: rawOchre.belongsTo,
  };
  const metadata = parseMetadata(rawOchre, parserOptions, defaultLanguage);
  const persistentUrl = rawOchre.persistentUrl ?? null;

  const item = parseTopLevelItem(rawOchre, category, parserOptions);

  if (category === "resource" || category === "text") {
    const rawItem =
      category === "resource"
        ? getSingleTopLevelRawItem(
            "resource" in rawOchre ? rawOchre.resource : null,
            "resource",
          )
        : getSingleTopLevelRawItem(
            "text" in rawOchre ? rawOchre.text : null,
            "text",
          );
    const parseView = (
      view: XMLItemView | undefined,
    ): Webpage<ReadonlyArray<string>> | null =>
      options.parseView?.(view, { belongsTo, metadata }) ?? null;

    return {
      ...item,
      belongsTo,
      metadata,
      persistentUrl,
      view: parseView(rawItem.view),
      popupView: parseView(rawItem.popupView),
    } as Item<ItemCategory, SetItemCategory, ReadonlyArray<string>>;
  }

  return { ...item, belongsTo, metadata, persistentUrl } as Item<
    ItemCategory,
    SetItemCategory,
    ReadonlyArray<string>
  >;
}
