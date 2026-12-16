import * as v from "valibot";
import type { ParserOptions } from "#/parsers/helpers.js";
import type { WebsitePresentationReader } from "#/parsers/website/reader.js";
import type { WebsitePageSlugs } from "#/parsers/website/slug.js";
import type {
  Identification,
  ItemLinks,
  ItemsContainer,
  PropertyValueContent,
  SimplifiedProperty,
} from "#/types/index.js";
import type {
  WebElement,
  WebElementComponent,
  WebImage,
  Website,
  WebTitle,
} from "#/types/website.js";
import type { XMLWebsiteResource } from "#/xml/types.js";
import { normalizeItemCategory } from "#/categories.js";
import { getProperty } from "#/getters.js";
import { parseStringContent } from "#/parsers/helpers.js";
import {
  parseBibliographyList,
  parseIdentification,
  parseLinks,
  parseSimplifiedProperties,
} from "#/parsers/index.js";
import { MultilingualString } from "#/parsers/multilingual.js";
import {
  parseXMLContent,
  transformPermanentIdentificationUrlToItemLink,
} from "#/parsers/string.js";
import { parseBounds } from "#/parsers/website/bounds.js";
import {
  findWebsiteLink,
  findWebsiteLinkByCategories,
  getWebsiteLinks,
  parseWebsiteLinkTarget,
  webImageFromLink,
} from "#/parsers/website/links.js";
import {
  formatComponentError,
  formatXMLWebsiteResourceMetadata,
} from "#/parsers/website/messages.js";
import { parseWebsiteOptions } from "#/parsers/website/options.js";
import { websitePresentationReader } from "#/parsers/website/reader.js";
import { parseResponsiveCssStyles } from "#/parsers/website/styles.js";
import { normalizeWebsiteResources } from "#/parsers/website/walk.js";
import {
  collectionVariantSchema,
  componentSchema,
  indexVariantSchema,
} from "#/schemas.js";

type CollectionComponent<T extends ReadonlyArray<string>> = Extract<
  WebElementComponent<T>,
  { component: "collection" }
>;

/**
Default values for a collection's display properties, shared between the
"collection" component and the "query" component's collection overrides.
*/
const COLLECTION_PROPERTY_DEFAULTS = {
  variants: ["slide"],
  paginationVariant: "default",
  isTopPaginationDisplayed: true,
  pageSizes: { desktop: [], tablet: [], mobile: [] },
  loadingVariant: "skeleton",
  minimumColumnCount: null,
  maximumColumnCount: null,
  expectedItemCount: null,
  isSortDisplayed: false,
  isUsingQueryParams: false,
  isInteractive: true,
} as const satisfies Partial<
  Extract<WebElementComponent, { component: "collection" }>
>;

/**
Default values for a collection's image display properties, merged separately
from {@link COLLECTION_PROPERTY_DEFAULTS} because overrides of the nested
"image" object are themselves partial.
*/
const COLLECTION_IMAGE_DEFAULTS = {
  layout: "start",
  fit: "fit",
  alignment: null,
  aspectRatio: null,
  isPlaceholderDisplayed: true,
} as const satisfies Extract<
  WebElementComponent,
  { component: "collection" }
>["image"];

type CollectionPropertyKey = keyof typeof COLLECTION_PROPERTY_DEFAULTS;

/**
Reads every "variant" value a collection accepts, in OCHRE order and without
duplicates, skipping values the SDK does not know, so the first entry is the
variant the collection opens with. Returns `null` when none are set.
*/
function parseCollectionVariants<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): CollectionComponent<T>["variants"] | null {
  const variants = [
    ...new Set(
      reader
        .stringValues("variant")
        .filter((value) => v.is(collectionVariantSchema, value)),
    ),
  ];
  const [defaultVariant, ...otherVariants] = variants;

  return defaultVariant == null ? null : [defaultVariant, ...otherVariants];
}

const MAXIMUM_PAGE_SIZE = 200;

function readPageSizes<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): Array<number> {
  return [
    ...new Set(
      reader
        .numberValues("page-size")
        .filter(
          (size) =>
            Number.isSafeInteger(size) && size > 0 && size <= MAXIMUM_PAGE_SIZE,
        ),
    ),
  ];
}

/**
Reads the page sizes a collection offers on each device. Tablet and mobile
take their own overwrite's sizes when set and the base sizes otherwise.
Returns `null` when no device sets any.
*/
function parseCollectionPageSizes<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): CollectionComponent<T>["pageSizes"] | null {
  const desktop = readPageSizes(reader);
  const tablet = readPageSizes(reader.nested("overwrite-tablet"));
  const mobile = readPageSizes(reader.nested("overwrite-mobile"));
  if (desktop.length === 0 && tablet.length === 0 && mobile.length === 0) {
    return null;
  }

  return {
    desktop,
    tablet: tablet.length > 0 ? tablet : desktop,
    mobile: mobile.length > 0 ? mobile : desktop,
  };
}

