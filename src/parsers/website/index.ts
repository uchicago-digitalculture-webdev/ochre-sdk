import type { ParserOptions } from "#/parsers/helpers.js";
import type { WebElementContext } from "#/parsers/website/components.js";
import type { WebsitePresentationReader } from "#/parsers/website/reader.js";
import type { WebsitePageNode } from "#/parsers/website/walk.js";
import type { PropertyValueContent } from "#/types/index.js";
import type {
  WebAccordionItem,
  WebBlock,
  WebBlockItem,
  WebBlockLayout,
  WebBlockProperties,
  WebDevice,
  WebElementOf,
  Webpage,
  WebSidebar,
  Website,
  WebsiteSegment,
} from "#/types/website.js";
import type {
  XMLItemView,
  XMLWebsiteData,
  XMLWebsiteResource,
  XMLWebsiteTree,
} from "#/xml/types.js";
import {
  parseContentLike,
  parseLicense,
  parseRequiredContentLike,
  parseStringContent,
} from "#/parsers/helpers.js";
import {
  parseIdentification,
  parseLinks,
  parseMetadata,
  parsePersonList,
  parseSimplifiedProperties,
} from "#/parsers/index.js";
import {
  parseMetadataLanguages,
  resolveDefaultLanguage,
  resolveLanguages,
} from "#/parsers/languages.js";
import {
  parseComponentDefaults,
  parseWebElement,
  parseWebTitle,
} from "#/parsers/website/components.js";
import {
  findWebsiteLink,
  parseWebsiteLinkTarget,
  webImageFromLink,
} from "#/parsers/website/links.js";
import { formatXMLWebsiteResourceMetadata } from "#/parsers/website/messages.js";
import {
  parseWebsiteProperties,
  resolveWebpageSettings,
  WEBPAGE_PROPERTY_LABELS,
} from "#/parsers/website/properties.js";
import { websitePresentationReader } from "#/parsers/website/reader.js";
import { cleanWebsitePageSlug } from "#/parsers/website/slug.js";
import {
  emptyResponsiveStyles,
  parseResponsiveCssStyles,
} from "#/parsers/website/styles.js";
import {
  collectWebsitePageSlugs,
  normalizeWebsiteResources,
  readWebsitePages,
} from "#/parsers/website/walk.js";

/**
What a website's pages inherit from the tree holding them
*/
type WebsiteParseContext<T extends ReadonlyArray<string>> = Pick<
  Website<T>,
  "belongsTo" | "metadata"
> &
  WebElementContext<T> & {
    /**
  The resolved properties and license of the nearest enclosing Website or
  WebsiteSegment. Segments inherit these so that anything they do not
  explicitly define cascades down from their parent, while anything they do
  define overrides it. This keeps inheritance a parsing-time concern so
  consumers can read a segment's properties naively.
  */
    parentProperties?: Website<T>["properties"];
    parentLicense?: Website<T>["license"];
  };

function isSidebarResource<T extends ReadonlyArray<string>>(
  resource: XMLWebsiteResource,
  options: ParserOptions<T>,
): boolean {
  const resourceProperties = parseSimplifiedProperties(
    resource.properties,
    options,
  );
  const resourceReader = websitePresentationReader(resourceProperties);

  return (
    resourceReader.value("presentation") === "element" &&
    resourceReader
      .nestedByValue("presentation", "element")
      .value("component") === "sidebar"
  );
}

function parseWebBlockItems<T extends ReadonlyArray<string>>(
  resources: Array<XMLWebsiteResource>,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): Array<WebBlockItem<T>> {
  const items: Array<WebBlockItem<T>> = [];
  for (const resource of resources) {
    const resourceProperties = parseSimplifiedProperties(
      resource.properties,
      options,
    );

    const resourceType = websitePresentationReader(resourceProperties).value<
      "element" | "block"
    >("presentation");
    if (resourceType === null) {
      continue;
    }

    switch (resourceType) {
      case "element": {
        items.push(parseWebElement(resource, options, context));
        break;
      }
      case "block": {
        items.push(parseWebBlock(resource, options, context));
        break;
      }
    }
  }

  return items;
}

