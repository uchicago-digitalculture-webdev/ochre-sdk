import type { MultilingualString } from "#/parsers/multilingual.js";
import type {
  Bibliography,
  Identification,
  ItemCategory,
  ItemsContainer,
  LanguageCodes,
  License,
  Metadata,
  Person,
  QueryablePropertyValueDataType,
  SimplifiedProperty,
} from "#/types/index.js";
import type { Prettify } from "#/types/utilities.js";

/**
Represents a context tree level item with a variable and value
*/
export type ContextTreeLevelItem = {
  variableUuid: string;
  valueUuid: string | null;
};
/**
Represents a context tree level with a context item
*/
export type ContextTreeLevel<T extends LanguageCodes = LanguageCodes> = {
  context: Array<ContextTreeLevelItem>;
  identification: Identification<T>;
  description: MultilingualString<T> | null;
  type: string;
};

/**
Represents the input control a filter context level is rendered with
*/
export type ContextTreeFilterVariant =
  | "checkbox"
  | "chip"
  | "range"
  | "tile"
  | "toggle";

/**
Represents a filter context tree level with a context item
*/
export type ContextTreeFilterLevel<T extends LanguageCodes = LanguageCodes> =
  Prettify<
    ContextTreeLevel<T> & {
      filterType: "property" | "coordinates" | "bibliography" | "period";
      filterVariant: ContextTreeFilterVariant | null;
      isInlineDisplayed: boolean;
      isSidebarDisplayed: boolean;
      isSidebarOpen: boolean;
    }
  >;

/**
Represents a context tree with levels grouped by behavior
*/
export type ContextTree<T extends LanguageCodes = LanguageCodes> = {
  flatten: Array<ContextTreeLevel<T>>;
  suppress: Array<ContextTreeLevel<T>>;
  filter: Array<ContextTreeFilterLevel<T>>;
  sort: Array<ContextTreeLevel<T>>;
  detail: Array<ContextTreeLevel<T>>;
  download: Array<ContextTreeLevel<T>>;
  label: Array<ContextTreeLevel<T>>;
  prominent: Array<ContextTreeLevel<T>>;
};

/**
Represents a scope with its UUID, type and identification
*/
export type Scope<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  type: string;
  identification: Identification<T>;
};

/**
Represents the parsed OCHRE "options" block shared by the website itself and
by every web element component that supports it
*/
export type WebOptions<T extends LanguageCodes = LanguageCodes> = {
  scopes: Array<Scope<T>> | null;
  contextTree: ContextTree<T> | null;
  labels: { title: MultilingualString<T> | null };
};

/**
A device a website presentation targets: desktop from 1024px, tablet from
640px, and mobile below that
*/
export type WebDevice = "desktop" | "tablet" | "mobile";

/**
CSS declarations keyed by property name, ready to pass as an inline style
*/
export type CssStyles = Record<string, string>;

/**
The CSS declarations for each device, with the tablet and mobile overrides
already merged over the base styles
*/
export type ResponsiveStyles = Record<WebDevice, CssStyles>;

/**
Whether an item page section and its header are shown
*/
export type WebSectionDisplay = {
  isDisplayed: boolean;
  isHeaderDisplayed: boolean;
};

/**
How a collection displays its items
*/
export type WebCollectionVariant =
  | "slide"
  | "table"
  | "card"
  | "tile"
  | "showcase";

/**
How an index displays a hierarchy: as one nested list, or with its
top-level entries as horizontal or vertical tabs
*/
export type WebIndexVariant = "default" | "tabs-horizontal" | "tabs-vertical";

/**
How a website indicates that content is loading
*/
export type WebLoadingVariant = "spinner" | "skeleton" | "animation" | "none";

/**
How an item page groups a repeated section
*/
export type WebSectionVariant =
  | "discrete"
  | "tabs-horizontal"
  | "tabs-vertical"
  | "tabular";

/**
How a website displays an item's related items
*/
export type WebRelationVariant =
  | "list"
  | "dropdown-list"
  | "grid"
  | "gallery"
  | "inline";

/**
The IIIF viewer a website renders images with
*/
export type WebIiifViewer = "universal-viewer" | "clover";

/**
How a website restricts access to its content
*/
export type WebsitePrivacy = "public" | "password" | "credentials-ochre";

