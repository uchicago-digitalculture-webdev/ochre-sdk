export type XMLItemCategory =
  | "tree"
  | "bibliography"
  | "spatialUnit"
  | "concept"
  | "period"
  | "person"
  | "propertyVariable"
  | "variable"
  | "propertyValue"
  | "value"
  | "text"
  | "resource"
  | "set"
  | "dictionaryUnit"
  | "discourseUnit"
  | "epigraphicUnit"
  | "scriptUnit";

export type XMLUnitItemCategory = Extract<
  XMLItemCategory,
  "dictionaryUnit" | "discourseUnit" | "epigraphicUnit" | "scriptUnit"
>;

export type XMLRecursiveItemCategory = Exclude<
  XMLItemCategory,
  | "tree"
  | "person"
  | "propertyVariable"
  | "propertyValue"
  | "set"
  | XMLUnitItemCategory
>;

/**
Rich text envelope shared by `<string>` and `<content>` nodes, carrying the
inline links, presentation properties and annotation identifier that turn a
span of text into an annotation.
*/
export type XMLRichTextEnvelope = {
  links?: XMLLink;
  properties?: { property: Array<XMLProperty> };
  annotation?: string;
};

export type XMLString = XMLRichTextEnvelope & {
  payload?: string;
  rend?: string;
  whitespace?: string;
  string?: Array<XMLString>;
};

export type XMLContent = {
  content: Array<
    XMLRichTextEnvelope & {
      string: Array<XMLString>;
      lang: string;
      title?: string;
    }
  >;
};

export type XMLIdentification = {
  label: XMLContent | XMLString;
  abbreviation?: XMLContent | XMLString;
  code?: XMLString | string;
  email?: XMLString | string;
  website?: XMLString | string;
};

export type XMLMetadata = {
  dataset: XMLString;
  description: XMLString;
  publisher: XMLString | Array<XMLString>;
  identifier: XMLString;
  language?: Array<{ payload: string; default?: "true" }>;
  project?: {
    uuid?: string;
    identification: XMLIdentification;
    dateFormat?: string;
    page?: "item" | "entry";
  };
  collection?: {
    uuid: string;
    identification: XMLIdentification;
    page: "item" | "entry";
  };
  publication?: {
    uuid: string;
    identification: XMLIdentification;
    page: "item" | "entry";
  };
  item?: {
    uuid?: string;
    identification: XMLIdentification;
    category: XMLItemCategory;
    type: string;
    maxLength?: number;
  };
};

export type XMLLicense = XMLString & { target?: string };

export type XMLContextValue = {
  uuid?: string;
  publicationDateTime?: Date;
  n: number;
  payload: string;
};

export type XMLContextItem = {
  project: XMLContextValue;
  tree: Array<XMLContextValue>;
  displayPath: string;
} & Partial<
  Record<
    | XMLRecursiveItemCategory
    | "heading"
    | "propertyVariable"
    | "variable"
    | "propertyValue"
    | "value",
    Array<XMLContextValue>
  >
>;

export type XMLEmptyContext = { payload: string };

export type XMLContextGroup = {
  context: Array<XMLContextItem | XMLEmptyContext>;
  displayPath: string;
};

export type XMLContext = Array<XMLContextGroup | XMLEmptyContext>;

export type XMLPartialDates = {
  year?: string;
  month?: string;
  day?: string;
  endYear?: string;
  endMonth?: string;
  endDay?: string;
  payload?: string;
};

export type XMLEvent = {
  dateTime?: Date;
  endDateTime?: Date;
  partialDates?: XMLPartialDates;
  agent?: XMLContent & { uuid: string; publicationDateTime?: Date };
  location?: XMLContent & { uuid: string; publicationDateTime?: Date };
  comment?: XMLContent;
  label: XMLContent;
  other?: XMLContent & {
    uuid?: string;
    category?: XMLItemCategory;
    publicationDateTime?: Date;
  };
  period?: XMLContent & {
    uuid: string;
    rawValue?: string;
    publicationDateTime?: Date;
  };
};