function parseWebpageRedirect<T extends ReadonlyArray<string>>(
  redirectValue: PropertyValueContent<T> | null,
  context: WebsiteParseContext<T>,
): Webpage<T>["properties"]["redirect"] {
  const redirectTarget = parseWebsiteLinkTarget(
    redirectValue,
    context.pageSlugs,
  );
  if (redirectTarget != null) {
    if (redirectValue?.href == null && redirectValue?.uuid != null) {
      return { type: "page", slug: redirectTarget, uuid: redirectValue.uuid };
    }

    return {
      type: "url",
      href: redirectTarget,
      isExternal: redirectTarget.startsWith("http"),
    };
  }

  if (redirectValue?.uuid != null) {
    return { type: "item", uuid: redirectValue.uuid, pageType: "item" };
  }

  return null;
}

function createWebpage<T extends ReadonlyArray<string>>(
  resource: XMLWebsiteResource,
  slug: string,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): Webpage<T> {
  return {
    uuid: resource.uuid,
    type: "page",
    title: parseIdentification(resource.identification, options).label,
    slug,
    publicationDateTime: resource.publicationDateTime ?? null,
    items: [],
    segments: [],
    properties: {
      ...resolveWebpageSettings(context.parentProperties?.page),
      isDisplayedInNavbar: true,
      redirect: null,
      backgroundImage: null,
      sidebar: null,
      cssStyles: emptyResponsiveStyles(),
    },
    webpages: [],
  };
}

/**
Parses a walked page node into a standardized Webpage structure

@param page - The page node, with its slug and nesting already resolved
@returns Parsed Webpage object
*/
function parseWebpage<T extends ReadonlyArray<string>>(
  page: WebsitePageNode,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): Webpage<T> {
  const webpageResource = page.resource;

  const webpageProperties = parseSimplifiedProperties(
    webpageResource.properties,
    options,
  );
  const webpageReader = websitePresentationReader(webpageProperties);

  const returnWebpage = createWebpage(
    webpageResource,
    page.slug,
    options,
    context,
  );

  const websiteLinks = parseLinks(webpageResource.links, options);
  const imageLink = findWebsiteLink(
    websiteLinks,
    "resource",
    (link) => link.type === "image" || link.type === "IIIF",
  );

  const webpageResources = normalizeWebsiteResources(webpageResource.resource);

  returnWebpage.items = parseWebBlockItems(
    webpageResources.filter(
      (resource) => !isSidebarResource(resource, options),
    ),
    options,
    context,
  );

  returnWebpage.webpages = parseWebpages(page.children, options, context);
  returnWebpage.segments = parseWebsiteSegments(
    page.segments,
    options,
    context,
  );

  returnWebpage.properties.sidebar = parseSidebar(
    webpageResources,
    options,
    context,
  );

  const pageReader = webpageReader.nestedByValue("presentation", "page");
  if (pageReader.size > 0) {
    pageReader.readAll(returnWebpage.properties, {
      ...WEBPAGE_PROPERTY_LABELS,
      isDisplayedInNavbar: "displayed-in-navbar",
    });

    returnWebpage.properties.redirect = parseWebpageRedirect(
      pageReader.valueNode("redirect-to"),
      context,
    );
  }

  if (imageLink != null) {
    returnWebpage.properties.backgroundImage = webImageFromLink(
      imageLink,
      "high",
    );
  }

  returnWebpage.properties.cssStyles =
    parseResponsiveCssStyles(webpageProperties);

  return returnWebpage;
}

/**
Parses walked page nodes into an array of Webpage objects

@param pages - The page nodes to parse
@returns Array of parsed Webpage objects
*/
function parseWebpages<T extends ReadonlyArray<string>>(
  pages: ReadonlyArray<WebsitePageNode>,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): Array<Webpage<T>> {
  return Array.from(pages, (page) => parseWebpage(page, options, context));
}

export function parseWebpageView<T extends ReadonlyArray<string>>(
  view: XMLItemView | undefined,
  options: ParserOptions<T>,
  context: Pick<Website<T>, "belongsTo" | "metadata">,
  website: Pick<Website<T>, "properties"> | null,
): Webpage<T> | null {
  const pages = readWebsitePages(view?.resource, options);

  return (
    parseWebpages(pages, options, {
      ...context,
      pageSlugs: collectWebsitePageSlugs(pages, options),
      parentProperties: website?.properties,
      componentDefaults: website?.properties.componentDefaults ?? {},
    })[0] ?? null
  );
}

function parseWebsiteSegments<T extends ReadonlyArray<string>>(
  segments: WebsitePageNode["segments"],
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): Array<WebsiteSegment<T>> {
  return Array.from(segments, (segment) =>
    parseWebsiteTree(
      segment.tree,
      options,
      context,
      "segment",
      segment.slugPrefix,
    ),
  );
}