export type StylesheetItem<T extends LanguageCodes = LanguageCodes> =
  | {
      uuid: string;
      category: "propertyVariable";
      icon: string | null;
      styles: CssStyles;
    }
  | {
      uuid: string;
      category: "propertyValue";
      variableUuid: string;
      label: MultilingualString<T> | null;
      icon: string | null;
      styles: CssStyles;
    };

export type WebsitePropertyQueryNode<T extends LanguageCodes = LanguageCodes> =
  {
    target: "property";
    propertyVariable: string;
    dataType: QueryablePropertyValueDataType;
    matchMode: "includes" | "exact";
    isCaseSensitive: boolean;
    language: T[number];
  };

export type WebsitePropertyQuery<T extends LanguageCodes = LanguageCodes> =
  | WebsitePropertyQueryNode<T>
  | { and: Array<WebsitePropertyQuery<T>> }
  | { or: Array<WebsitePropertyQuery<T>> };

/**
Represents the OCHRE website type
*/
export type WebsiteType =
  | "apple"
  | "digital-collection"
  | "plum"
  | "cedar"
  | "elm"
  | "maple"
  | "oak"
  | "palm";

/**
Represents a sidebar with its title, items, layout and responsive styles
*/
export type WebSidebar<T extends LanguageCodes = LanguageCodes> = {
  isDisplayed: boolean;
  items: Array<WebElement<T> | WebBlock<T>>;
  title: WebTitle<T>;
  layout: "start" | "end";
  mobileLayout: "default" | "inline";
  cssStyles: ResponsiveStyles;
};

/**
Represents a website with its properties and items
*/
export type Website<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  type: "website" | "segment";
  belongsTo: { uuid: string; abbreviation: string } | null;
  metadata: Metadata<T>;
  publicationDateTime: Date | null;
  identification: Identification<T>;
  description: MultilingualString<T> | null;
  creators: Array<Person<T, "embedded">>;
  license: License | null;
  items: Array<Webpage<T>>;
  properties: {
    type: WebsiteType;
    status: "development" | "preview" | "production";
    versionLabel:
      | "experimental"
      | "alpha"
      | "beta"
      | "test"
      | "staging"
      | "pre-release"
      | "release";
    privacy: WebsitePrivacy;
    contact: { name: string; email: string | null } | null;
    loadingVariant: WebLoadingVariant;
    theme: {
      isThemeToggleDisplayed: boolean;
      defaultTheme: "light" | "dark" | "system";
    };
    /**
    The website's brand colors as lowercase `#rrggbb` hex, read from a hex
    value with or without its `#`, each null when the website leaves it unset
    or sets a value that is not a hex color
    */
    colors: { primary: string | null };
    icon: {
      logoUuid: string | null;
      faviconUuid: string | null;
      appleTouchIconUuid: string | null;
    };
    navbar: {
      isDisplayed: boolean;
      variant: "default" | "floating" | "inline";
      alignment: "start" | "center" | "end";
      isProjectDisplayed: boolean;
      searchBarBoundElementUuid: string | null;
      items: Array<WebElement<T> | WebBlock<T>> | null;
    };
    footer: {
      isDisplayed: boolean;
      logoUuid: string | null;
      items: Array<WebElement<T> | WebBlock<T>> | null;
    };
    sidebar: WebSidebar<T> | null;
    /**
    The settings every page of the website starts from, which a page
    overrides by setting the property itself, each null when the website
    leaves it unset
    */
    page: {
      [
        K in
          | "width"
          | "variant"
          | "isBreadcrumbsDisplayed"
          | "isSidebarDisplayed"
          | "isNavbarSearchBarDisplayed"
      ]: Webpage<T>["properties"][K] | null;
    };
    /**
    The settings every element of a component starts from, keyed by
    component name: the "component" properties of this website, then of each
    enclosing one, which an element overrides by setting the property itself.
    The settings naming what an element points at ("link-to", "navigate-to",
    and "bound-element") cannot be defaults, since every element sets its own.
    */
    componentDefaults: Partial<
      Record<WebElementComponentName, Array<Array<SimplifiedProperty<T>>>>
    >;
    itemPage: {
      isMainContentDisplayed: boolean;
      description: WebSectionDisplay;
      document: WebSectionDisplay;
      notes: {
        isDisplayed: boolean;
        isHeaderDisplayed: boolean;
        variant: WebSectionVariant;
      };
      events: {
        isDisplayed: boolean;
        isHeaderDisplayed: boolean;
        variant: WebSectionVariant;
        isFilterInputDisplayed: boolean;
      };
      periods: WebSectionDisplay;
      isPropertiesDisplayed: boolean;
      bibliography: WebSectionDisplay;
      isPropertyValuesGrouped: boolean;
      isPublicationDateTimeDisplayed: boolean;
      isPersistentIdentifierDisplayed: boolean;
      iiifViewer: WebIiifViewer;
    };
    relations: { variant: WebRelationVariant };
    options: Prettify<
      WebOptions<T> & { stylesheets: { properties: Array<StylesheetItem<T>> } }
    >;
  };
  /**
  The bare Map element of an OAK website, null for every other design. Its
  bare Collection elements are in `items` as pages hidden from the navbar,
  in tree order.
  */
  oak: { map: WebElementOf<"map", T> | null } | null;
};