/**
Reads the collection display properties explicitly set on a reader, omitting
any that are unset. The "collection" component merges these over
{@link COLLECTION_PROPERTY_DEFAULTS} and {@link COLLECTION_IMAGE_DEFAULTS},
while the "query" component uses them as partial overrides for its embedded
collection.
*/
function parseCollectionPropertyOverrides<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): Partial<Pick<CollectionComponent<T>, CollectionPropertyKey>> & {
  image?: Partial<CollectionComponent<T>["image"]>;
} {
  const overrides: Partial<
    Pick<CollectionComponent<T>, CollectionPropertyKey>
  > = {};
  const imageOverrides: Partial<CollectionComponent<T>["image"]> = {};

  function read<K extends CollectionPropertyKey>(key: K, label: string): void {
    const value = reader.value<CollectionComponent<T>[K]>(label);
    if (value != null) {
      overrides[key] = value;
    }
  }

  function readImage<K extends keyof CollectionComponent<T>["image"]>(
    key: K,
    label: string,
  ): void {
    const value = reader.value<CollectionComponent<T>["image"][K]>(label);
    if (value != null) {
      imageOverrides[key] = value;
    }
  }

  const variants = parseCollectionVariants(reader);
  if (variants != null) {
    overrides.variants = variants;
  }
  read("paginationVariant", "pagination-variant");
  read("isTopPaginationDisplayed", "top-pagination-displayed");
  const pageSizes = parseCollectionPageSizes(reader);
  if (pageSizes != null) {
    overrides.pageSizes = pageSizes;
  }
  read("loadingVariant", "loading-variant");
  read("minimumColumnCount", "minimum-column-count");
  read("maximumColumnCount", "maximum-column-count");
  read("expectedItemCount", "item-count");
  read("isSortDisplayed", "sort-displayed");
  read("isUsingQueryParams", "is-using-query-params");
  read("isInteractive", "is-interactive");

  const imageLayout = reader.value<
    NonNullable<CollectionComponent<T>["image"]["layout"]> | "suppress"
  >("image-layout");
  if (imageLayout != null) {
    imageOverrides.layout = imageLayout === "suppress" ? null : imageLayout;
  }
  readImage("fit", "image-fit");
  readImage("alignment", "image-alignment");
  readImage("aspectRatio", "image-aspect-ratio");
  readImage("isPlaceholderDisplayed", "image-placeholder-displayed");

  return Object.keys(imageOverrides).length > 0
    ? { ...overrides, image: imageOverrides }
    : overrides;
}

/**
Parses the "use-property" values naming the property variables a component
works from, returning `null` when none are set.
*/
function parseUsedProperties<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): CollectionComponent<T>["displayedProperties"] {
  const property = reader.property("use-property");
  if (property == null) {
    return null;
  }

  const usedProperties: NonNullable<
    CollectionComponent<T>["displayedProperties"]
  > = [];
  for (const value of property.values) {
    if (value.uuid !== null) {
      usedProperties.push({ uuid: value.uuid, label: value.label });
    }
  }

  return usedProperties;
}

/**
Parses the "customize-special" "relations" properties, each pairing the
property variables it links with "use-property" with a display "variant".
*/
function parseCollectionRelations<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): CollectionComponent<T>["relations"] {
  const relations: CollectionComponent<T>["relations"] = [];
  const relationReaders = reader.nestedAllByValue(
    "customize-special",
    "relations",
  );
  for (const relationReader of relationReaders) {
    const variant =
      relationReader.value<
        CollectionComponent<T>["relations"][number]["variant"]
      >("variant");
    const properties = parseUsedProperties(relationReader) ?? [];
    for (const property of properties) {
      relations.push({ ...property, variant });
    }
  }

  return relations;
}

export type WebComponentDefaults<T extends ReadonlyArray<string>> =
  Website<T>["properties"]["componentDefaults"];

/**
What the element parsers read from the enclosing website

Passed on its own rather than as a wider parse context, which keeps this
module reachable from a test without a whole OCHRE website envelope.
*/
export type WebElementContext<T extends ReadonlyArray<string>> = {
  pageSlugs?: WebsitePageSlugs;
  componentDefaults: WebComponentDefaults<T>;
};

const ELEMENT_TARGET_LABELS = ["link-to", "navigate-to", "bound-element"];

/**
Reads the "customize-special" "element" properties of a website, each
holding "component" properties whose settings every element of that
component starts from

@param websiteReader - Reader over the website's "presentation" properties
@param parent - The defaults of the enclosing website, which these extend
@param websiteUuid - The website's UUID, for error messages
@returns The component defaults in effect for the website's elements
@throws When a default sets one of {@link ELEMENT_TARGET_LABELS}, which
every element has to set itself
*/
export function parseComponentDefaults<T extends ReadonlyArray<string>>(
  websiteReader: WebsitePresentationReader<T>,
  parent: WebComponentDefaults<T>,
  websiteUuid: string,
): WebComponentDefaults<T> {
  const elementReaders = websiteReader.nestedAllByValue(
    "customize-special",
    "element",
  );
  if (elementReaders.length === 0) {
    return parent;
  }

  const defaults: WebComponentDefaults<T> = { ...parent };
  for (const component of componentSchema.options) {
    for (const elementReader of elementReaders) {
      const componentProperties = elementReader.propertyByValue(
        "component",
        component,
      )?.properties;
      const targetLabel = ELEMENT_TARGET_LABELS.find(
        (label) => getProperty(componentProperties ?? [], { label }) != null,
      );
      if (targetLabel != null) {
        throw new Error(
          `Component defaults cannot set \u{201C}${targetLabel}\u{201D}, which each element sets itself (component \u{201C}${component}\u{201D}, website uuid \u{201C}${websiteUuid}\u{201D})`,
          { cause: componentProperties },
        );
      }
      if (componentProperties != null && componentProperties.length > 0) {
        defaults[component] = [
          componentProperties,
          ...(parent[component] ?? []),
        ];
        break;
      }
    }
  }

  return defaults;
}

function componentDefaultsReader<T extends ReadonlyArray<string>>(
  layers: ReadonlyArray<ReadonlyArray<SimplifiedProperty<T>>>,
): WebsitePresentationReader<T> | null {
  let reader: WebsitePresentationReader<T> | null = null;
  for (const layer of layers.toReversed()) {
    reader = websitePresentationReader(layer, reader);
  }

  return reader;
}

/**
What every component parser is handed
*/
export type WebElementComponentParameters<T extends ReadonlyArray<string>> =
  WebElementContext<T> & {
    componentProperty: SimplifiedProperty<T>;
    componentReader: WebsitePresentationReader<T>;
    presentationReader: WebsitePresentationReader<T>;
    elementResource: XMLWebsiteResource;
    websiteLinks: ItemLinks<T>;
    options: ParserOptions<T>;
  };

const THREE_D_VIEWER_COMPONENT_DEFAULTS: Pick<
  Extract<WebElementComponent, { component: "3d-viewer" }>,
  "isInteractive" | "isControlsDisplayed"
> = { isInteractive: true, isControlsDisplayed: true };