export type XMLCoordinatesSource =
  | { context: "self"; label: XMLContent & { uuid: string } }
  | {
      context: "related";
      label: XMLContent & { uuid: string };
      value: Array<(XMLContent | XMLString) & { uuid?: string }>;
    }
  | {
      context: "inherited";
      label: XMLContent & { uuid: string };
      value?: Array<(XMLContent | XMLString) & { uuid?: string }>;
      item?: {
        uuid?: string;
        label: (XMLContent | XMLString) & { uuid?: string };
      };
    };

export type XMLCoordinate =
  | {
      type: "point";
      latitude: number;
      longitude: number;
      altitude?: number;
      WKID?: number;
      rawValue?: string;
      source?: XMLCoordinatesSource;
    }
  | {
      type: "plane";
      minimum: { latitude: number; longitude: number };
      maximum: { latitude: number; longitude: number };
      source?: XMLCoordinatesSource;
    };

export type XMLCoordinates = { coord: Array<XMLCoordinate> };

export type XMLImage = {
  publicationDateTime?: Date;
  identification?: XMLIdentification;
  href?: string;
  htmlImgSrcPrefix?: string;
  height?: number;
  width?: number;
  fileSize?: number;
  payload?: string;
};

export type XMLDownloadOptions = {
  option: Array<{
    type: "highQuality" | "iiifManifest" | "document" | "ocr" | "mets" | "alto";
    href: string;
    fileFormat: string;
    fileSize?: number;
  }>;
};

export type XMLImageMapArea = {
  uuid: string;
  publicationDateTime?: Date;
  type: string;
  title: string;
  slug?: string;
  shape: "rect" | "circle" | "poly" | "point";
  coords: string;
};

export type XMLImageMap = {
  area: Array<XMLImageMapArea>;
  width: number;
  height: number;
};

export type XMLNote = Partial<XMLContent> &
  XMLString & {
    noteNo?: number;
    title?: string;
    date?: Date;
    authors?: { author: Array<XMLPerson> };
  };

export type XMLPropertyRelation = "related" | "inverse";

export type XMLPropertyDerivation =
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

export type XMLProperty = {
  label: (XMLContent | XMLString) & {
    uuid: string;
    publicationDateTime?: Date;
    relation?: XMLPropertyRelation;
  };
  value?: Array<
    Partial<XMLContent> & {
      i?: number;
      inherited?: boolean;
      uuid?: string;
      publicationDateTime?: Date;
      dataType?: string;
      category?: string;
      type?: string;
      slug?: string;
      unit?: string;
      height?: number;
      width?: number;
      fileSize?: number;
      href?: string;
      rawValue?: string;
      isUncertain?: "true";
      derivation?: XMLPropertyDerivation;
      payload?: string;
    }
  >;
  comment?: XMLContent;
  styleProperties?: { payload: string };
  property?: Array<XMLProperty>;
};

/**
The raw shape of a simplified property

Identical to {@link XMLProperty}: the "simplified" distinction is a parsing
choice, not a wire-format one.
*/
export type XMLSimplifiedProperty = XMLProperty;

export type XMLBaseItem = {
  uuid: string;
  publicationDateTime?: Date;
  date?: Date | XMLString;
  availability?: { license: XMLLicense };
  copyright?: XMLContent | XMLString;
  watermark?: XMLContent | XMLString;
  identification: XMLIdentification;
  context?: XMLContext;
  creators?: { creator: Array<XMLPerson> };
  description?: XMLContent;
  events?: { event: Array<XMLEvent> };
};

export type XMLBibliography = Partial<XMLBaseItem> & {
  type?: string;
  zoteroId?: string;
  sourceDocument?: {
    uuid: string;
    payload: string;
    href?: string;
    publicationDateTime?: Date;
  };
  image?: XMLImage;
  downloadOptions?: XMLDownloadOptions;
  publicationInfo?: {
    publishers?:
      | { publisher: Array<XMLPerson> }
      | { publishers: { person: Array<XMLPerson> } };
    startDate?: { month?: number; year?: number; day?: number };
  };
  entryInfo?: {
    payload?: string;
    startIssue?: string;
    startVolume?: string;
    startPage?: string;
    endPage?: string;
  };
  citationDetails?: string;
  citationFormat?: XMLString | string;
  citationFormatSpan?: XMLString;
  referenceFormatDiv?: XMLString;
  source?: XMLDataItem;
  authors?: { person: Array<XMLPerson> };
  periods?: { period: Array<XMLPeriod> };
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  bibliography?: Array<XMLBibliography>;
};