export type WebsiteSegment<T extends LanguageCodes = LanguageCodes> =
  Website<T> & { type: "segment" };

/**
Represents a webpage with its title, slug, properties, items and subpages
*/
export type Webpage<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  type: "page";
  title: MultilingualString<T>;
  slug: string;
  publicationDateTime: Date | null;
  items: Array<WebElement<T> | WebBlock<T>>;
  segments: Array<WebsiteSegment<T>>;
  properties: {
    width: "full" | "large" | "narrow" | "default";
    variant: "default" | "no-background";
    isBreadcrumbsDisplayed: boolean;
    isSidebarDisplayed: boolean;
    isDisplayedInNavbar: boolean;
    isNavbarSearchBarDisplayed: boolean;
    redirect:
      | { type: "url"; href: string; isExternal: boolean }
      | { type: "page"; slug: string; uuid: string }
      | { type: "item"; uuid: string; pageType: "item" | "entry" }
      | null;
    backgroundImage: WebImage<T> | null;
    sidebar: WebSidebar<T> | null;
    cssStyles: ResponsiveStyles;
  };
  webpages: Array<Webpage<T>>;
};

/**
Represents a title with its label and variant
*/
export type WebTitle<T extends LanguageCodes = LanguageCodes> = {
  label: MultilingualString<T>;
  variant: "default" | "simple";
  properties: {
    isNameDisplayed: boolean;
    isDescriptionDisplayed: boolean;
    isDateDisplayed: boolean;
    isCreatorsDisplayed: boolean;
    isCountDisplayed: boolean;
  };
};

/**
Base properties for web elements
*/
export type WebElement<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  language: string | null;
  type: "element";
  title: WebTitle<T>;
  cssStyles: ResponsiveStyles;
} & WebElementComponent<T>;