function parse3dViewerComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  const resourceLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.fileFormat === "model/obj",
  );
  if (resourceLink == null) {
    throw new Error(
      formatComponentError(
        "Resource link not found",
        "3d-viewer",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const properties = { ...THREE_D_VIEWER_COMPONENT_DEFAULTS };
  componentReader.readAll(properties, {
    isInteractive: "is-interactive",
    isControlsDisplayed: "controls-displayed",
  });
  const { isInteractive, isControlsDisplayed } = properties;

  return {
    component: "3d-viewer",
    linkUuid: resourceLink.uuid,
    fileSize: resourceLink.fileSize,
    isInteractive,
    isControlsDisplayed,
  };
}

const ADVANCED_SEARCH_FILTER_DEFAULTS: Extract<
  WebElementComponent,
  { component: "advanced-search" }
>["filter"] = {
  panelSort: "default",
  isPanelHelpTooltipsDisplayed: true,
  isPanelResultCountsDisplayed: true,
};

function parseAdvancedSearchComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    elementResource,
    options,
    pageSlugs,
  } = parameters;

  const boundElementPropertyUuid = componentReader.uuid("bound-element");
  const href = parseWebsiteLinkTarget(
    componentReader.valueNode("link-to"),
    pageSlugs,
  );

  if (boundElementPropertyUuid == null && href == null) {
    throw new Error(
      formatComponentError(
        "Bound element or href not found",
        "advanced-search",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const prominentPropertyVariable = componentReader.valueNode(
    "prominent-property-variable",
  );
  if (
    prominentPropertyVariable != null &&
    (prominentPropertyVariable.uuid == null ||
      normalizeItemCategory(prominentPropertyVariable.category ?? undefined) !==
        "propertyVariable")
  ) {
    throw new Error(
      formatComponentError(
        "Prominent property variable must link to a property variable",
        "advanced-search",
        elementResource,
      ),
      { cause: prominentPropertyVariable },
    );
  }

  const filter = { ...ADVANCED_SEARCH_FILTER_DEFAULTS };
  componentReader.readAll(filter, {
    panelSort: "filter-panel-sort",
    isPanelHelpTooltipsDisplayed: "filter-panel-help-tooltips-displayed",
    isPanelResultCountsDisplayed: "filter-panel-result-counts-displayed",
  });

  return {
    component: "advanced-search",
    boundElementUuid: boundElementPropertyUuid,
    href,
    prominentPropertyVariableUuid: prominentPropertyVariable?.uuid ?? null,
    filter,
    options: parseWebsiteOptions(elementResource.options, options),
  };
}

function parseAnnotatedDocumentComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, elementResource, websiteLinks } = parameters;

  const documentLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "internalDocument",
  );
  if (documentLink == null) {
    throw new Error(
      formatComponentError(
        "Document link not found",
        "annotated-document",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  return { component: "annotated-document", linkUuid: documentLink.uuid };
}

const ANNOTATED_IMAGE_COMPONENT_DEFAULTS: Pick<
  Extract<WebElementComponent, { component: "annotated-image" }>,
  | "isFilterInputDisplayed"
  | "isOptionsDisplayed"
  | "isAnnotationHighlightsDisplayed"
  | "isAnnotationTooltipsDisplayed"
> = {
  isFilterInputDisplayed: true,
  isOptionsDisplayed: true,
  isAnnotationHighlightsDisplayed: true,
  isAnnotationTooltipsDisplayed: true,
};

function parseAnnotatedImageComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  const imageLinks = getWebsiteLinks(websiteLinks, "resource").filter(
    (link) => link.type === "image" || link.type === "IIIF",
  );

  if (imageLinks.length === 0) {
    throw new Error(
      formatComponentError(
        "Image link not found",
        "annotated-image",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const properties = { ...ANNOTATED_IMAGE_COMPONENT_DEFAULTS };
  componentReader.readAll(properties, {
    isFilterInputDisplayed: "filter-input-displayed",
    isOptionsDisplayed: "options-displayed",
    isAnnotationHighlightsDisplayed: "annotation-highlights-displayed",
    isAnnotationTooltipsDisplayed: "annotation-tooltips-displayed",
  });
  const {
    isFilterInputDisplayed,
    isOptionsDisplayed,
    isAnnotationHighlightsDisplayed,
    isAnnotationTooltipsDisplayed,
  } = properties;

  return {
    component: "annotated-image",
    linkUuid: imageLinks[0]!.uuid,
    isFilterInputDisplayed,
    isOptionsDisplayed,
    isAnnotationHighlightsDisplayed,
    isAnnotationTooltipsDisplayed,
  };
}

const AUDIO_PLAYER_COMPONENT_DEFAULTS: Pick<
  Extract<WebElementComponent, { component: "audio-player" }>,
  | "isSpeedControlsDisplayed"
  | "isVolumeControlsDisplayed"
  | "isSeekBarDisplayed"
> = {
  isSpeedControlsDisplayed: true,
  isVolumeControlsDisplayed: true,
  isSeekBarDisplayed: true,
};

function parseAudioPlayerComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  const audioLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "audio",
  );
  if (audioLink == null) {
    throw new Error(
      formatComponentError(
        "Audio link not found",
        "audio-player",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const properties = { ...AUDIO_PLAYER_COMPONENT_DEFAULTS };
  componentReader.readAll(properties, {
    isSpeedControlsDisplayed: "speed-controls-displayed",
    isVolumeControlsDisplayed: "volume-controls-displayed",
    isSeekBarDisplayed: "seek-bar-displayed",
  });
  const {
    isSpeedControlsDisplayed,
    isVolumeControlsDisplayed,
    isSeekBarDisplayed,
  } = properties;

  return {
    component: "audio-player",
    linkUuid: audioLink.uuid,
    isSpeedControlsDisplayed,
    isVolumeControlsDisplayed,
    isSeekBarDisplayed,
  };
}

function parseBibliographyComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    elementResource,
    websiteLinks,
    options,
  } = parameters;

  type BibliographyComponent = Extract<
    WebElementComponent<T>,
    { component: "bibliography" }
  >;
  const bibliographies = parseBibliographyList(
    elementResource.bibliographies,
    options,
  );
  if (websiteLinks.length === 0 && bibliographies.length === 0) {
    throw new Error(
      formatComponentError("No links found", "bibliography", elementResource),
      { cause: componentProperty },
    );
  }

  const layout = componentReader.valueOr<BibliographyComponent["layout"]>(
    "layout",
    "long",
  );
  const isSourceDocumentDisplayed = componentReader.valueOr<
    BibliographyComponent["isSourceDocumentDisplayed"]
  >("source-document-displayed", true);

  return {
    component: "bibliography",
    linkUuids: websiteLinks.map((link) => link.uuid),
    bibliographies,
    layout,
    isSourceDocumentDisplayed,
  };
}

function parseButtonComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    elementResource,
    websiteLinks,
    options,
    pageSlugs,
    componentDefaults,
  } = parameters;

  type ButtonComponent = Extract<
    WebElementComponent<T>,
    { component: "button" }
  >;
  const variant = componentReader.valueOr<ButtonComponent["variant"]>(
    "variant",
    "default",
  );

  let isExternal = false;
  let isRelative = false;
  let href = parseWebsiteLinkTarget(
    componentReader.valueNode("navigate-to"),
    pageSlugs,
  );

  if (href === null) {
    href = parseWebsiteLinkTarget(
      componentReader.valueNode("link-to"),
      pageSlugs,
    );

    if (href === null) {
      throw new Error(
        formatComponentError(
          "Properties “navigate-to” or “link-to” not found",
          "button",
          elementResource,
        ),
        { cause: componentProperty },
      );
    }
    isExternal = href.startsWith("http");
    isRelative = !href.startsWith("/");
  }

  const startIcon =
    componentReader.value<ButtonComponent["startIcon"]>("start-icon");
  const endIcon = componentReader.value<ButtonComponent["endIcon"]>("end-icon");

  const imageLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "image" || link.type === "IIIF",
  );
  const image = imageLink == null ? null : webImageFromLink(imageLink, "high");

  const childResources = normalizeWebsiteResources(elementResource.resource);
  const elements: Array<WebElement<T>> = [];
  for (const childResource of childResources) {
    const childReader = websitePresentationReader(
      parseSimplifiedProperties(childResource.properties, options),
    );
    if (childReader.value("presentation") !== "element") {
      continue;
    }
    const childComponent = childReader
      .nestedByValue("presentation", "element")
      .value<string>("component");
    if (childComponent === "button") {
      continue;
    }

    elements.push(
      parseWebElement(childResource, options, { pageSlugs, componentDefaults }),
    );
  }

  return {
    component: "button",
    variant,
    href,
    isExternal,
    isRelative,
    label:
      elementResource.document && "content" in elementResource.document
        ? parseXMLContent(elementResource.document, options)
        : null,
    startIcon,
    endIcon,
    image,
    elements,
  };
}

const COLLECTION_FILTER_DEFAULTS: Extract<
  WebElementComponent,
  { component: "collection" }
>["filter"] = {
  isResultsBarDisplayed: false,
  isInputDisplayed: false,
  isMapDisplayed: false,
  isLimitedToInputFilter: false,
  isLimitedToLeafPropertyValues: false,
  isPanelDisplayed: false,
  panelPosition: "sidebar",
  panelSort: "default",
  isPanelHelpTooltipsDisplayed: true,
  isPanelResultCountsDisplayed: true,
};

function parseCollectionComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    elementResource,
    websiteLinks,
    options,
  } = parameters;

  const setLinks = getWebsiteLinks(websiteLinks, "set");
  const treeLinks = getWebsiteLinks(websiteLinks, "tree");
  if (setLinks.length > 0 && treeLinks.length > 0) {
    throw new Error(
      formatComponentError(
        "Set and Tree links cannot be mixed",
        "collection",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const container: ItemsContainer = treeLinks.length > 0 ? "tree" : "set";
  const containerLinks = container === "tree" ? treeLinks : setLinks;
  if (containerLinks.length === 0) {
    throw new Error(
      formatComponentError(
        "Set or Tree links not found",
        "collection",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const filter = { ...COLLECTION_FILTER_DEFAULTS };
  componentReader.readAll(filter, {
    isResultsBarDisplayed: "filter-results-bar-displayed",
    isInputDisplayed: "filter-input-displayed",
    isMapDisplayed: "filter-map-displayed",
    isLimitedToInputFilter: "filter-limit-to-input-filter",
    isLimitedToLeafPropertyValues: "filter-limit-to-leaf-property-values",
    isPanelDisplayed: "filter-panel-displayed",
    panelPosition: "filter-panel-position",
    panelSort: "filter-panel-sort",
    isPanelHelpTooltipsDisplayed: "filter-panel-help-tooltips-displayed",
    isPanelResultCountsDisplayed: "filter-panel-result-counts-displayed",
  });

  const componentOptions = parseWebsiteOptions(
    elementResource.options,
    options,
  );

  const propertyOverrides = parseCollectionPropertyOverrides(componentReader);

  return {
    component: "collection",
    container,
    linkUuids: containerLinks.map((link) => link.uuid),
    displayedProperties: parseUsedProperties(componentReader),
    relations: parseCollectionRelations(componentReader),
    ...COLLECTION_PROPERTY_DEFAULTS,
    ...propertyOverrides,
    image: { ...COLLECTION_IMAGE_DEFAULTS, ...propertyOverrides.image },
    filter,
    options: componentOptions,
  };
}

function parseEmptySpaceComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentReader } = parameters;

  return {
    component: "empty-space",
    height: componentReader.stringValue("height"),
    width: componentReader.stringValue("width"),
  };
}

function parseEntriesComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  type EntriesComponent = Extract<
    WebElementComponent<T>,
    { component: "entries" }
  >;
  const entriesLink = findWebsiteLinkByCategories(websiteLinks, [
    "set",
    "tree",
  ]);
  if (entriesLink == null) {
    throw new Error(
      formatComponentError(
        "Entries link not found",
        "entries",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const variant = componentReader.valueOr<EntriesComponent["variant"]>(
    "variant",
    "entry",
  );
  const isFilterInputDisplayed = componentReader.valueOr<
    EntriesComponent["isFilterInputDisplayed"]
  >("filter-input-displayed", false);

  return {
    component: "entries",
    linkUuid: entriesLink.uuid,
    variant,
    isFilterInputDisplayed,
  };
}

function parseIframeComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  const webpageLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "webpage",
  );
  if (webpageLink?.href == null) {
    throw new Error(
      formatComponentError("URL not found", "iframe", elementResource),
      { cause: componentProperty },
    );
  }

  return {
    component: "iframe",
    href: transformPermanentIdentificationUrlToItemLink(webpageLink.href),
    height: componentReader.stringValue("height"),
    width: componentReader.stringValue("width"),
  };
}

function parseIiifViewerComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  type IIIFViewerComponent = Extract<
    WebElementComponent<T>,
    { component: "iiif-viewer" }
  >;
  const manifestLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "IIIF",
  );
  if (manifestLink == null) {
    throw new Error(
      formatComponentError(
        "Manifest link not found",
        "iiif-viewer",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const variant = componentReader.valueOr<IIIFViewerComponent["variant"]>(
    "variant",
    "universal-viewer",
  );

  return { component: "iiif-viewer", linkUuid: manifestLink.uuid, variant };
}

/**
The defaults an image component falls back to

Annotated rather than `as const`, so each field keeps the full union its
type allows and the parser can still compare against the other members.
*/
const IMAGE_COMPONENT_DEFAULTS: Pick<
  Extract<WebElementComponent, { component: "image" }>,
  | "imageQuality"
  | "variant"
  | "captionLayout"
  | "isFullWidth"
  | "isFullHeight"
  | "altTextSource"
  | "isTransparentBackground"
  | "isCover"
> = {
  imageQuality: "high",
  variant: "default",
  captionLayout: "bottom",
  isFullWidth: true,
  isFullHeight: true,
  altTextSource: "name",
  isTransparentBackground: false,
  isCover: false,
};

const IMAGE_CAPTION_SOURCES: Extract<
  WebElementComponent,
  { component: "image" }
>["captionSources"] = ["name", "abbreviation", "description"];

function parseImageComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  type ImageComponent = Extract<WebElementComponent<T>, { component: "image" }>;
  if (websiteLinks.length === 0) {
    throw new Error(
      formatComponentError("No links found", "image", elementResource),
      { cause: componentProperty },
    );
  }

  const properties = { ...IMAGE_COMPONENT_DEFAULTS };
  componentReader.readAll(properties, {
    imageQuality: "image-quality",
    variant: "variant",
    captionLayout: "layout-caption",
    isFullWidth: "is-full-width",
    isFullHeight: "is-full-height",
    altTextSource: "alt-text-source",
    isTransparentBackground: "is-transparent",
    isCover: "is-cover",
  });
  const {
    imageQuality,
    variant,
    captionLayout,
    isFullWidth,
    isFullHeight,
    altTextSource,
    isTransparentBackground,
    isCover,
  } = properties;

  const captionSourceValues = componentReader.stringValues("source-caption");
  const captionSources: ImageComponent["captionSources"] =
    IMAGE_CAPTION_SOURCES.filter((source) =>
      captionSourceValues.includes(source),
    ).toSorted(
      (source, otherSource) =>
        captionSourceValues.indexOf(source) -
        captionSourceValues.indexOf(otherSource),
    );

  if (captionSources.length === 0) {
    captionSources.push("name");
  }

  const images: Array<WebImage<T>> = Array.from(websiteLinks, (link) =>
    webImageFromLink(link, imageQuality),
  );

  const width = componentReader.stringValue("width");
  const height = componentReader.stringValue("height");
  const variantReader = componentReader.nested("variant");

  let carouselOptions: ImageComponent["carouselOptions"] | null = null;
  if (images.length > 1) {
    const secondsPerImage =
      variant === "carousel"
        ? variantReader.stringValue("seconds-per-image")
        : null;

    carouselOptions = { secondsPerImage: Number(secondsPerImage ?? 5) };
  }

  let heroOptions: ImageComponent["heroOptions"] = null;
  if (variant === "hero") {
    const isBackgroundImageDisplayed = variantReader.valueOr<
      NonNullable<ImageComponent["heroOptions"]>["isBackgroundImageDisplayed"]
    >("background-image-displayed", true);
    const isDocumentDisplayed = variantReader.valueOr<
      NonNullable<ImageComponent["heroOptions"]>["isDocumentDisplayed"]
    >("document-displayed", true);

    heroOptions = { isBackgroundImageDisplayed, isDocumentDisplayed };
  }

  return {
    component: "image",
    images,
    variant,
    width,
    height,
    isFullWidth,
    isFullHeight,
    imageQuality,
    captionLayout,
    captionSources,
    altTextSource,
    isTransparentBackground,
    isCover,
    carouselOptions,
    heroOptions,
  };
}

function parseIndexComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  const indexLink = findWebsiteLink(websiteLinks, "tree");
  if (indexLink == null) {
    throw new Error(
      formatComponentError("Index link not found", "index", elementResource),
      { cause: componentProperty },
    );
  }

  const variant = componentReader.value("variant");

  const properties = {
    isFilterInputDisplayed: false,
    isDescriptionDisplayed: false,
    isAbbreviationDisplayed: false,
    isSidebarDisplayed: false,
  };
  componentReader.readAll(properties, {
    isFilterInputDisplayed: "filter-input-displayed",
    isDescriptionDisplayed: "description-displayed",
    isAbbreviationDisplayed: "abbreviation-displayed",
    isSidebarDisplayed: "sidebar-displayed",
  });

  return {
    component: "index",
    linkUuid: indexLink.uuid,
    variant: v.is(indexVariantSchema, variant) ? variant : "default",
    ...properties,
  };
}

const MAP_COMPONENT_DEFAULTS: Pick<
  Extract<WebElementComponent, { component: "map" }>,
  | "isInteractive"
  | "isClustered"
  | "isUsingPins"
  | "isControlsDisplayed"
  | "isFullHeight"
  | "isMapCenterSortOptionDisplayed"
> = {
  isInteractive: true,
  isClustered: false,
  isUsingPins: false,
  isControlsDisplayed: false,
  isFullHeight: false,
  isMapCenterSortOptionDisplayed: false,
};

function parseMapComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    presentationReader,
    elementResource,
    websiteLinks,
  } = parameters;

  type MapComponent = Extract<WebElementComponent<T>, { component: "map" }>;
  const linkUuids: Array<string> = [];
  for (const link of websiteLinks) {
    if (link.category === "set" || link.category === "tree") {
      linkUuids.push(link.uuid);
    }
  }
  if (linkUuids.length === 0) {
    throw new Error(
      formatComponentError("Map link not found", "map", elementResource),
      { cause: componentProperty },
    );
  }

  const properties = { ...MAP_COMPONENT_DEFAULTS };
  componentReader.readAll(properties, {
    isInteractive: "is-interactive",
    isClustered: "is-clustered",
    isUsingPins: "is-using-pins",
    isControlsDisplayed: "controls-displayed",
    isFullHeight: "is-full-height",
    isMapCenterSortOptionDisplayed: "map-center-sort-option-displayed",
  });

  const customBasemap =
    componentReader.value<MapComponent["customBasemap"]>("custom-basemap");

  let initialBounds: MapComponent["initialBounds"] | null = null;
  const initialBoundsProperty = componentReader.value<string | number>(
    "initial-bounds",
  );
  if (initialBoundsProperty !== null) {
    initialBounds = parseBounds(String(initialBoundsProperty));
  }

  let maximumBounds: MapComponent["maximumBounds"] | null = null;
  const maximumBoundsProperty = componentReader.value<string | number>(
    "maximum-bounds",
  );
  if (maximumBoundsProperty !== null) {
    maximumBounds = parseBounds(String(maximumBoundsProperty));
  }

  const layerSettings: MapComponent["layerSettings"] = [];
  for (const layerReader of componentReader.nestedAllByValue(
    "customize-special",
    "map-layer",
  )) {
    const uuid = layerReader.uuid("use-layer");
    if (uuid == null) {
      continue;
    }

    const opacity = layerReader.value<number>("opacity-percent");
    const filterFields = layerReader.stringValues("filter-field");
    layerSettings.push({
      uuid,
      isBasemap: layerReader.value<boolean>("is-basemap"),
      isDisplayedByDefault: layerReader.value<boolean>("displayed-by-default"),
      opacity:
        typeof opacity === "number"
          ? Math.min(Math.max(opacity, 0), 100) / 100
          : null,
      ochreLinkField: layerReader.stringValue("ochre-link-field"),
      periodField: layerReader.stringValue("period-field"),
      periodOrder: layerReader.stringValues("period-order"),
      filterFields: filterFields.length > 0 ? filterFields : null,
      markerColor: layerReader.stringValue("marker-color"),
    });
  }

  return {
    component: "map",
    linkUuids,
    boundElementUuid: componentReader.uuid("bound-element"),
    coordinatesProperties: parseUsedProperties(componentReader) ?? [],
    styleUuid: presentationReader.uuid("style"),
    customBasemap,
    initialBounds,
    maximumBounds,
    layerSettings,
    ...properties,
  };
}