/**
Parses raw sidebar data into a standardized Sidebar structure

@param resources - Array of raw sidebar resources in OCHRE format
@returns Parsed Sidebar object
*/
function parseSidebar<T extends ReadonlyArray<string>>(
  resources: Array<XMLWebsiteResource>,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): WebSidebar<T> | null {
  const sidebarResource = resources.find((resource) =>
    isSidebarResource(resource, options),
  );
  if (sidebarResource == null) {
    return null;
  }

  const sidebarBaseProperties = parseSimplifiedProperties(
    sidebarResource.properties,
    options,
  );
  const sidebarResources = normalizeWebsiteResources(sidebarResource.resource);
  const items = parseWebBlockItems(sidebarResources, options, context);
  if (items.length === 0) {
    return null;
  }

  const sidebarReader = websitePresentationReader(sidebarBaseProperties)
    .nestedByValue("presentation", "element")
    .nestedByValue("component", "sidebar");

  const sidebar: WebSidebar<T> = {
    isDisplayed: true,
    items,
    title: parseWebTitle(
      sidebarBaseProperties,
      parseIdentification(sidebarResource.identification, options),
    ),
    layout: "start",
    mobileLayout: "default",
    cssStyles: parseResponsiveCssStyles(sidebarBaseProperties),
  };

  sidebarReader.readAll(sidebar, {
    layout: "layout",
    mobileLayout: "layout-mobile",
  });

  return sidebar;
}

function parseWebAccordionItem<T extends ReadonlyArray<string>>(
  elementResource: XMLWebsiteResource,
  childResources: Array<XMLWebsiteResource>,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): WebAccordionItem<T> {
  const trigger = parseWebElement(
    elementResource,
    options,
    context,
  ) as WebAccordionItem<T>["trigger"];

  const items = parseWebBlockItems(childResources, options, context);

  return { uuid: trigger.uuid, type: "accordion-item", trigger, items };
}

type BlockSettings = {
  layout: WebBlockLayout | undefined;
  wrap: WebBlockProperties["wrap"] | undefined;
  spacing: string | undefined;
  gap: string | undefined;
  isAccordionEnabled: boolean | undefined;
  isAccordionExpandedByDefault: boolean | undefined;
  isAccordionSidebarDisplayed: boolean | undefined;
};

function readBlockSettings<T extends ReadonlyArray<string>>(
  reader: WebsitePresentationReader<T>,
): BlockSettings {
  const settings: BlockSettings = {
    layout: undefined,
    wrap: undefined,
    spacing: undefined,
    gap: undefined,
    isAccordionEnabled: undefined,
    isAccordionExpandedByDefault: undefined,
    isAccordionSidebarDisplayed: undefined,
  };

  reader.readAll(settings, {
    layout: "layout",
    wrap: "wrap",
    spacing: "spacing",
    gap: "gap",
    isAccordionEnabled: "accordion-enabled",
    isAccordionExpandedByDefault: "accordion-expanded",
    isAccordionSidebarDisplayed: "accordion-sidebar-displayed",
  });

  return settings;
}

/**
Resolve what a block does on one device from its own settings and the
device's overwrite

A device takes the overwrite's value where it sets one and the block's
otherwise. The defaults keep blocks that leave a setting unset looking the
way they always have: a horizontal block stacks vertically on mobile, an
accordion collapses only on tablet and mobile, and the accordion sidebar
shows on tablet and mobile only when their own overwrite asks for it.
*/
function resolveBlockProperties(
  base: BlockSettings,
  overwrite: BlockSettings | null,
  device: WebDevice,
): WebBlockProperties {
  const layout =
    overwrite?.layout ??
    (device === "mobile" && base.layout === "horizontal"
      ? "vertical"
      : (base.layout ?? "vertical"));

  const shared = {
    wrap: overwrite?.wrap ?? base.wrap ?? "nowrap",
    spacing: overwrite?.spacing ?? base.spacing ?? null,
    gap: overwrite?.gap ?? base.gap ?? null,
  };

  if (layout !== "accordion") {
    return { ...shared, layout };
  }

  return {
    ...shared,
    layout,
    accordion: {
      isEnabled:
        overwrite?.isAccordionEnabled ??
        base.isAccordionEnabled ??
        device !== "desktop",
      isExpandedByDefault:
        overwrite?.isAccordionExpandedByDefault ??
        base.isAccordionExpandedByDefault ??
        true,
      isSidebarDisplayed:
        (device === "desktop"
          ? base.isAccordionSidebarDisplayed
          : overwrite?.isAccordionSidebarDisplayed) ?? false,
    },
  };
}