/**
Union type of all possible web element components
*/
export type WebElementComponent<T extends LanguageCodes = LanguageCodes> =
  | {
      component: "3d-viewer";
      linkUuid: string;
      fileSize: number | null;
      isInteractive: boolean;
      isControlsDisplayed: boolean;
    }
  | {
      component: "advanced-search";
      boundElementUuid: string | null;
      href: string | null;
      prominentPropertyVariableUuid: string | null;
      filter: {
        panelSort: "default" | "alphabetical";
        isPanelHelpTooltipsDisplayed: boolean;
        isPanelResultCountsDisplayed: boolean;
      };
      options: WebOptions<T>;
    }
  | { component: "annotated-document"; linkUuid: string }
  | {
      component: "annotated-image";
      linkUuid: string;
      isFilterInputDisplayed: boolean;
      isOptionsDisplayed: boolean;
      isAnnotationHighlightsDisplayed: boolean;
      isAnnotationTooltipsDisplayed: boolean;
    }
  | {
      component: "audio-player";
      linkUuid: string;
      isSpeedControlsDisplayed: boolean;
      isVolumeControlsDisplayed: boolean;
      isSeekBarDisplayed: boolean;
    }
  | {
      component: "bibliography";
      linkUuids: Array<string>;
      bibliographies: Array<Bibliography<T, "embedded">>;
      layout: "long" | "short";
      isSourceDocumentDisplayed: boolean;
    }
  | {
      component: "entries";
      linkUuid: string;
      variant: "entry" | "item";
      isFilterInputDisplayed: boolean;
    }
  | {
      component: "button";
      variant: "default" | "transparent" | "link";
      href: string;
      isExternal: boolean;
      isRelative: boolean;
      label: MultilingualString<T> | null;
      startIcon: string | null;
      endIcon: string | null;
      image: WebImage<T> | null;
      elements: Array<WebElement<T>>;
    }
  | {
      component: "collection";
      container: ItemsContainer;
      linkUuids: Array<string>;
      displayedProperties: Array<{
        uuid: string;
        label: MultilingualString<T> | null;
      }> | null;
      relations: Array<{
        uuid: string;
        label: MultilingualString<T> | null;
        variant: WebRelationVariant | null;
      }>;
      /** The accepted variants in OCHRE order; the first is the default */
      variants: [WebCollectionVariant, ...Array<WebCollectionVariant>];
      paginationVariant: "default" | "numeric";
      isTopPaginationDisplayed: boolean;
      /** The page sizes offered per device; the first is the default, and none means the app's default */
      pageSizes: Record<WebDevice, Array<number>>;
      loadingVariant: WebLoadingVariant;
      image: {
        layout: "top" | "bottom" | "start" | "end" | "thumbnail" | null;
        fit: "fill" | "fit";
        alignment: "top" | "center" | "bottom" | null;
        aspectRatio:
          | "square"
          | "landscape"
          | "wide"
          | "panorama"
          | "original"
          | null;
        isPlaceholderDisplayed: boolean;
      };
      minimumColumnCount: number | null;
      maximumColumnCount: number | null;
      expectedItemCount: number | null;
      isSortDisplayed: boolean;
      isUsingQueryParams: boolean;
      isInteractive: boolean;
      filter: {
        isPanelDisplayed: boolean;
        panelPosition: "sidebar" | "top";
        isResultsBarDisplayed: boolean;
        isInputDisplayed: boolean;
        isMapDisplayed: boolean;
        isLimitedToInputFilter: boolean;
        isLimitedToLeafPropertyValues: boolean;
        panelSort: "default" | "alphabetical";
        isPanelHelpTooltipsDisplayed: boolean;
        isPanelResultCountsDisplayed: boolean;
      };
      options: WebOptions<T>;
    }
  | { component: "empty-space"; height: string | null; width: string | null }
  | {
      component: "iframe";
      href: string;
      height: string | null;
      width: string | null;
    }
  | { component: "iiif-viewer"; linkUuid: string; variant: WebIiifViewer }
  | {
      component: "index";
      linkUuid: string;
      variant: WebIndexVariant;
      isFilterInputDisplayed: boolean;
      isDescriptionDisplayed: boolean;
      isAbbreviationDisplayed: boolean;
      isSidebarDisplayed: boolean;
    }
  | {
      component: "image";
      images: Array<WebImage<T>>;
      variant: "default" | "carousel" | "grid" | "hero";
      width: string | null;
      height: string | null;
      isFullWidth: boolean;
      isFullHeight: boolean;
      imageQuality: "high" | "low";
      captionSources: Array<"name" | "abbreviation" | "description">;
      captionLayout: "top" | "bottom" | "inset" | "suppress";
      altTextSource: "name" | "abbreviation" | "description";
      isTransparentBackground: boolean;
      isCover: boolean;
      carouselOptions: { secondsPerImage: number } | null;
      heroOptions: {
        isBackgroundImageDisplayed: boolean;
        isDocumentDisplayed: boolean;
      } | null;
    }
  | {
      component: "map";
      linkUuids: Array<string>;
      boundElementUuid: string | null;
      coordinatesProperties: Array<{
        uuid: string;
        label: MultilingualString<T> | null;
      }>;
      styleUuid: string | null;
      customBasemap: string | null;
      initialBounds: [[number, number], [number, number]] | null;
      maximumBounds: [[number, number], [number, number]] | null;
      layerSettings: Array<{
        uuid: string;
        isBasemap: boolean | null;
        isDisplayedByDefault: boolean | null;
        opacity: number | null;
        ochreLinkField: string | null;
        periodField: string | null;
        periodOrder: Array<string>;
        filterFields: Array<string> | null;
        markerColor: string | null;
      }>;
      isControlsDisplayed: boolean;
      isInteractive: boolean;
      isClustered: boolean;
      isUsingPins: boolean;
      isFullHeight: boolean;
      isMapCenterSortOptionDisplayed: boolean;
    }
  | {
      component: "query";
      linkUuids: Array<string>;
      items: Array<{
        label: MultilingualString<T>;
        queries: Array<WebsitePropertyQuery<T>>;
        startIcon: string | null;
        endIcon: string | null;
      }>;
      options: WebOptions<T>;
      collectionProperties: Prettify<
        Partial<
          Omit<
            Extract<WebElementComponent<T>, { component: "collection" }>,
            "component" | "container" | "linkUuids" | "options" | "image"
          > & {
            image: Partial<
              Extract<
                WebElementComponent<T>,
                { component: "collection" }
              >["image"]
            >;
          }
        >
      >;
    }
  | {
      component: "search-bar";
      queryVariant: "submit" | "change";
      placeholder: MultilingualString<T> | null;
      baseFilterQueries: string | null;
      boundElementUuid: string | null;
      href: string | null;
    }
  | { component: "table"; linkUuid: string }
  | {
      component: "text";
      variant:
        | { name: "title" | "block" | "banner" }
        | { name: "paragraph"; size: "xs" | "sm" | "md" | "lg" }
        | { name: "label"; size: "xs" | "sm" | "md" | "lg" | "xl" }
        | { name: "heading"; size: "xs" | "sm" | "md" | "lg" | "xl" | "2xl" }
        | { name: "display"; size: "xs" | "sm" | "md" | "lg" };
      headingLevel: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | null;
      content: MultilingualString<T>;
    }
  | { component: "timeline"; linkUuid: string }
  | { component: "video"; linkUuid: string; isChaptersDisplayed: boolean };