type QueryComponentItems<T extends ReadonlyArray<string>> = Extract<
  WebElementComponent<T>,
  { component: "query" }
>["items"];

function parseQueryItemQueries<T extends ReadonlyArray<string>>(
  propertyVariables: ReadonlyArray<PropertyValueContent<T>>,
  queryLanguage: string,
  elementResource: XMLWebsiteResource,
): QueryComponentItems<T>[number]["queries"] {
  const queries: QueryComponentItems<T>[number]["queries"] = [];
  for (const propertyVariable of propertyVariables) {
    if (propertyVariable.uuid === null) {
      throw new Error(
        formatComponentError(
          "Property variable UUID not found",
          "query",
          elementResource,
        ),
        { cause: propertyVariable },
      );
    }

    const dataType = propertyVariable.dataType;
    if (dataType === "coordinate") {
      throw new Error(
        formatComponentError(
          'Query prompts with data type "coordinate" are not supported',
          "query",
          elementResource,
        ),
        { cause: propertyVariable },
      );
    }

    queries.push({
      target: "property",
      propertyVariable: propertyVariable.uuid,
      dataType,
      matchMode: "exact",
      isCaseSensitive: true,
      language: queryLanguage,
    });
  }

  return queries;
}

function parseQueryComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    elementResource,
    websiteLinks,
    options,
  } = parameters;

  type QueryComponent = Extract<WebElementComponent<T>, { component: "query" }>;
  const setLinks = getWebsiteLinks(websiteLinks, "set");
  if (setLinks.length === 0) {
    throw new Error(
      formatComponentError("Set links not found", "query", elementResource),
      { cause: componentProperty },
    );
  }

  if (componentProperty.properties.length === 0) {
    throw new Error(
      formatComponentError(
        "Query properties not found",
        "query",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const items: Array<QueryComponent["items"][number]> = [];
  for (const queryItem of componentProperty.properties) {
    const queryReader = websitePresentationReader(queryItem.properties);

    const label = queryReader.multilingualValue("query-prompt", options);
    if (label === null) {
      continue;
    }

    const propertyVariables =
      queryReader
        .property("use-property")
        ?.values.filter((value) => value.uuid !== null) ?? [];

    const queryLanguage = options.languages[0];
    if (queryLanguage == null) {
      throw new Error(
        formatComponentError(
          "Query language not found",
          "query",
          elementResource,
        ),
      );
    }

    const queries = parseQueryItemQueries(
      propertyVariables,
      queryLanguage,
      elementResource,
    );

    const startIcon =
      queryReader.value<QueryComponent["items"][number]["startIcon"]>(
        "start-icon",
      );
    const endIcon =
      queryReader.value<QueryComponent["items"][number]["endIcon"]>("end-icon");

    items.push({ label, queries, startIcon, endIcon });
  }

  if (items.length === 0) {
    throw new Error(
      formatComponentError("No queries found", "query", elementResource),
      { cause: componentProperty },
    );
  }

  const componentOptions = parseWebsiteOptions(
    elementResource.options,
    options,
  );

  const overrideReader = componentReader.nestedByValue(
    "sub-component-override",
    "collection",
  );

  const collectionProperties: QueryComponent["collectionProperties"] =
    parseCollectionPropertyOverrides(overrideReader);

  const displayedProperties = parseUsedProperties(componentReader);
  if (displayedProperties != null) {
    collectionProperties.displayedProperties = displayedProperties;
  }

  const relations = parseCollectionRelations(overrideReader);
  if (relations.length > 0) {
    collectionProperties.relations = relations;
  }

  return {
    component: "query",
    linkUuids: setLinks.map((link) => link.uuid),
    items,
    options: componentOptions,
    collectionProperties,
  };
}

function parseTableComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, elementResource, websiteLinks } = parameters;

  const tableLink = findWebsiteLink(websiteLinks, "set");
  if (tableLink == null) {
    throw new Error(
      formatComponentError("Table link not found", "table", elementResource),
      { cause: componentProperty },
    );
  }

  return { component: "table", linkUuid: tableLink.uuid };
}

function parseSearchBarComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const {
    componentProperty,
    componentReader,
    elementResource,
    options,
    pageSlugs,
  } = parameters;

  type SearchBarComponent = Extract<
    WebElementComponent<T>,
    { component: "search-bar" }
  >;
  const queryVariant = componentReader.valueOr<
    SearchBarComponent["queryVariant"]
  >("query-variant", "submit");
  const boundElementUuid = componentReader.uuid("bound-element");
  const href = parseWebsiteLinkTarget(
    componentReader.valueNode("link-to"),
    pageSlugs,
  );

  if (boundElementUuid === null && href === null) {
    throw new Error(
      formatComponentError(
        "Bound element or href not found",
        "search-bar",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  const placeholder = componentReader.multilingualValue(
    "placeholder-text",
    options,
  );

  const baseFilterQueries = componentReader.value<
    SearchBarComponent["baseFilterQueries"]
  >("base-filter-queries");

  return {
    component: "search-bar",
    queryVariant,
    placeholder,
    baseFilterQueries:
      baseFilterQueries
        ?.replaceAll(String.raw`\{`, "{")
        .replaceAll(String.raw`\}`, "}") ?? null,
    boundElementUuid,
    href,
  };
}

function parseTextComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, options } =
    parameters;

  type TextComponent = Extract<WebElementComponent<T>, { component: "text" }>;
  type TextVariantWithName<U extends TextComponent["variant"]["name"]> =
    Extract<TextComponent["variant"], { name: U }>;
  const content =
    elementResource.document && "content" in elementResource.document
      ? parseXMLContent(elementResource.document, options)
      : null;
  if (content == null) {
    throw new Error(
      formatComponentError("Content not found", "text", elementResource),
      { cause: componentProperty },
    );
  }

  let variantName: TextComponent["variant"]["name"] = "block";
  let variant: TextComponent["variant"];

  const variantProperty = componentReader.property("variant");
  if (variantProperty !== null) {
    const variantReader = websitePresentationReader(variantProperty.properties);
    variantName = variantProperty.values[0]!
      .content as TextComponent["variant"]["name"];

    switch (variantName) {
      case "paragraph": {
        variant = {
          name: variantName,
          size: variantReader.valueOr<TextVariantWithName<"paragraph">["size"]>(
            "size",
            "md",
          ),
        };
        break;
      }
      case "label": {
        variant = {
          name: variantName,
          size: variantReader.valueOr<TextVariantWithName<"label">["size"]>(
            "size",
            "md",
          ),
        };
        break;
      }
      case "heading": {
        variant = {
          name: variantName,
          size: variantReader.valueOr<TextVariantWithName<"heading">["size"]>(
            "size",
            "md",
          ),
        };
        break;
      }
      case "display": {
        variant = {
          name: variantName,
          size: variantReader.valueOr<TextVariantWithName<"display">["size"]>(
            "size",
            "md",
          ),
        };
        break;
      }
      default: {
        variant = { name: variantName };
      }
    }
  } else {
    variant = { name: variantName };
  }

  const headingLevel =
    componentReader.value<TextComponent["headingLevel"]>("heading-level");

  return { component: "text", variant, headingLevel, content };
}

function parseTimelineComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, elementResource, websiteLinks } = parameters;

  const timelineLink = findWebsiteLink(websiteLinks, "tree");
  if (timelineLink == null) {
    throw new Error(
      formatComponentError(
        "Timeline link not found",
        "timeline",
        elementResource,
      ),
      { cause: componentProperty },
    );
  }

  return { component: "timeline", linkUuid: timelineLink.uuid };
}

function parseVideoComponent<T extends ReadonlyArray<string>>(
  parameters: WebElementComponentParameters<T>,
): WebElementComponent<T> {
  const { componentProperty, componentReader, elementResource, websiteLinks } =
    parameters;

  const videoLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "video",
  );
  if (videoLink == null) {
    throw new Error(
      formatComponentError("Video link not found", "video", elementResource),
      { cause: componentProperty },
    );
  }

  const isChaptersDisplayed = componentReader.valueOr<
    Extract<
      WebElementComponent<T>,
      { component: "video" }
    >["isChaptersDisplayed"]
  >("chapters-displayed", true);

  return { component: "video", linkUuid: videoLink.uuid, isChaptersDisplayed };
}

/**
Parses raw web element properties into a standardized WebElementComponent structure

@param componentProperty - Raw component property data in OCHRE format
@param elementResource - Raw element resource data in OCHRE format
@returns Parsed WebElementComponent object
*/
/**
The parser for each web element component, keyed by its OCHRE component name

Every component parser takes the same {@link WebElementComponentParameters}
bag, so this is a table rather than a `switch`: a missing component is a type
error here instead of a runtime throw, and each parser can be exercised on
its own.
*/
export const WEB_ELEMENT_COMPONENT_PARSERS = {
  "3d-viewer": parse3dViewerComponent,
  "advanced-search": parseAdvancedSearchComponent,
  "annotated-document": parseAnnotatedDocumentComponent,
  "annotated-image": parseAnnotatedImageComponent,
  "audio-player": parseAudioPlayerComponent,
  bibliography: parseBibliographyComponent,
  button: parseButtonComponent,
  collection: parseCollectionComponent,
  "empty-space": parseEmptySpaceComponent,
  entries: parseEntriesComponent,
  iframe: parseIframeComponent,
  "iiif-viewer": parseIiifViewerComponent,
  image: parseImageComponent,
  index: parseIndexComponent,
  map: parseMapComponent,
  query: parseQueryComponent,
  table: parseTableComponent,
  "search-bar": parseSearchBarComponent,
  text: parseTextComponent,
  timeline: parseTimelineComponent,
  video: parseVideoComponent,
} as const satisfies Record<
  WebElementComponent["component"],
  <T extends ReadonlyArray<string>>(
    parameters: WebElementComponentParameters<T>,
  ) => WebElementComponent<T>