function parseAccordionAwareBlockItems<T extends ReadonlyArray<string>>(
  blockResources: Array<XMLWebsiteResource>,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
  isSupportingAccordionItems: boolean,
): Array<WebAccordionItem<T> | WebBlockItem<T>> {
  const blockItems: Array<WebAccordionItem<T> | WebBlockItem<T>> = [];
  for (const resource of blockResources) {
    const resourceProperties = parseSimplifiedProperties(
      resource.properties,
      options,
    );
    const resourceReader = websitePresentationReader(resourceProperties);

    const resourceType = resourceReader.value<"element" | "block">(
      "presentation",
    );
    if (resourceType === null) {
      continue;
    }

    switch (resourceType) {
      case "element": {
        const childResources = normalizeWebsiteResources(resource.resource);
        const componentType = resourceReader
          .nestedByValue("presentation", "element")
          .value<string>("component");

        blockItems.push(
          isSupportingAccordionItems &&
            componentType === "text" &&
            childResources.length > 0
            ? parseWebAccordionItem(resource, childResources, options, context)
            : parseWebElement(resource, options, context),
        );
        break;
      }
      case "block": {
        blockItems.push(parseWebBlock(resource, options, context));
        break;
      }
    }
  }

  return blockItems;
}

/**
Parses raw block data into a standardized WebBlock structure

@param blockResource - Raw block resource data in OCHRE format
@returns Parsed WebBlock object
*/
function parseWebBlock<T extends ReadonlyArray<string>>(
  blockResource: XMLWebsiteResource,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): WebBlock<T> {
  const blockProperties = parseSimplifiedProperties(
    blockResource.properties,
    options,
  );

  const blockReader = websitePresentationReader(blockProperties).nestedByValue(
    "presentation",
    "block",
  );
  const baseSettings = readBlockSettings(blockReader);
  const tabletSettings = readBlockSettings(
    blockReader.nested("overwrite-tablet"),
  );
  const mobileSettings = readBlockSettings(
    blockReader.nested("overwrite-mobile"),
  );

  const properties: WebBlock<T>["properties"] = {
    desktop: resolveBlockProperties(baseSettings, null, "desktop"),
    tablet: resolveBlockProperties(baseSettings, tabletSettings, "tablet"),
    mobile: resolveBlockProperties(baseSettings, mobileSettings, "mobile"),
  };

  const isSupportingAccordionItems = Object.values(properties).some(
    ({ layout }) => layout === "accordion",
  );

  return {
    uuid: blockResource.uuid,
    language: blockResource.lang ?? null,
    type: "block",
    title: parseWebTitle(
      blockProperties,
      parseIdentification(blockResource.identification, options),
    ),
    items: parseAccordionAwareBlockItems(
      normalizeWebsiteResources(blockResource.resource),
      options,
      context,
      isSupportingAccordionItems,
    ),
    properties,
    cssStyles: parseResponsiveCssStyles(blockProperties),
  };
}

function parseOakWebsite<T extends ReadonlyArray<string>>(
  resources: Array<XMLWebsiteResource>,
  webpages: Array<Webpage<T>>,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
): Pick<Website<T>, "items" | "oak"> {
  const webpagesByUuid = new Map(
    webpages.map((webpage) => [webpage.uuid, webpage]),
  );
  const items: Array<Webpage<T>> = [];
  let map: WebElementOf<"map", T> | null = null;

  for (const resource of resources) {
    const webpage = webpagesByUuid.get(resource.uuid);
    if (webpage != null) {
      items.push(webpage);
      continue;
    }

    const component = websitePresentationReader(
      parseSimplifiedProperties(resource.properties, options),
    )
      .nestedByValue("presentation", "element")
      .value("component");
    if (component !== "map" && component !== "collection") {
      continue;
    }

    const element = parseWebElement(resource, options, context);
    if (element.component === "map") {
      map ??= element;
      continue;
    }

    const resourceSlug = cleanWebsitePageSlug(resource.slug) ?? "";
    const slug =
      resourceSlug === ""
        ? parseStringContent(resource.identification.abbreviation, options)
        : resourceSlug;
    if (slug === "") {
      throw new Error(
        `Slug not found for OAK collection (${formatXMLWebsiteResourceMetadata(resource)})`,
        { cause: resource },
      );
    }

    const collectionPage = createWebpage(resource, slug, options, context);
    collectionPage.items = [element];
    collectionPage.properties.isDisplayedInNavbar = false;
    items.push(collectionPage);
  }

  return { items, oak: { map } };
}