export type WebElementComponentName = WebElementComponent["component"];

export type WebElementComponentOf<
  U extends WebElementComponentName,
  T extends LanguageCodes = LanguageCodes,
> = Extract<WebElementComponent<T>, { component: U }>;

export type WebElementOf<
  U extends WebElementComponentName,
  T extends LanguageCodes = LanguageCodes,
> = Extract<WebElement<T>, { component: U }>;

/**
Represents an image used in web elements
*/
export type WebImage<T extends LanguageCodes = LanguageCodes> = {
  uuid: string | null;
  label: MultilingualString<T> | null;
  abbreviation: MultilingualString<T> | null;
  description: MultilingualString<T> | null;
  width: number;
  height: number;
  quality: "low" | "high";
};

/**
Represents a CSS style with label and value
*/
export type Style = { label: string; value: string };

export type WebBlockLayout =
  | "vertical"
  | "horizontal"
  | "grid"
  | "vertical-flex"
  | "horizontal-flex"
  | "stack"
  | "accordion";

export type WebBlockItem<T extends LanguageCodes = LanguageCodes> =
  | WebElement<T>
  | WebBlock<T>;

export type WebAccordionItem<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  type: "accordion-item";
  trigger: WebElementOf<"text", T>;
  items: Array<WebBlockItem<T>>;
};

/**
How a block arranges its items on one device
*/
export type WebBlockProperties = {
  wrap: "nowrap" | "wrap" | "wrap-reverse";
  /**
  valid `gridTemplateColumns` or `gridTemplateRows` CSS property value
  */
  spacing: string | null;
  /**
  `gap` CSS property value
  */
  gap: string | null;
} & (
  | { layout: Exclude<WebBlockLayout, "accordion"> }
  | {
      layout: "accordion";
      accordion: {
        isEnabled: boolean;
        isExpandedByDefault: boolean;
        isSidebarDisplayed: boolean;
      };
    }
);

/**
Represents a block of vertical or horizontal content alignment

`items` holds accordion items only when the block uses the accordion layout
on at least one device.
*/
export type WebBlock<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  language: string | null;
  type: "block";
  title: WebTitle<T>;
  items: Array<WebAccordionItem<T> | WebBlockItem<T>>;
  properties: Record<WebDevice, WebBlockProperties>;
  cssStyles: ResponsiveStyles;
};

export type WebsiteMetadata<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  belongsTo: { uuid: string; abbreviation: string } | null;
  identification: Identification<T>;
  description: string;
  webpageTitle: MultilingualString<T> | null;
  properties: {
    privacy: WebsitePrivacy;
    icon: { faviconUuid: string | null; appleTouchIconUuid: string | null };
  };
};

export type ProtectedWebsite<T extends LanguageCodes = LanguageCodes> = {
  uuid: string;
  identification: Identification<T>;
  properties: { privacy: "password" | "credentials-ochre" };
};

/**
Represents a stylesheet item with its UUID and category
*/
export type StylesheetCategory = Extract<
  ItemCategory,
  "propertyVariable" | "propertyValue"
>;