>;

function parseWebElementProperties<T extends ReadonlyArray<string>>(
  componentProperty: SimplifiedProperty<T>,
  presentationReader: WebsitePresentationReader<T>,
  elementResource: XMLWebsiteResource,
  options: ParserOptions<T>,
  context: WebElementContext<T>,
): WebElementComponent<T> {
  const unparsedComponentName = componentProperty.values[0]!.content;
  const componentNameResult = v.safeParse(
    componentSchema,
    unparsedComponentName,
  );
  if (!componentNameResult.success) {
    throw new Error(
      `Invalid or non-implemented component name \u{201C}${unparsedComponentName.toString()}\u{201D} for the following element: \u{201C}${parseStringContent(
        elementResource.identification.label,
        options,
      )}\u{201D}`,
    );
  }

  const component = componentNameResult.output;

  return WEB_ELEMENT_COMPONENT_PARSERS[component]({
    componentProperty,
    componentReader: websitePresentationReader(
      componentProperty.properties,
      componentDefaultsReader(context.componentDefaults[component] ?? []),
    ),
    presentationReader,
    elementResource,
    websiteLinks: parseLinks(elementResource.links, options),
    options,
    pageSlugs: context.pageSlugs,
    componentDefaults: context.componentDefaults,
  });
}

function joinLinkLabels<T extends ReadonlyArray<string>>(
  links: ItemLinks<T>,
  options: ParserOptions<T>,
): MultilingualString<T> | null {
  if (links.length <= 1) {
    return links[0]?.identification.label ?? null;
  }

  const content: Partial<
    Record<T[number], Array<{ text: string; richText: string }>>
  > = {};
  for (const language of options.languages as ReadonlyArray<T[number]>) {
    const texts: Array<string> = [];
    const richTexts: Array<string> = [];
    for (const link of links) {
      const text = link.identification.label.getText(language);
      if (text === "") {
        continue;
      }

      texts.push(text);
      richTexts.push(link.identification.label.getRichText(language));
    }

    if (texts.length > 0) {
      content[language] = [
        { text: texts.join(", "), richText: richTexts.join(", ") },
      ];
    }
  }

  return MultilingualString.fromEntries(content, options.languages, {
    defaultLanguage: options.defaultLanguage,
  });
}