function parseWebsiteTree<
  const T extends ReadonlyArray<string>,
  TType extends Website<T>["type"],
>(
  websiteTree: XMLWebsiteTree,
  options: ParserOptions<T>,
  context: WebsiteParseContext<T>,
  type: TType,
  slugPrefix?: string,
): Website<T> & { type: TType } {
  if (!websiteTree.properties) {
    throw new Error(
      `Website properties not found (website uuid “${websiteTree.uuid}”)`,
      { cause: websiteTree },
    );
  }

  if (type === "website" && websiteTree.items?.resource == null) {
    throw new Error(
      `Website pages not found (website uuid “${websiteTree.uuid}”)`,
      { cause: websiteTree },
    );
  }

  const resources = normalizeWebsiteResources(websiteTree.items?.resource);
  const pages = readWebsitePages(
    websiteTree.items?.resource,
    options,
    slugPrefix,
  );
  const websiteReader = websitePresentationReader(
    parseSimplifiedProperties(websiteTree.properties, options),
  ).nested("presentation");
  const treeContext: WebsiteParseContext<T> = {
    ...context,
    pageSlugs: context.pageSlugs ?? collectWebsitePageSlugs(pages, options),
    componentDefaults: parseComponentDefaults(
      websiteReader,
      context.componentDefaults,
      websiteTree.uuid,
    ),
  };
  const sidebar = parseSidebar(resources, options, treeContext);

  const properties = parseWebsiteProperties(
    websiteReader,
    websiteTree,
    sidebar,
    options,
    context.parentProperties ?? null,
    treeContext.componentDefaults,
  );

  const license =
    parseLicense(websiteTree.availability) ?? context.parentLicense ?? null;

  const pageContext: WebsiteParseContext<T> = {
    ...treeContext,
    parentProperties: properties,
    parentLicense: license,
  };
  const webpages = parseWebpages(pages, options, pageContext);
  const { items, oak } =
    type === "website" && properties.type === "oak"
      ? parseOakWebsite(resources, webpages, options, pageContext)
      : { items: webpages, oak: null };

  return {
    uuid: websiteTree.uuid,
    type,
    belongsTo: context.belongsTo,
    metadata: context.metadata,
    publicationDateTime: websiteTree.publicationDateTime ?? null,
    identification: parseIdentification(websiteTree.identification, options),
    description: parseContentLike(websiteTree.description, options),
    creators: websiteTree.creators
      ? parsePersonList(websiteTree.creators.creator, options)
      : [],
    license,
    items,
    properties,
    oak,
  };
}

export function parseWebsite<
  const T extends ReadonlyArray<string> = ReadonlyArray<string>,
>(data: XMLWebsiteData, options?: { languages?: T }): Website<T> {
  const rawOchre = data.result.ochre;
  const metadataLanguages = parseMetadataLanguages(rawOchre);
  const languages = resolveLanguages(options?.languages, metadataLanguages);
  const defaultLanguage = resolveDefaultLanguage(rawOchre, languages);
  const parserOptions: ParserOptions<T> = { languages, defaultLanguage };
  const websiteTree = rawOchre.tree[0];
  if (websiteTree == null) {
    throw new Error("Website tree not found", { cause: data });
  }

  const website = parseWebsiteTree(
    websiteTree,
    parserOptions,
    {
      belongsTo: {
        uuid: rawOchre.uuidBelongsTo,
        abbreviation: rawOchre.belongsTo,
      },
      metadata: parseMetadata(rawOchre, parserOptions, defaultLanguage),
      componentDefaults: {},
    },
    "website",
  );

  const styleLabels = new Map(
    (rawOchre.styleLabels?.styleLabel ?? []).map((styleLabel) => [
      styleLabel.valueUuid,
      parseRequiredContentLike(styleLabel, parserOptions),
    ]),
  );
  for (const stylesheet of website.properties.options.stylesheets.properties) {
    if (stylesheet.category === "propertyValue") {
      stylesheet.label = styleLabels.get(stylesheet.uuid) ?? null;
    }
  }

  return website;
}