export type XMLLinkedBaseItem = Partial<Omit<XMLBaseItem, "uuid">> & {
  uuid: string;
};

export type XMLLinkedTree = XMLLinkedBaseItem & { type?: string };

export type XMLLinkedSet = XMLLinkedBaseItem & { type?: string };

export type XMLLinkedBibliography = XMLLinkedBaseItem & {
  type?: string;
  zoteroId?: string;
  sourceDocument?: XMLBibliography["sourceDocument"];
  image?: XMLImage;
  publicationInfo?: {
    publishers?:
      | { publisher: Array<XMLLinkedPerson> }
      | { publishers: { person: Array<XMLLinkedPerson> } };
    startDate?: { month?: number; year?: number; day?: number };
  };
  entryInfo?: XMLBibliography["entryInfo"];
  citationDetails?: string;
  citationFormat?: XMLString | string;
  citationFormatSpan?: XMLString;
  referenceFormatDiv?: XMLString;
  source?: XMLLink | XMLDataItem;
  authors?: { person: Array<XMLLinkedPerson> };
  periods?: { period: Array<XMLLinkedPeriod> };
  properties?: { property: Array<XMLProperty> };
};

export type XMLLinkedConcept = XMLLinkedBaseItem & {
  image?: XMLImage;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedSpatialUnit = XMLLinkedBaseItem & {
  image?: XMLImage;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedPeriod = XMLLinkedBaseItem & {
  type?: string;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedPerson = XMLLinkedBaseItem & {
  type?: string;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedPropertyVariable = XMLLinkedBaseItem & {
  type?: string;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedPropertyValue = XMLLinkedBaseItem & {
  coordinates?: XMLCoordinates;
};

export type XMLLinkedResource = XMLLinkedBaseItem & {
  type?: string;
  date?: Date | XMLString;
  href?: string;
  fileFormat?: string;
  fileSize?: number;
  rend?: "inline";
  isPrimary?: boolean;
  height?: number;
  width?: number;
  image?: XMLImage;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedText = XMLLinkedBaseItem & {
  type?: string;
  text?: string;
  language?: string;
  image?: XMLImage;
  coordinates?: XMLCoordinates;
};

export type XMLLinkedDictionaryUnit = XMLLinkedBaseItem;

export type XMLLinkedDiscourseUnit = XMLLinkedBaseItem;

export type XMLLinkedEpigraphicUnit = XMLLinkedBaseItem;

export type XMLLinkedScriptUnit = XMLLinkedBaseItem & {
  reading?: Array<{ uuid?: string; type?: string; payload?: string }>;
};

export type XMLUnitItem = XMLBaseItem & {
  image?: XMLImage;
  coordinates?: XMLCoordinates;
  periods?: { period: Array<XMLPeriod> };
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
};

export type XMLDictionaryUnit = XMLUnitItem;

export type XMLDiscourseUnit = XMLUnitItem;

export type XMLEpigraphicUnit = XMLUnitItem;

export type XMLAllographStroke = {
  points?: string;
  stroke?: string;
  "stroke-width"?: string;
};

export type XMLAllograph = {
  identification?: Partial<XMLIdentification> & {
    fontURI?: string;
    fontIndex_decimal?: string;
  };
  notes?: { note: Array<XMLNote> };
  svg?: { polyline?: Array<XMLAllographStroke> };
};

export type XMLScriptUnit = XMLUnitItem & {
  allographs?: { allograph: Array<XMLAllograph> };
};

export type XMLInterpretation = {
  interpretationNo: number;
  date?: Date;
  interpreters?: { interpreter: Array<XMLPerson> };
  periods?: { period: Array<XMLPeriod> };
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
};

export type XMLConcept = XMLBaseItem & {
  status?: "live";
  image?: XMLImage;
  interpretations?: { interpretation: Array<XMLInterpretation> };
  interpretation?: Array<XMLInterpretation>;
  coordinates?: XMLCoordinates;
  properties?: { property: Array<XMLProperty> };
  concept?: Array<XMLConcept>;
};

export type XMLObservation = {
  observationNo: number;
  date?: Date;
  observers?: { observer: Array<XMLPerson> };
  periods?: { period: Array<XMLPeriod> };
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  downloadOptions?: XMLDownloadOptions;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
};

export type XMLSpatialUnit = XMLBaseItem & {
  image?: XMLImage;
  coordinates?: XMLCoordinates;
  mapData?: { geoJSON: { multiPolygon: { payload: string }; EPSG: number } };
  observations?: { observation: Array<XMLObservation> };
  observation?: Array<XMLObservation>;
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  spatialUnit?: Array<XMLSpatialUnit>;
};

export type XMLPeriod = XMLBaseItem & {
  type?: string;
  coordinates?: XMLCoordinates;
  links?: XMLDataItem;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  period?: Array<XMLPeriod>;
};

export type XMLPerson = XMLBaseItem &
  Partial<XMLContent> & {
    type?: string;
    image?: XMLImage;
    address?: {
      country?: XMLString | string;
      city?: XMLString | string;
      state?: XMLString | string;
      postalCode?: XMLString | string;
    };
    coordinates?: XMLCoordinates;
    periods?: { period: Array<XMLPeriod> };
    links?: XMLLink;
    reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
    notes?: { note: Array<XMLNote> };
    properties?: { property: Array<XMLProperty> };
    bibliographies?: { bibliography: Array<XMLBibliography> };
  };

export type XMLPropertyVariable = XMLBaseItem & {
  type?: string;
  derivation?: XMLPropertyDerivation;
  coordinates?: XMLCoordinates;
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  propertyValue?: Array<XMLPropertyValue>;
};

export type XMLPropertyValue = XMLBaseItem & {
  coordinates?: XMLCoordinates;
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  propertyVariable?: Array<XMLPropertyVariable>;
};

export type XMLItemView = { resource?: Array<XMLWebsiteResource> };

type XMLItemViews = { view?: XMLItemView; popupView?: XMLItemView };

export type XMLResource = XMLBaseItem & {
  lang?: string;
  type?: string;
  date?: Date | XMLString;
  href?: string;
  fileFormat?: string;
  fileSize?: number;
  rend?: "inline";
  height?: number;
  width?: number;
  image?: XMLImage;
  imagemap?: XMLImageMap;
  downloadOptions?: XMLDownloadOptions;
  document?: XMLContent;
  coordinates?: XMLCoordinates;
  periods?: { period: Array<XMLPeriod> };
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  resource?: Array<XMLResource>;
} & XMLItemViews;

export type XMLSection = {
  uuid: string;
  publicationDateTime?: Date;
  type: string;
  identification: XMLIdentification;
  project?: { identification: XMLIdentification };
};

export type XMLText = XMLBaseItem & {
  type?: string;
  text?: string;
  language?: string;
  image?: XMLImage;
  coordinates?: XMLCoordinates;
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  sections?:
    | XMLString
    | {
        translation?: Array<{ section: Array<XMLSection> }>;
        phonemic?: Array<{ section: Array<XMLSection> }>;
      };
  periods?: { period: Array<XMLPeriod> };
  creators?: { creator: Array<XMLPerson> };
  editions?: {
    edition?: Array<XMLPerson>;
    editor?: Array<XMLPerson>;
    publisher?: Array<XMLPerson>;
  };
} & XMLItemViews;

export type XMLHeading = {
  name: string;
  abbreviation?: string;
  heading?: Array<XMLHeading>;
} & (
  | { person?: Array<XMLPerson> }
  | { propertyVariable?: Array<XMLPropertyVariable> }
  | { variable?: Array<XMLPropertyVariable> }
  | { propertyValue?: Array<XMLPropertyValue> }
  | { resource?: Array<XMLResource | { resource: Array<XMLResource> }> }
  | { text?: Array<XMLText> }
  | { set?: Array<XMLSet> }
  | { dictionaryUnit?: Array<XMLDictionaryUnit> }
  | { discourseUnit?: Array<XMLDiscourseUnit> }
  | { epigraphicUnit?: Array<XMLEpigraphicUnit> }
  | { scriptUnit?: Array<XMLScriptUnit> }
);

export type XMLTree = XMLBaseItem & {
  type?: string;
  date?: Date | XMLString;
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  bibliographies?: { bibliography: Array<XMLBibliography> };
  items?: { heading?: Array<XMLHeading> } & Partial<{
    bibliography: Array<XMLBibliography>;
    concept: Array<XMLConcept>;
    spatialUnit: Array<XMLSpatialUnit>;
    period: Array<XMLPeriod>;
    person: Array<XMLPerson>;
    propertyVariable: Array<XMLPropertyVariable>;
    variable: Array<XMLPropertyVariable>;
    propertyValue: Array<XMLPropertyValue>;
    resource: Array<XMLResource | { resource: Array<XMLResource> }>;
    text: Array<XMLText>;
    set: Array<XMLSet>;
    dictionaryUnit: Array<XMLDictionaryUnit>;
    discourseUnit: Array<XMLDiscourseUnit>;
    epigraphicUnit: Array<XMLEpigraphicUnit>;
    scriptUnit: Array<XMLScriptUnit>;
  }>;
};

export type XMLWebsiteContextLevel = XMLString & {
  payload: string;
  dataType?: string;
};

export type XMLWebsiteContextItem = {
  identification: XMLIdentification;
  description?: XMLContent;
  levels?: { level: Array<XMLWebsiteContextLevel> };
};

export type XMLWebsiteFilterContextItem = XMLWebsiteContextItem & {
  filterType?: "property" | "coordinates" | "bibliography" | "period";
  filterOption?:
    | "inline-displayed"
    | "inline-sidebar-displayed-closed"
    | "inline-sidebar-displayed-open"
    | "sidebar-displayed-closed"
    | "sidebar-displayed-open"
    | "inline-sidebar-hidden";
  filterVariant?: "checkbox" | "chip" | "range" | "tile" | "toggle";
};

export type XMLWebsiteContext = { context: Array<XMLWebsiteContextItem> };

export type XMLWebsiteFilterContext = {
  context: Array<XMLWebsiteFilterContextItem>;
};

export type XMLWebsiteScope = {
  uuid: XMLString & { payload: string; type: string };
  identification: XMLIdentification;
};

export type XMLWebsiteOptions = {
  notes?: { note: Array<XMLNote> };
  scopes?: { scope: Array<XMLWebsiteScope> };
  flattenContexts?: Array<XMLWebsiteContext>;
  suppressContexts?: Array<XMLWebsiteContext>;
  filterContexts?: Array<XMLWebsiteFilterContext>;
  sortContexts?: Array<XMLWebsiteContext>;
  detailContexts?: Array<XMLWebsiteContext>;
  downloadContexts?: Array<XMLWebsiteContext>;
  labelContexts?: Array<XMLWebsiteContext>;
  prominentContexts?: Array<XMLWebsiteContext>;
};

export type XMLWebsiteStyle = XMLString & {
  variableUuid: string;
  valueUuid?: string;
  category?: string;
  lucideIcon?: string;
  payload: string;
} & Record<string, unknown>;

export type XMLWebsiteProperties = {
  property: Array<XMLSimplifiedProperty>;
  simplify?: boolean;
};

export type XMLWebsiteResourceGroup = { resource: Array<XMLWebsiteResource> };

export type XMLWebsiteSegment = {
  segments: { tree: Array<XMLWebsiteTree> };
  uuid: string;
  publicationDateTime?: Date;
};

export type XMLWebsiteResourceItem =
  | XMLWebsiteResource
  | XMLWebsiteResourceGroup
  | XMLWebsiteSegment;

export type XMLWebsiteResource = Omit<
  XMLResource,
  "properties" | "resource" | "view" | "popupView"
> & {
  format?: string;
  slug?: string;
  options?: XMLWebsiteOptions;
  properties?: XMLWebsiteProperties;
  resource?: Array<XMLWebsiteResourceItem>;
};

export type XMLWebsiteTree = Omit<XMLTree, "items" | "properties"> & {
  options?: XMLWebsiteOptions;
  styleOptions?: { style: Array<XMLWebsiteStyle> };
  properties?: XMLWebsiteProperties;
  items?: { resource?: Array<XMLWebsiteResourceItem> };
};

export type XMLSetStyle = Partial<XMLContent> & {
  date?: Date;
  authors?: { author: Array<XMLPerson> };
  properties?: { property: Array<XMLProperty> };
};

export type XMLSet = XMLBaseItem & {
  type?: string;
  suppressBlanks?: boolean;
  tabularStructure?: boolean;
  links?: XMLLink;
  reverseLinks?: XMLLink | XMLDataItem | Array<XMLLink | XMLDataItem>;
  notes?: { note: Array<XMLNote> };
  properties?: { property: Array<XMLProperty> };
  styles?: { style: Array<XMLSetStyle> };
  items?: {
    tree?: Array<XMLTree>;
    bibliography?: Array<XMLBibliography>;
    concept?: Array<XMLConcept>;
    spatialUnit?: Array<XMLSpatialUnit>;
    period?: Array<XMLPeriod>;
    person?: Array<XMLPerson>;
    propertyVariable?: Array<XMLPropertyVariable>;
    variable?: Array<XMLPropertyVariable>;
    propertyValue?: Array<XMLPropertyValue>;
    resource?: Array<XMLResource | { resource: Array<XMLResource> }>;
    text?: Array<XMLText>;
    set?: Array<XMLSet>;
    dictionaryUnit?: Array<XMLDictionaryUnit>;
    discourseUnit?: Array<XMLDiscourseUnit>;
    epigraphicUnit?: Array<XMLEpigraphicUnit>;
    scriptUnit?: Array<XMLScriptUnit>;
  };
};

export type XMLLink = {
  tree?: Array<XMLLinkedTree>;
  bibliography?: Array<XMLLinkedBibliography>;
  concept?: Array<XMLLinkedConcept>;
  spatialUnit?: Array<XMLLinkedSpatialUnit>;
  period?: Array<XMLLinkedPeriod>;
  person?: Array<XMLLinkedPerson>;
  propertyVariable?: Array<XMLLinkedPropertyVariable>;
  variable?: Array<XMLLinkedPropertyVariable>;
  propertyValue?: Array<XMLLinkedPropertyValue>;
  value?: Array<XMLLinkedPropertyValue>;
  resource?: Array<XMLLinkedResource>;
  text?: Array<XMLLinkedText>;
  set?: Array<XMLLinkedSet>;
  dictionaryUnit?: Array<XMLLinkedDictionaryUnit>;
  discourseUnit?: Array<XMLLinkedDiscourseUnit>;
  epigraphicUnit?: Array<XMLLinkedEpigraphicUnit>;
  scriptUnit?: Array<XMLLinkedScriptUnit>;
};

export type XMLDataItem =
  | { tree: Array<XMLTree> }
  | { bibliography: Array<XMLBibliography> }
  | { concept: Array<XMLConcept> }
  | { spatialUnit: Array<XMLSpatialUnit> }
  | { period: Array<XMLPeriod> }
  | { person: Array<XMLPerson> }
  | { propertyVariable: Array<XMLPropertyVariable> }
  | { variable: Array<XMLPropertyVariable> }
  | { propertyValue: Array<XMLPropertyValue> }
  | { value: Array<XMLPropertyValue> }
  | { resource: Array<XMLResource> }
  | { text: Array<XMLText> }
  | { set: Array<XMLSet> }
  | { dictionaryUnit: Array<XMLDictionaryUnit> }
  | { discourseUnit: Array<XMLDiscourseUnit> }
  | { epigraphicUnit: Array<XMLEpigraphicUnit> }
  | { scriptUnit: Array<XMLScriptUnit> };

export type XMLItemLinks = Partial<{
  payload: string;
  tree: Array<XMLTree>;
  bibliography: Array<XMLBibliography>;
  concept: Array<XMLConcept>;
  spatialUnit: Array<XMLSpatialUnit>;
  period: Array<XMLPeriod>;
  person: Array<XMLPerson>;
  propertyVariable: Array<XMLPropertyVariable>;
  variable: Array<XMLPropertyVariable>;
  propertyValue: Array<XMLPropertyValue>;
  value: Array<XMLPropertyValue>;
  resource: Array<XMLResource>;
  text: Array<XMLText>;
  set: Array<XMLSet>;
  dictionaryUnit: Array<XMLDictionaryUnit>;
  discourseUnit: Array<XMLDiscourseUnit>;
  epigraphicUnit: Array<XMLEpigraphicUnit>;
  scriptUnit: Array<XMLScriptUnit>;
}>;

export type XMLItemLinksData = {
  result: { ochre: { payload?: string; items?: XMLItemLinks } };
};

export type XMLGallery = {
  payload?: string;
  project: {
    uuid?: string;
    identification: XMLIdentification;
    dateFormat?: string;
    page?: "item" | "entry";
  };
  item: {
    uuid?: string;
    identification: XMLIdentification;
    category?: XMLItemCategory;
    type?: string;
    maxLength?: number;
  };
  resource?: Array<XMLResource>;
  maxLength: number;
};

export type XMLGalleryData = { result: { ochre: { gallery: XMLGallery } } };

export type XMLTreeIndexElementName = Exclude<XMLItemCategory, "tree">;

export type XMLTreeIndexEntry =
  | {
      kind: "heading";
      name: string;
      abbreviation?: string;
      indexEntry?: Array<XMLTreeIndexEntry>;
    }
  | {
      kind: "item";
      category: XMLTreeIndexElementName;
      uuid: string;
      type?: string;
      identification: XMLIdentification;
      description?: XMLContent | XMLString;
      indexEntry?: Array<XMLTreeIndexEntry>;
    };

export type XMLTreeIndexData = {
  result: {
    ochre: {
      treeIndex: {
        found: "true" | "false";
        indexEntry?: Array<XMLTreeIndexEntry>;
      };
    };
  };
};

export type XMLSetItems = XMLItemLinks & {
  totalCount: number;
  page: number;
  pageSize: number;
};

export type XMLSetItemsData = { result: { ochre: { items: XMLSetItems } } };

export type XMLItemLocation = {
  uuid: string;
  category: string;
  scopeUuid: string;
  publicationDateTime?: Date;
  identification: XMLIdentification;
  coordinates?: XMLCoordinates;
  mapData?: XMLSpatialUnit["mapData"];
  popupView?: XMLItemView;
  value?: Array<{ variable: string; uuid: string } & XMLContent>;
};

export type XMLItemLocationsData = {
  result: {
    ochre: {
      items: {
        totalCount: number;
        scope?: Array<{
          uuid: string;
          uuidBelongsTo: string;
          belongsTo: string;
          metadata: XMLMetadata;
        }>;
        itemLocation?: Array<XMLItemLocation>;
      };
    };
  };
};

export type XMLMapLayer = {
  uuid: string;
  category: string;
  type?: string;
  href?: string;
  WKID?: number;
  identification: XMLIdentification;
};

export type XMLMapSource = {
  uuid: string;
  category: string;
  WKID?: number;
  identification: XMLIdentification;
  mapLayer?: Array<XMLMapLayer>;
};

export type XMLMapSourcesData = {
  result: { ochre: { mapSources: { mapSource?: Array<XMLMapSource> } } };
};

export type XMLData = {
  result: {
    ochre: {
      uuid: string;
      belongsTo: string;
      uuidBelongsTo: string;
      publicationDateTime: Date;
      metadata: XMLMetadata;
      persistentUrl?: string;
    } & XMLDataItem;
  };
};

export type XMLWebsiteData = {
  result: {
    ochre: {
      uuid: string;
      belongsTo: string;
      uuidBelongsTo: string;
      publicationDateTime: Date;
      metadata: XMLMetadata;
      persistentUrl?: string;
      tree: Array<XMLWebsiteTree>;
      styleLabels?: { styleLabel?: Array<{ valueUuid: string } & XMLContent> };
    };
  };
};

export type XMLHeadingItemCategory = Exclude<
  XMLItemCategory,
  "tree" | "bibliography" | "spatialUnit" | "concept" | "period"
>;