export function parseWebTitle<T extends ReadonlyArray<string>>(
  properties: Array<SimplifiedProperty<T>>,
  identification: Identification<T>,
  overrides?: Partial<WebTitle<T>["properties"]>,
  resolveLinkedName?: () => MultilingualString<T> | null,
): WebTitle<T> {
  const title: WebTitle<T> = {
    label: identification.label,
    variant: "default",
    properties: {
      isNameDisplayed: overrides?.isNameDisplayed ?? false,
      isDescriptionDisplayed: overrides?.isDescriptionDisplayed ?? false,
      isDateDisplayed: overrides?.isDateDisplayed ?? false,
      isCreatorsDisplayed: overrides?.isCreatorsDisplayed ?? false,
      isCountDisplayed: overrides?.isCountDisplayed ?? false,
    },
  };

  const titleReader = websitePresentationReader(properties).nestedByValue(
    "presentation",
    "title",
  );
  if (titleReader.size > 0) {
    titleReader.readAll(title, { variant: "variant" });
    titleReader.readAll(title.properties, {
      isNameDisplayed: "name-displayed",
      isDescriptionDisplayed: "description-displayed",
      isDateDisplayed: "date-displayed",
      isCreatorsDisplayed: "creators-displayed",
      isCountDisplayed: "count-displayed",
    });

    if (
      resolveLinkedName != null &&
      titleReader.value<boolean>("name-from-links") === true
    ) {
      title.label = resolveLinkedName() ?? title.label;
    }
  }

  return title;
}

/**
Parses raw web element data into a standardized WebElement structure

@param elementResource - Raw element resource data in OCHRE format
@returns Parsed WebElement object
*/
export function parseWebElement<T extends ReadonlyArray<string>>(
  elementResource: XMLWebsiteResource,
  options: ParserOptions<T>,
  context: WebElementContext<T>,
): WebElement<T> {
  const identification = parseIdentification(
    elementResource.identification,
    options,
  );

  const elementProperties = parseSimplifiedProperties(
    elementResource.properties,
    options,
  );
  const elementReader = websitePresentationReader(elementProperties);

  const presentationProperty = elementReader.requiredProperty(
    "presentation",
    `Presentation property not found for element (${formatXMLWebsiteResourceMetadata(
      elementResource,
    )})`,
  );

  const presentationReader = websitePresentationReader(
    presentationProperty.properties,
  );
  const componentProperty = presentationReader.requiredProperty(
    "component",
    `Component property not found for element (${formatXMLWebsiteResourceMetadata(
      elementResource,
    )})`,
  );

  const properties = parseWebElementProperties(
    componentProperty,
    presentationReader,
    elementResource,
    options,
    context,
  );

  const cssStyles = parseResponsiveCssStyles(elementProperties);

  const title = parseWebTitle(
    elementProperties,
    identification,
    {
      isNameDisplayed: [
        "annotated-image",
        "annotated-document",
        "collection",
      ].includes(properties.component),
      isCountDisplayed: properties.component === "collection",
    },
    () => joinLinkLabels(parseLinks(elementResource.links, options), options),
  );

  return {
    uuid: elementResource.uuid,
    language: elementResource.lang ?? null,
    type: "element",
    title,
    cssStyles,
    ...properties,
  };
}
