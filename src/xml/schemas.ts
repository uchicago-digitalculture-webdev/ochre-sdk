/* eslint-disable ts/no-use-before-define */
import * as v from "valibot";
import type * as XML from "#/xml/types.js";
import { readArrayProperty } from "#/reflection.js";
import { isPseudoUuid } from "#/schemas.js";
import { parseDateTime } from "#/xml/dates.js";

function getXMLStringPayload(value: string | XML.XMLString): string | null {
  return typeof value === "string" ? value : (value.payload ?? null);
}

function parseXMLDate(value: string | XML.XMLString): Date {
  return parseDateTime(getXMLStringPayload(value) ?? "");
}

function isXMLDate(value: string | XML.XMLString): boolean {
  return !Number.isNaN(parseXMLDate(value).getTime());
}

function isXMLNumber(value: string | XML.XMLString): boolean {
  const payload = getXMLStringPayload(value);
  return payload != null && !Number.isNaN(Number(payload));
}

function isOptionalXMLNumber(value: string | XML.XMLString): boolean {
  const payload = getXMLStringPayload(value);
  return payload == null || payload === "" || !Number.isNaN(Number(payload));
}

function parseXMLNumber(value: string | XML.XMLString): number {
  return Number(getXMLStringPayload(value));
}

function parseOptionalXMLNumber(
  value: string | XML.XMLString,
): number | undefined {
  const payload = getXMLStringPayload(value);
  return payload === "" || payload == null ? undefined : Number(payload);
}

const ITEM_CATEGORIES = [
  "tree",
  "bibliography",
  "spatialUnit",
  "concept",
  "period",
  "person",
  "propertyVariable",
  "variable",
  "propertyValue",
  "value",
  "resource",
  "text",
  "set",
  "dictionaryUnit",
  "discourseUnit",
  "epigraphicUnit",
  "scriptUnit",
] as const;

const XMLItemCategory = v.picklist(ITEM_CATEGORIES);

const XMLRichTextEnvelope = {
  links: v.optional(
    v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
  ),
  properties: v.optional(
    v.object({
      property: v.array(
        v.lazy((): v.GenericSchema<unknown, XML.XMLProperty> => XMLProperty),
        "XMLRichTextEnvelope: properties is array of XMLProperty",
      ),
    }),
  ),
  annotation: v.optional(
    v.string("XMLRichTextEnvelope: annotation is string and optional"),
  ),
};

/**
The entries every string-like OCHRE element carries

Spread rather than re-listed by the shapes that embed a string envelope, so
a shape cannot declare the envelope in its type and forget to validate it.
*/
const XMLStringEntries = {
  payload: v.optional(v.string("XMLString: payload is string and optional")),
  rend: v.optional(v.string("XMLString: rend is string and optional")),
  whitespace: v.optional(
    v.string("XMLString: whitespace is string and optional"),
  ),
  ...XMLRichTextEnvelope,
  string: v.optional(
    v.array(
      v.lazy((): v.GenericSchema<unknown, XML.XMLString> => XMLString),
      "XMLString: string is array of XMLString",
    ),
  ),
};

const XMLString = v.object(XMLStringEntries, "XMLString: Shape error");

const XMLContent = v.object(
  {
    content: v.array(
      v.object({
        string: v.array(XMLString),
        title: v.optional(v.string("XMLContent: title is string and optional")),
        lang: v.string("XMLContent: lang is string and required"),
        ...XMLRichTextEnvelope,
      }),
      "XMLContent: content is array of object with string, title, and lang",
    ),
  },
  "XMLContent: Shape error",
);

const XMLOptionalContent = v.optional(
  v.pipe(
    v.union(
      [
        XMLContent,
        v.object(
          {
            payload: v.literal(
              "",
              "XMLOptionalContent: payload is an empty string",
            ),
          },
          "XMLOptionalContent: empty element is object with empty payload",
        ),
      ],
      "XMLOptionalContent: content is XMLContent or an empty element",
    ),
    v.transform((content) => ("content" in content ? content : undefined)),
  ),
);

const XMLNumber = v.pipe(
  v.union([v.string("XMLNumber: string is string and required"), XMLString]),
  v.check(isXMLNumber, "XMLNumber: string is not a number"),
  v.transform(parseXMLNumber),
);

const XMLOptionalNumber = v.optional(
  v.pipe(
    v.union([v.string("XMLNumber: string is string and required"), XMLString]),
    v.check(isOptionalXMLNumber, "XMLNumber: string is not a number"),
    v.transform(parseOptionalXMLNumber),
  ),
);

const XMLBoolean = v.pipe(
  v.union([v.string("XMLBoolean: string is string and required"), XMLString]),
  v.check((value) => {
    const payload = getXMLStringPayload(value);
    return payload === "true" || payload === "false";
  }, "XMLBoolean: string is not a boolean"),
  v.transform((value) => getXMLStringPayload(value) === "true"),
);

// Custom datetime validation for ISO strings and OCHRE's "YYYY-MM-DD HH:mm:ss".
function customDateTime(message?: string): v.GenericSchema<unknown, Date> {
  return v.pipe(
    v.union([v.string(message), XMLString]),
    v.check(
      isXMLDate,
      message ??
        "Invalid datetime format. Expected ISO date/time or YYYY-MM-DD HH:mm:ss",
    ),
    v.transform(parseXMLDate),
  );
}

const XMLIdentification = v.object(
  {
    label: v.union([XMLContent, XMLString]),
    abbreviation: v.optional(v.union([XMLContent, XMLString])),
    code: v.optional(
      v.union([
        XMLString,
        v.string("XMLIdentification: code is string and optional"),
      ]),
    ),
    email: v.optional(
      v.union([
        XMLString,
        v.string("XMLIdentification: email is string and optional"),
      ]),
    ),
    website: v.optional(
      v.union([
        XMLString,
        v.string("XMLIdentification: website is string and optional"),
      ]),
    ),
  },
  "XMLIdentification: Shape error",
);

const XMLMetadata = v.object({
  dataset: XMLString,
  description: XMLString,
  publisher: v.union([XMLString, v.array(XMLString)]),
  identifier: XMLString,
  language: v.optional(
    v.array(
      v.object(
        {
          payload: v.string("XMLMetadata: language is string and required"),
          default: v.optional(
            v.literal("true", "XMLMetadata: default is true"),
          ),
        },
        "XMLMetadata: language is array of object with payload and default",
      ),
      "XMLMetadata: language is array of object with payload and default",
    ),
  ),
  project: v.optional(
    v.object(
      {
        uuid: v.optional(
          v.pipe(
            v.string("XMLMetadata: uuid is string and optional"),
            v.check(
              isPseudoUuid,
              "XMLMetadata: uuid is not a valid pseudo-UUID",
            ),
          ),
        ),
        identification: XMLIdentification,
        dateFormat: v.optional(
          v.string("XMLMetadata: dateFormat is string and optional"),
        ),
        page: v.optional(
          v.picklist(
            ["item", "entry"],
            "XMLMetadata: page is item or entry and optional",
          ),
        ),
      },
      "XMLMetadata: project is object with uuid and identification",
    ),
  ),
  collection: v.optional(
    v.object(
      {
        uuid: v.pipe(
          v.string("XMLMetadata: uuid is string and required"),
          v.check(isPseudoUuid, "XMLMetadata: uuid is not a valid pseudo-UUID"),
        ),
        identification: XMLIdentification,
        page: v.picklist(
          ["item", "entry"],
          "XMLMetadata: page is item or entry",
        ),
      },
      "XMLMetadata: collection is object with uuid, identification, and page",
    ),
  ),
  publication: v.optional(
    v.object(
      {
        uuid: v.pipe(
          v.string("XMLMetadata: uuid is string and required"),
          v.check(isPseudoUuid, "XMLMetadata: uuid is not a valid pseudo-UUID"),
        ),
        identification: XMLIdentification,
        page: v.picklist(
          ["item", "entry"],
          "XMLMetadata: page is item or entry and required",
        ),
      },
      "XMLMetadata: publication is object with uuid, identification, and page",
    ),
  ),
  item: v.optional(
    v.object(
      {
        uuid: v.optional(
          v.pipe(
            v.string("XMLMetadata: uuid is string and optional"),
            v.check(
              isPseudoUuid,
              "XMLMetadata: uuid is not a valid pseudo-UUID",
            ),
          ),
        ),
        identification: XMLIdentification,
        category: XMLItemCategory,
        type: v.string("XMLMetadata: type is string and required"),
        maxLength: XMLOptionalNumber,
      },
      "XMLMetadata: item is object with identification, category, type, and maxLength",
    ),
  ),
});

const XMLLicense = v.object(
  {
    ...XMLStringEntries,
    payload: v.string("XMLLicense: payload is string and required"),
    target: v.optional(
      v.pipe(
        v.string("XMLLicense: target is string and optional"),
        v.url("XMLLicense: target is not a valid URL"),
      ),
    ),
  },
  "XMLLicense: Shape error",
);

const XMLContextValue = v.object(
  {
    uuid: v.optional(
      v.pipe(
        v.string("XMLContextValue: uuid is string and optional"),
        v.check(
          isPseudoUuid,
          "XMLContextValue: uuid is not a valid pseudo-UUID",
        ),
      ),
    ),
    publicationDateTime: v.optional(
      customDateTime(
        "XMLContextValue: publicationDateTime is not a valid datetime",
      ),
    ),
    n: XMLNumber,
    payload: v.string("XMLContextValue: payload is string and required"),
  },
  "XMLContextValue: Shape error",
);

const XMLContextItem = v.objectWithRest(
  {
    project: XMLContextValue,
    tree: v.array(XMLContextValue),
    displayPath: v.string("XMLContextItem: displayPath is string and required"),
  },
  v.array(XMLContextValue),
  "XMLContextItem: Shape error",
);

const XMLEmptyContext = v.object(
  { payload: v.string("XMLEmptyContext: payload is string and required") },
  "XMLEmptyContext: Shape error",
);

const XMLContextGroup = v.object(
  {
    context: v.array(
      v.union([XMLContextItem, XMLEmptyContext]),
      "XMLContextGroup: context is array of XMLContextItem or XMLEmptyContext",
    ),
    displayPath: v.string(
      "XMLContextGroup: displayPath is string and required",
    ),
  },
  "XMLContextGroup: Shape error",
);

const XMLContext = v.array(
  v.union(
    [XMLContextGroup, XMLEmptyContext],
    "XMLContext: item is XMLContextGroup or XMLEmptyContext",
  ),
);

const XMLPartialDates = v.object(
  {
    year: v.optional(v.string("XMLPartialDates: year is string and optional")),
    month: v.optional(
      v.string("XMLPartialDates: month is string and optional"),
    ),
    day: v.optional(v.string("XMLPartialDates: day is string and optional")),
    endYear: v.optional(
      v.string("XMLPartialDates: endYear is string and optional"),
    ),
    endMonth: v.optional(
      v.string("XMLPartialDates: endMonth is string and optional"),
    ),
    endDay: v.optional(
      v.string("XMLPartialDates: endDay is string and optional"),
    ),
    payload: v.optional(
      v.string("XMLPartialDates: payload is string and optional"),
    ),
  },
  "XMLPartialDates: Shape error",
);

const XMLEvent = v.object(
  {
    dateTime: v.optional(
      customDateTime("XMLEvent: dateTime is not a valid datetime"),
    ),
    endDateTime: v.optional(
      customDateTime("XMLEvent: endDateTime is not a valid datetime"),
    ),
    partialDates: v.optional(XMLPartialDates),
    agent: v.optional(
      v.object(
        {
          ...XMLContent.entries,
          uuid: v.pipe(
            v.string("XMLEvent: uuid is string and required"),
            v.check(isPseudoUuid, "XMLEvent: uuid is not a valid pseudo-UUID"),
          ),
          publicationDateTime: v.optional(
            customDateTime(
              "XMLEvent: publicationDateTime is not a valid datetime",
            ),
          ),
        },
        "XMLEvent: agent is object with uuid and payload",
      ),
    ),
    location: v.optional(
      v.object(
        {
          ...XMLContent.entries,
          uuid: v.pipe(
            v.string("XMLEvent: uuid is string and required"),
            v.check(isPseudoUuid, "XMLEvent: uuid is not a valid pseudo-UUID"),
          ),
          publicationDateTime: v.optional(
            customDateTime(
              "XMLEvent: publicationDateTime is not a valid datetime",
            ),
          ),
        },
        "XMLEvent: location is object with uuid",
      ),
    ),
    comment: XMLOptionalContent,
    label: XMLContent,
    other: v.optional(
      v.object(
        {
          ...XMLContent.entries,
          uuid: v.optional(
            v.pipe(
              v.string("XMLEvent: uuid is string and optional"),
              v.check(
                isPseudoUuid,
                "XMLEvent: uuid is not a valid pseudo-UUID",
              ),
            ),
          ),
          category: v.optional(XMLItemCategory),
          publicationDateTime: v.optional(
            customDateTime(
              "XMLEvent: publicationDateTime is not a valid datetime",
            ),
          ),
        },
        "XMLEvent: other is object",
      ),
    ),
    period: v.optional(
      v.object(
        {
          ...XMLContent.entries,
          uuid: v.pipe(
            v.string("XMLEvent: uuid is string and required"),
            v.check(isPseudoUuid, "XMLEvent: uuid is not a valid pseudo-UUID"),
          ),
          rawValue: v.optional(
            v.string("XMLEvent: rawValue is string and optional"),
          ),
          publicationDateTime: v.optional(
            customDateTime(
              "XMLEvent: publicationDateTime is not a valid datetime",
            ),
          ),
        },
        "XMLEvent: period is object with uuid",
      ),
    ),
  },
  "XMLEvent: Shape error",
);

const XMLCoordinatesSourceLabel = v.object(
  {
    ...XMLContent.entries,
    uuid: v.pipe(
      v.string("XMLCoordinatesSource: uuid is string and required"),
      v.check(isPseudoUuid, "XMLCoordinatesSource: uuid is not a valid UUID"),
    ),
  },
  "XMLCoordinatesSource: Shape error",
);

const XMLCoordinatesSourceValue = v.intersect([
  v.union([XMLContent, XMLString]),
  v.object({
    uuid: v.optional(
      v.pipe(
        v.string("XMLCoordinatesSource: uuid is string and optional"),
        v.check(isPseudoUuid, "XMLCoordinatesSource: uuid is not a valid UUID"),
      ),
    ),
  }),
]);

const XMLCoordinatesSource = v.variant("context", [
  v.object(
    {
      context: v.literal("self", "XMLCoordinatesSource: context is self"),
      label: XMLCoordinatesSourceLabel,
    },
    "XMLCoordinatesSource: Shape error",
  ),
  v.object(
    {
      context: v.literal("related", "XMLCoordinatesSource: context is related"),
      label: XMLCoordinatesSourceLabel,
      value: v.array(XMLCoordinatesSourceValue),
    },
    "XMLCoordinatesSource: Shape error",
  ),
  v.object(
    {
      context: v.literal(
        "inherited",
        "XMLCoordinatesSource: context is inherited",
      ),
      label: XMLCoordinatesSourceLabel,
      value: v.optional(v.array(XMLCoordinatesSourceValue)),
      item: v.optional(
        v.object(
          {
            uuid: v.optional(
              v.pipe(
                v.string("XMLCoordinatesSource: uuid is string and optional"),
                v.check(
                  isPseudoUuid,
                  "XMLCoordinatesSource: uuid is not a valid UUID",
                ),
              ),
            ),
            label: XMLCoordinatesSourceValue,
          },
          "XMLCoordinatesSource: Shape error",
        ),
      ),
    },
    "XMLCoordinatesSource: Shape error",
  ),
]);

const XMLCoordinate = v.variant(
  "type",
  [
    v.object(
      {
        type: v.literal("point", "XMLCoordinates: type is point"),
        latitude: XMLNumber,
        longitude: XMLNumber,
        altitude: XMLOptionalNumber,
        WKID: XMLOptionalNumber,
        rawValue: v.optional(
          v.string("XMLCoordinates: rawValue is string and optional"),
        ),
        source: v.optional(XMLCoordinatesSource),
      },
      "XMLCoordinates: Shape error",
    ),
    v.object(
      {
        type: v.literal("plane", "XMLCoordinates: type is plane"),
        minimum: v.object(
          { latitude: XMLNumber, longitude: XMLNumber },
          "XMLCoordinates: minimum is object with latitude and longitude",
        ),
        maximum: v.object(
          { latitude: XMLNumber, longitude: XMLNumber },
          "XMLCoordinates: maximum is object with latitude and longitude",
        ),
        source: v.optional(XMLCoordinatesSource),
      },
      "XMLCoordinates: Shape error",
    ),
  ],
  "XMLCoordinates: Shape error",
);

const XMLCoordinates = v.object(
  { coord: v.array(XMLCoordinate) },
  "XMLCoordinates: Shape error",
);

const XMLMapData = v.optional(
  v.object(
    {
      geoJSON: v.object({
        multiPolygon: v.object({
          payload: v.string("XMLMapData: multiPolygon is string and required"),
        }),
        EPSG: XMLNumber,
      }),
    },
    "XMLMapData: mapData is object with geoJSON",
  ),
);

const XMLImage = v.object(
  {
    publicationDateTime: v.optional(
      customDateTime("XMLImage: publicationDateTime is not a valid datetime"),
    ),
    identification: v.optional(XMLIdentification),
    href: v.optional(
      v.pipe(
        v.string("XMLImage: href is string and optional"),
        v.url("XMLImage: href is not a valid URL"),
      ),
    ),
    htmlImgSrcPrefix: v.optional(
      v.string("XMLImage: htmlImgSrcPrefix is string and optional"),
    ),
    height: XMLOptionalNumber,
    width: XMLOptionalNumber,
    fileSize: XMLOptionalNumber,
    payload: v.optional(v.string("XMLImage: payload is string and optional")),
  },
  "XMLImage: Shape error",
);

const XMLDownloadOptions = v.object(
  {
    option: v.array(
      v.object(
        {
          type: v.picklist(
            ["highQuality", "iiifManifest", "document", "ocr", "mets", "alto"],
            "XMLDownloadOptions: type is highQuality, iiifManifest, document, ocr, mets, or alto",
          ),
          href: v.pipe(
            v.string("XMLDownloadOptions: href is string and required"),
            v.url("XMLDownloadOptions: href is not a valid URL"),
          ),
          fileFormat: v.string(
            "XMLDownloadOptions: fileFormat is string and required",
          ),
          fileSize: XMLOptionalNumber,
        },
        "XMLDownloadOptions: option is object with type, href, fileFormat, and optional fileSize",
      ),
    ),
  },
  "XMLDownloadOptions: Shape error",
);

const XMLImageMapArea = v.object(
  {
    uuid: v.pipe(
      v.string("XMLImageMapArea: uuid is string and required"),
      v.check(isPseudoUuid, "XMLImageMapArea: uuid is not a valid pseudo-UUID"),
    ),
    publicationDateTime: v.optional(
      customDateTime(
        "XMLImageMapArea: publicationDateTime is not a valid datetime",
      ),
    ),
    type: v.string("XMLImageMapArea: type is string and required"),
    title: v.string("XMLImageMapArea: title is string and required"),
    slug: v.optional(v.string("XMLImageMapArea: slug is string and optional")),
    shape: v.picklist(
      ["rect", "circle", "poly", "point"],
      "XMLImageMapArea: shape is rect, circle, poly, or point",
    ),
    coords: v.string("XMLImageMapArea: coords is string and required"),
  },
  "XMLImageMapArea: Shape error",
);

const XMLImageMap = v.object(
  {
    area: v.array(
      XMLImageMapArea,
      "XMLImageMap: area is array of XMLImageMapArea",
    ),
    width: XMLNumber,
    height: XMLNumber,
  },
  "XMLImageMap: Shape error",
);

const XMLNote = v.object(
  {
    ...XMLStringEntries,
    content: v.optional(XMLContent.entries.content),
    noteNo: XMLOptionalNumber,
    title: v.optional(v.string("XMLNote: title is string and optional")),
    date: v.optional(customDateTime("XMLNote: date is not a valid datetime")),
    authors: v.optional(
      v.object(
        {
          author: v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
          ),
        },
        "XMLNote: authors is object with author array of XMLPerson",
      ),
    ),
  },
  "XMLNote: Shape error",
);

const XMLPropertyRelation = v.picklist([
  "related",
  "inverse",
] as const satisfies ReadonlyArray<XML.XMLPropertyRelation>);

const XMLPropertyDerivation = v.picklist([
  "aggregation",
  "calculation",
  "concatenation",
  "conversion",
  "count",
  "definition",
  "geolocation",
  "maximum",
  "minimum",
  "selection",
  "semanticWeb",
  "substitution",
] as const satisfies ReadonlyArray<XML.XMLPropertyDerivation>);

const XMLProperty: v.GenericSchema<unknown, XML.XMLProperty> = v.lazy(() =>
  v.object(
    {
      label: v.intersect([
        v.union([XMLContent, XMLString]),
        v.object(
          {
            uuid: v.union(
              [
                v.literal(""),
                v.pipe(
                  v.string("XMLProperty: uuid is string and required"),
                  v.check(
                    isPseudoUuid,
                    "XMLProperty: uuid is not a valid pseudo-UUID",
                  ),
                ),
              ],
              "XMLProperty: uuid is string and required",
            ),
            publicationDateTime: v.optional(
              customDateTime(
                "XMLProperty: publicationDateTime is not a valid datetime",
              ),
            ),
            relation: v.optional(XMLPropertyRelation),
          },
          "XMLProperty: label is object with uuid",
        ),
      ]),
      value: v.optional(
        v.array(
          v.object({
            ...v.partial(XMLContent).entries,
            i: XMLOptionalNumber,
            inherited: v.optional(XMLBoolean),
            uuid: v.optional(
              v.union([
                v.literal(""),
                v.pipe(
                  v.string("XMLProperty: uuid is string and optional"),
                  v.check(
                    isPseudoUuid,
                    "XMLProperty: uuid is not a valid pseudo-UUID",
                  ),
                ),
              ]),
            ),
            publicationDateTime: v.optional(
              customDateTime(
                "XMLProperty: publicationDateTime is not a valid datetime",
              ),
            ),
            dataType: v.optional(
              v.string("XMLProperty: dataType is string and optional"),
            ),
            category: v.optional(
              v.string("XMLProperty: category is string and optional"),
            ),
            type: v.optional(
              v.string("XMLProperty: type is string and optional"),
            ),
            slug: v.optional(
              v.string("XMLProperty: slug is string and optional"),
            ),
            unit: v.optional(
              v.string("XMLProperty: unit is string and optional"),
            ),
            height: XMLOptionalNumber,
            width: XMLOptionalNumber,
            fileSize: XMLOptionalNumber,
            rawValue: v.optional(
              v.string("XMLProperty: rawValue is string and optional"),
            ),
            isUncertain: v.optional(
              v.literal("true", "XMLProperty: isUncertain is true"),
            ),
            derivation: v.optional(XMLPropertyDerivation),
            href: v.optional(
              v.string("XMLProperty: href is string and optional"),
            ),
            payload: v.optional(
              v.string("XMLProperty: payload is string and optional"),
            ),
          }),
          "XMLProperty: value is array of objects with payload",
        ),
      ),
      comment: XMLOptionalContent,
      styleProperties: v.optional(
        v.object(
          {
            payload: v.string(
              "XMLProperty: styleProperties payload is string and required",
            ),
          },
          "XMLProperty: styleProperties is object with payload",
        ),
      ),
      property: v.optional(
        v.array(XMLProperty, "XMLProperty: property is array of XMLProperty"),
      ),
    },
    "XMLProperty: Shape error",
  ),
);

/**
The raw shape of a simplified property

Identical to {@link XMLProperty}: OCHRE serves one shape, and the
"simplified" distinction is a parsing choice, not a wire-format one. The
parser decides whether a label becomes a multilingual string or a plain
string; nothing about the XML differs.
*/
const XMLSimplifiedProperty = XMLProperty;

const XMLBaseItem = v.object(
  {
    uuid: v.pipe(
      v.string("XMLBaseItem: uuid is string and required"),
      v.check(isPseudoUuid, "XMLBaseItem: uuid is not a valid pseudo-UUID"),
    ),
    publicationDateTime: v.optional(
      customDateTime(
        "XMLBaseItem: publicationDateTime is not a valid datetime",
      ),
    ),
    date: v.optional(v.union([customDateTime(), XMLString])),
    availability: v.optional(v.object({ license: XMLLicense })),
    copyright: v.optional(v.union([XMLContent, XMLString])),
    watermark: v.optional(v.union([XMLContent, XMLString])),
    // OCHRE serves items that carry no label at all, so an absent
    // identification is data rather than a malformed payload. Defaulting it
    // here rather than widening the type keeps every reader unchanged: an
    // empty content array parses to an empty label.
    identification: v.optional(XMLIdentification, { label: { content: [] } }),
    context: v.optional(XMLContext),
    creators: v.optional(
      v.object(
        {
          creator: v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
          ),
        },
        "XMLBaseItem: creators is object with creator array of XMLPerson",
      ),
    ),
    description: XMLOptionalContent,
    events: v.optional(
      v.object(
        { event: v.array(XMLEvent) },
        "XMLBaseItem: events is object with event array of XMLEvent",
      ),
    ),
  },
  "XMLBaseItem: Shape error",
);

const XMLLinkedBaseItem = v.object(
  {
    ...v.partial(XMLBaseItem).entries,
    uuid: v.pipe(
      v.string("XMLLinkedBaseItem: uuid is string and required"),
      v.check(
        isPseudoUuid,
        "XMLLinkedBaseItem: uuid is not a valid pseudo-UUID",
      ),
    ),
  },
  "XMLLinkedBaseItem: Shape error",
);

const XMLLinkedTree = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(v.string("XMLLinkedTree: type is string and optional")),
  },
  "XMLLinkedTree: Shape error",
);

const XMLLinkedSet = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(v.string("XMLLinkedSet: type is string and optional")),
  },
  "XMLLinkedSet: Shape error",
);

const XMLLinkedConcept = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    image: v.optional(XMLImage),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedConcept: Shape error",
);

const XMLLinkedSpatialUnit = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    image: v.optional(XMLImage),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedSpatialUnit: Shape error",
);

const XMLLinkedPeriod = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(v.string("XMLLinkedPeriod: type is string and optional")),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedPeriod: Shape error",
);

const XMLLinkedPerson = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(v.string("XMLLinkedPerson: type is string and optional")),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedPerson: Shape error",
);

const XMLLinkedPropertyVariable = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(
      v.string("XMLLinkedPropertyVariable: type is string and optional"),
    ),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedPropertyVariable: Shape error",
);

const XMLLinkedPropertyValue = v.object(
  { ...XMLLinkedBaseItem.entries, coordinates: v.optional(XMLCoordinates) },
  "XMLLinkedPropertyValue: Shape error",
);

const XMLLinkedResource = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(
      v.string("XMLLinkedResource: type is string and optional"),
    ),
    date: v.optional(
      v.union([
        customDateTime("XMLLinkedResource: date is not a valid datetime"),
        XMLString,
      ]),
    ),
    href: v.optional(
      v.string("XMLLinkedResource: href is string and optional"),
    ),
    fileFormat: v.optional(
      v.string("XMLLinkedResource: fileFormat is string and optional"),
    ),
    fileSize: XMLOptionalNumber,
    rend: v.optional(v.literal("inline", "XMLLinkedResource: rend is inline")),
    isPrimary: v.optional(XMLBoolean),
    height: XMLOptionalNumber,
    width: XMLOptionalNumber,
    image: v.optional(XMLImage),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedResource: Shape error",
);

const XMLLinkedText = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(v.string("XMLLinkedText: type is string and optional")),
    text: v.optional(v.string("XMLLinkedText: text is string and optional")),
    language: v.optional(
      v.string("XMLLinkedText: language is string and optional"),
    ),
    image: v.optional(XMLImage),
    coordinates: v.optional(XMLCoordinates),
  },
  "XMLLinkedText: Shape error",
);

const XMLLinkedDictionaryUnit = v.object(
  { ...XMLLinkedBaseItem.entries },
  "XMLLinkedDictionaryUnit: Shape error",
);

const XMLLinkedDiscourseUnit = v.object(
  { ...XMLLinkedBaseItem.entries },
  "XMLLinkedDiscourseUnit: Shape error",
);

const XMLLinkedEpigraphicUnit = v.object(
  { ...XMLLinkedBaseItem.entries },
  "XMLLinkedEpigraphicUnit: Shape error",
);

const XMLLinkedScriptUnit = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    reading: v.optional(
      v.array(
        v.object(
          {
            uuid: v.optional(
              v.string(
                "XMLLinkedScriptUnit: reading uuid is string and optional",
              ),
            ),
            type: v.optional(
              v.string(
                "XMLLinkedScriptUnit: reading type is string and optional",
              ),
            ),
            payload: v.optional(
              v.string(
                "XMLLinkedScriptUnit: reading payload is string and optional",
              ),
            ),
          },
          "XMLLinkedScriptUnit: reading shape error",
        ),
      ),
    ),
  },
  "XMLLinkedScriptUnit: Shape error",
);

const XMLLinkedBibliography = v.object(
  {
    ...XMLLinkedBaseItem.entries,
    type: v.optional(
      v.string("XMLLinkedBibliography: type is string and optional"),
    ),
    zoteroId: v.optional(
      v.string("XMLLinkedBibliography: zoteroId is string and optional"),
    ),
    sourceDocument: v.optional(
      v.object(
        {
          uuid: v.pipe(
            v.string("XMLLinkedBibliography: uuid is string and required"),
            v.check(
              isPseudoUuid,
              "XMLLinkedBibliography: uuid is not a valid pseudo-UUID",
            ),
          ),
          payload: v.string(
            "XMLLinkedBibliography: payload is string and required",
          ),
          href: v.optional(
            v.string("XMLLinkedBibliography: href is string and optional"),
          ),
          publicationDateTime: v.optional(
            customDateTime(
              "XMLLinkedBibliography: publicationDateTime is not a valid datetime",
            ),
          ),
        },
        "XMLLinkedBibliography: sourceDocument is object with uuid and payload",
      ),
    ),
    image: v.optional(XMLImage),
    publicationInfo: v.optional(
      v.object(
        {
          publishers: v.optional(
            v.union([
              v.object({
                publisher: v.array(
                  v.lazy(
                    (): v.GenericSchema<unknown, XML.XMLLinkedPerson> =>
                      XMLLinkedPerson,
                  ),
                ),
              }),
              v.object({
                publishers: v.object({
                  person: v.array(
                    v.lazy(
                      (): v.GenericSchema<unknown, XML.XMLLinkedPerson> =>
                        XMLLinkedPerson,
                    ),
                  ),
                }),
              }),
            ]),
          ),
          startDate: v.optional(
            v.object({
              month: XMLOptionalNumber,
              year: XMLOptionalNumber,
              day: XMLOptionalNumber,
            }),
          ),
        },
        "XMLLinkedBibliography: publicationInfo is object with publishers and startDate",
      ),
    ),
    entryInfo: v.optional(
      v.object(
        {
          payload: v.optional(
            v.string("XMLLinkedBibliography: payload is string and optional"),
          ),
          startIssue: v.optional(
            v.string(
              "XMLLinkedBibliography: startIssue is string and optional",
            ),
          ),
          startVolume: v.optional(
            v.string(
              "XMLLinkedBibliography: startVolume is string and optional",
            ),
          ),
          startPage: v.optional(
            v.string("XMLLinkedBibliography: startPage is string and optional"),
          ),
          endPage: v.optional(
            v.string("XMLLinkedBibliography: endPage is string and optional"),
          ),
        },
        "XMLLinkedBibliography: entryInfo is object",
      ),
    ),
    citationDetails: v.optional(
      v.string("XMLLinkedBibliography: citationDetails is string and optional"),
    ),
    citationFormat: v.optional(v.union([XMLString, v.string()])),
    citationFormatSpan: v.optional(XMLString),
    referenceFormatDiv: v.optional(XMLString),
    source: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
      ]),
    ),
    authors: v.optional(
      v.object({
        person: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLLinkedPerson> =>
              XMLLinkedPerson,
          ),
        ),
      }),
    ),
    periods: v.optional(
      v.object({
        period: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLLinkedPeriod> =>
              XMLLinkedPeriod,
          ),
        ),
      }),
    ),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
  },
  "XMLLinkedBibliography: Shape error",
);

const XMLHeading = v.intersect([
  v.object(
    {
      name: v.string("XMLHeading: name is string and required"),
      abbreviation: v.optional(
        v.string("XMLHeading: abbreviation is string and optional"),
      ),
      heading: v.optional(
        v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLHeading> => XMLHeading),
        ),
      ),
    },
    "XMLHeading: Shape error",
  ),
  v.union([
    v.optional(
      v.object({
        person: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
        ),
      }),
    ),
    v.optional(
      v.object({
        propertyVariable: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
              XMLPropertyVariable,
          ),
        ),
      }),
    ),
    v.optional(
      v.object({
        variable: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
              XMLPropertyVariable,
          ),
        ),
      }),
    ),
    v.optional(
      v.object({
        propertyValue: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLPropertyValue> =>
              XMLPropertyValue,
          ),
        ),
      }),
    ),
    v.optional(
      v.object({
        resource: v.array(
          v.union([
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLResource> => XMLResource,
            ),
            v.object({
              resource: v.array(
                v.lazy(
                  (): v.GenericSchema<unknown, XML.XMLResource> => XMLResource,
                ),
              ),
            }),
          ]),
        ),
      }),
    ),
    v.optional(
      v.object({
        text: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLText> => XMLText),
        ),
      }),
    ),
    v.optional(
      v.object({
        set: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLSet> => XMLSet),
        ),
      }),
    ),
    v.optional(
      v.object({
        dictionaryUnit: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLDictionaryUnit> =>
              XMLDictionaryUnit,
          ),
        ),
      }),
    ),
    v.optional(
      v.object({
        discourseUnit: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLDiscourseUnit> =>
              XMLDiscourseUnit,
          ),
        ),
      }),
    ),
    v.optional(
      v.object({
        epigraphicUnit: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLEpigraphicUnit> =>
              XMLEpigraphicUnit,
          ),
        ),
      }),
    ),
    v.optional(
      v.object({
        scriptUnit: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLScriptUnit> => XMLScriptUnit,
          ),
        ),
      }),
    ),
    // A heading that carries no items at all: last so a heading that does
    // carry them matches its own branch first.
    v.object({}),
  ]),
]);

const XMLTree = v.object(
  {
    ...XMLBaseItem.entries,
    type: v.optional(v.string("XMLTree: type is string and optional")),
    date: v.optional(
      v.union([
        customDateTime("XMLTree: date is not a valid datetime"),
        XMLString,
      ]),
    ),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({
        bibliography: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLBibliography> =>
              XMLBibliography,
          ),
        ),
      }),
    ),
    items: v.optional(
      v.object({
        heading: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLHeading> => XMLHeading),
          ),
        ),
        bibliography: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLBibliography> =>
                XMLBibliography,
            ),
          ),
        ),
        concept: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLConcept> => XMLConcept),
          ),
        ),
        spatialUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLSpatialUnit> =>
                XMLSpatialUnit,
            ),
          ),
        ),
        period: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPeriod> => XMLPeriod),
          ),
        ),
        person: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
          ),
        ),
        propertyVariable: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
                XMLPropertyVariable,
            ),
          ),
        ),
        variable: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
                XMLPropertyVariable,
            ),
          ),
        ),
        propertyValue: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLPropertyValue> =>
                XMLPropertyValue,
            ),
          ),
        ),
        resource: v.optional(
          v.array(
            v.union([
              v.lazy(
                (): v.GenericSchema<unknown, XML.XMLResource> => XMLResource,
              ),
              v.object({
                resource: v.array(
                  v.lazy(
                    (): v.GenericSchema<unknown, XML.XMLResource> =>
                      XMLResource,
                  ),
                ),
              }),
            ]),
          ),
        ),
        text: v.optional(
          v.array(v.lazy((): v.GenericSchema<unknown, XML.XMLText> => XMLText)),
        ),
        set: v.optional(
          v.array(v.lazy((): v.GenericSchema<unknown, XML.XMLSet> => XMLSet)),
        ),
        dictionaryUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDictionaryUnit> =>
                XMLDictionaryUnit,
            ),
          ),
        ),
        discourseUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDiscourseUnit> =>
                XMLDiscourseUnit,
            ),
          ),
        ),
        epigraphicUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLEpigraphicUnit> =>
                XMLEpigraphicUnit,
            ),
          ),
        ),
        scriptUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLScriptUnit> => XMLScriptUnit,
            ),
          ),
        ),
      }),
    ),
  },
  "XMLTree: Shape error",
);

const XMLSetStyle = v.object(
  {
    content: v.optional(XMLContent.entries.content),
    date: v.optional(
      customDateTime("XMLSetStyle: date is not a valid datetime"),
    ),
    authors: v.optional(
      v.object(
        {
          author: v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
          ),
        },
        "XMLSetStyle: authors is object with author array of XMLPerson",
      ),
    ),
    properties: v.optional(
      v.object(
        { property: v.array(XMLProperty) },
        "XMLSetStyle: properties is object with property array of XMLProperty",
      ),
    ),
  },
  "XMLSetStyle: Shape error",
);

const XMLSet = v.object(
  {
    ...XMLBaseItem.entries,
    type: v.optional(v.string("XMLSet: type is string and optional")),
    suppressBlanks: v.optional(XMLBoolean),
    tabularStructure: v.optional(XMLBoolean),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    styles: v.optional(
      v.object(
        { style: v.array(XMLSetStyle) },
        "XMLSet: styles is object with style array of XMLSetStyle",
      ),
    ),
    items: v.optional(
      v.object({
        tree: v.optional(
          v.array(v.lazy((): v.GenericSchema<unknown, XML.XMLTree> => XMLTree)),
        ),
        bibliography: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLBibliography> =>
                XMLBibliography,
            ),
          ),
        ),
        concept: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLConcept> => XMLConcept),
          ),
        ),
        spatialUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLSpatialUnit> =>
                XMLSpatialUnit,
            ),
          ),
        ),
        period: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPeriod> => XMLPeriod),
          ),
        ),
        person: v.optional(
          v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
          ),
        ),
        propertyVariable: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
                XMLPropertyVariable,
            ),
          ),
        ),
        variable: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
                XMLPropertyVariable,
            ),
          ),
        ),
        propertyValue: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLPropertyValue> =>
                XMLPropertyValue,
            ),
          ),
        ),
        resource: v.optional(
          v.array(
            v.union([
              v.lazy(
                (): v.GenericSchema<unknown, XML.XMLResource> => XMLResource,
              ),
              v.object({
                resource: v.array(
                  v.lazy(
                    (): v.GenericSchema<unknown, XML.XMLResource> =>
                      XMLResource,
                  ),
                ),
              }),
            ]),
          ),
        ),
        text: v.optional(
          v.array(v.lazy((): v.GenericSchema<unknown, XML.XMLText> => XMLText)),
        ),
        set: v.optional(
          v.array(v.lazy((): v.GenericSchema<unknown, XML.XMLSet> => XMLSet)),
        ),
        dictionaryUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDictionaryUnit> =>
                XMLDictionaryUnit,
            ),
          ),
        ),
        discourseUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDiscourseUnit> =>
                XMLDiscourseUnit,
            ),
          ),
        ),
        epigraphicUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLEpigraphicUnit> =>
                XMLEpigraphicUnit,
            ),
          ),
        ),
        scriptUnit: v.optional(
          v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLScriptUnit> => XMLScriptUnit,
            ),
          ),
        ),
      }),
    ),
  },
  "XMLSet: Shape error",
);

const XMLBibliography = v.object(
  {
    ...v.partial(XMLBaseItem).entries,
    type: v.optional(v.string("XMLBibliography: type is string and optional")),
    zoteroId: v.optional(
      v.string("XMLBibliography: zoteroId is string and optional"),
    ),
    sourceDocument: v.optional(
      v.object(
        {
          uuid: v.pipe(
            v.string("XMLBibliography: uuid is string and required"),
            v.check(
              isPseudoUuid,
              "XMLBibliography: uuid is not a valid pseudo-UUID",
            ),
          ),
          payload: v.string("XMLBibliography: payload is string and required"),
          href: v.optional(
            v.string("XMLBibliography: href is string and optional"),
          ),
          publicationDateTime: v.optional(
            customDateTime(
              "XMLBibliography: publicationDateTime is not a valid datetime",
            ),
          ),
        },
        "XMLBibliography: sourceDocument is object with uuid and payload",
      ),
    ),
    image: v.optional(XMLImage),
    downloadOptions: v.optional(XMLDownloadOptions),
    publicationInfo: v.optional(
      v.object(
        {
          publishers: v.optional(
            v.union([
              v.object({
                publisher: v.array(
                  v.lazy(
                    (): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson,
                  ),
                ),
              }),
              v.object({
                publishers: v.object({
                  person: v.array(
                    v.lazy(
                      (): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson,
                    ),
                  ),
                }),
              }),
            ]),
          ),
          startDate: v.optional(
            v.object({
              month: XMLOptionalNumber,
              year: XMLOptionalNumber,
              day: XMLOptionalNumber,
            }),
          ),
        },
        "XMLBibliography: publicationInfo is object with publishers and startDate",
      ),
    ),
    entryInfo: v.optional(
      v.object(
        {
          payload: v.optional(
            v.string("XMLBibliography: payload is string and optional"),
          ),
          startIssue: v.optional(
            v.string("XMLBibliography: startIssue is string and optional"),
          ),
          startVolume: v.optional(
            v.string("XMLBibliography: startVolume is string and optional"),
          ),
          startPage: v.optional(
            v.string("XMLBibliography: startPage is string and optional"),
          ),
          endPage: v.optional(
            v.string("XMLBibliography: endPage is string and optional"),
          ),
        },
        "XMLBibliography: entryInfo is object",
      ),
    ),
    citationDetails: v.optional(
      v.string("XMLBibliography: citationDetails is string and optional"),
    ),
    citationFormat: v.optional(v.union([XMLString, v.string()])),
    citationFormatSpan: v.optional(XMLString),
    referenceFormatDiv: v.optional(XMLString),
    source: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
    ),
    authors: v.optional(
      v.object({
        person: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
        ),
      }),
    ),
    periods: v.optional(
      v.object({
        period: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPeriod> => XMLPeriod),
        ),
      }),
    ),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({
        bibliography: v.array(
          v.lazy(
            (): v.GenericSchema<unknown, XML.XMLBibliography> =>
              XMLBibliography,
          ),
        ),
      }),
    ),
    bibliography: v.optional(
      v.array(
        v.lazy(
          (): v.GenericSchema<unknown, XML.XMLBibliography> => XMLBibliography,
        ),
      ),
    ),
  },
  "XMLBibliography: Shape error",
);

const XMLInterpretation = v.object(
  {
    interpretationNo: XMLNumber,
    date: v.optional(
      customDateTime("XMLInterpretation: date is not a valid datetime"),
    ),
    interpreters: v.optional(
      v.object({
        interpreter: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
        ),
      }),
    ),
    periods: v.optional(
      v.object({
        period: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPeriod> => XMLPeriod),
        ),
      }),
    ),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
  },
  "XMLInterpretation: Shape error",
);

const XMLConcept = v.object(
  {
    ...XMLBaseItem.entries,
    status: v.optional(v.literal("live", "XMLConcept: status is live")),
    image: v.optional(XMLImage),
    interpretations: v.optional(
      v.object({ interpretation: v.array(XMLInterpretation) }),
    ),
    interpretation: v.optional(v.array(XMLInterpretation)),
    coordinates: v.optional(XMLCoordinates),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    concept: v.optional(
      v.array(
        v.lazy((): v.GenericSchema<unknown, XML.XMLConcept> => XMLConcept),
      ),
    ),
  },
  "XMLConcept: Shape error",
);

const XMLObservation = v.object(
  {
    observationNo: XMLNumber,
    date: v.optional(
      customDateTime("XMLObservation: date is not a valid datetime"),
    ),
    observers: v.optional(
      v.object({
        observer: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
        ),
      }),
    ),
    periods: v.optional(
      v.object({
        period: v.array(
          v.lazy((): v.GenericSchema<unknown, XML.XMLPeriod> => XMLPeriod),
        ),
      }),
    ),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    downloadOptions: v.optional(XMLDownloadOptions),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
  },
  "XMLObservation: Shape error",
);

const XMLSpatialUnit = v.object(
  {
    ...XMLBaseItem.entries,
    image: v.optional(XMLImage),
    coordinates: v.optional(XMLCoordinates),
    mapData: XMLMapData,
    observations: v.optional(
      v.object({ observation: v.array(XMLObservation) }),
    ),
    observation: v.optional(v.array(XMLObservation)),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
    spatialUnit: v.optional(
      v.array(
        v.lazy(
          (): v.GenericSchema<unknown, XML.XMLSpatialUnit> => XMLSpatialUnit,
        ),
      ),
    ),
  },
  "XMLSpatialUnit: Shape error",
);

const XMLPeriod = v.object(
  {
    ...XMLBaseItem.entries,
    type: v.optional(v.string("XMLPeriod: type is string and optional")),
    coordinates: v.optional(XMLCoordinates),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
    period: v.optional(
      v.array(v.lazy((): v.GenericSchema<unknown, XML.XMLPeriod> => XMLPeriod)),
    ),
  },
  "XMLPeriod: Shape error",
);

const XMLPerson = v.object(
  {
    ...XMLBaseItem.entries,
    ...v.partial(XMLContent).entries,
    type: v.optional(v.string("XMLPerson: type is string and optional")),
    image: v.optional(XMLImage),
    address: v.optional(
      v.object(
        {
          country: v.optional(
            v.union([
              XMLString,
              v.string("XMLPerson: country is string and optional"),
            ]),
          ),
          city: v.optional(
            v.union([
              XMLString,
              v.string("XMLPerson: city is string and optional"),
            ]),
          ),
          state: v.optional(
            v.union([
              XMLString,
              v.string("XMLPerson: state is string and optional"),
            ]),
          ),
          postalCode: v.optional(
            v.union([
              XMLString,
              v.string("XMLPerson: postalCode is string and optional"),
            ]),
          ),
        },
        "XMLPerson: address is object with country, city, and state",
      ),
    ),
    coordinates: v.optional(XMLCoordinates),
    periods: v.optional(v.object({ period: v.array(XMLPeriod) })),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
  },
  "XMLPerson: Shape error",
);

const XMLPropertyValue = v.object(
  {
    ...XMLBaseItem.entries,
    coordinates: v.optional(XMLCoordinates),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
    propertyVariable: v.optional(
      v.array(
        v.lazy(
          (): v.GenericSchema<unknown, XML.XMLPropertyVariable> =>
            XMLPropertyVariable,
        ),
      ),
    ),
  },
  "XMLPropertyValue: Shape error",
);

const XMLPropertyVariable = v.object(
  {
    ...XMLBaseItem.entries,
    type: v.optional(
      v.string("XMLPropertyVariable: type is string and optional"),
    ),
    derivation: v.optional(XMLPropertyDerivation),
    coordinates: v.optional(XMLCoordinates),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
    propertyValue: v.optional(
      v.array(
        v.lazy(
          (): v.GenericSchema<unknown, XML.XMLPropertyValue> =>
            XMLPropertyValue,
        ),
      ),
    ),
  },
  "XMLPropertyVariable: Shape error",
);

const XMLItemView = v.object({
  resource: v.optional(
    v.array(
      v.lazy(
        (): v.GenericSchema<unknown, XML.XMLWebsiteResource> =>
          XMLWebsiteResource,
      ),
    ),
  ),
});

const XMLResource = v.object(
  {
    ...XMLBaseItem.entries,
    type: v.optional(v.string("XMLResource: type is string and optional")),
    date: v.optional(
      v.union([
        customDateTime("XMLResource: date is not a valid datetime"),
        XMLString,
      ]),
    ),
    href: v.optional(
      v.pipe(
        v.string("XMLResource: href is string and optional"),
        v.url("XMLResource: href is not a valid URL"),
      ),
    ),
    fileFormat: v.optional(
      v.string("XMLResource: fileFormat is string and optional"),
    ),
    fileSize: XMLOptionalNumber,
    rend: v.optional(v.literal("inline", "XMLResource: rend is inline")),
    height: XMLOptionalNumber,
    width: XMLOptionalNumber,
    image: v.optional(XMLImage),
    imagemap: v.optional(XMLImageMap),
    downloadOptions: v.optional(XMLDownloadOptions),
    document: XMLOptionalContent,
    coordinates: v.optional(XMLCoordinates),
    periods: v.optional(v.object({ period: v.array(XMLPeriod) })),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    properties: v.optional(v.object({ property: v.array(XMLProperty) })),
    bibliographies: v.optional(
      v.object({ bibliography: v.array(XMLBibliography) }),
    ),
    resource: v.optional(
      v.array(
        v.lazy((): v.GenericSchema<unknown, XML.XMLResource> => XMLResource),
      ),
    ),
    view: v.optional(XMLItemView),
    popupView: v.optional(XMLItemView),
    lang: v.optional(v.string("XMLResource: lang is string and optional")),
  },
  "XMLResource: Shape error",
);

const XMLSection = v.object(
  {
    uuid: v.pipe(
      v.string("XMLSection: uuid is string and required"),
      v.check(isPseudoUuid, "XMLSection: uuid is not a valid pseudo-UUID"),
    ),
    publicationDateTime: v.optional(
      customDateTime("XMLSection: publicationDateTime is not a valid datetime"),
    ),
    type: v.string("XMLSection: type is string and required"),
    identification: XMLIdentification,
    project: v.optional(v.object({ identification: XMLIdentification })),
  },
  "XMLSection: Shape error",
);

const XMLText = v.object(
  {
    ...XMLBaseItem.entries,
    type: v.optional(v.string("XMLText: type is string and optional")),
    text: v.optional(v.string("XMLText: text is string and optional")),
    language: v.optional(v.string("XMLText: language is string and optional")),
    image: v.optional(XMLImage),
    coordinates: v.optional(XMLCoordinates),
    links: v.optional(
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
    ),
    reverseLinks: v.optional(
      v.union([
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        v.array(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
          ]),
        ),
      ]),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    sections: v.optional(
      v.union([
        XMLString,
        v.object({
          translation: v.optional(
            v.array(v.object({ section: v.array(XMLSection) })),
          ),
          phonemic: v.optional(
            v.array(v.object({ section: v.array(XMLSection) })),
          ),
        }),
      ]),
    ),
    periods: v.optional(v.object({ period: v.array(XMLPeriod) })),
    creators: v.optional(
      v.object(
        {
          creator: v.array(
            v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
          ),
        },
        "XMLText: creators is object with creator array of XMLPerson",
      ),
    ),
    editions: v.optional(
      v.object(
        {
          edition: v.optional(
            v.array(
              v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
            ),
          ),
          editor: v.optional(
            v.array(
              v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
            ),
          ),
          publisher: v.optional(
            v.array(
              v.lazy((): v.GenericSchema<unknown, XML.XMLPerson> => XMLPerson),
            ),
          ),
        },
        "XMLText: editions is object with edition array of XMLPerson",
      ),
    ),
    view: v.optional(XMLItemView),
    popupView: v.optional(XMLItemView),
  },
  "XMLText: Shape error",
);

const XMLUnitItemEntries = {
  ...XMLBaseItem.entries,
  image: v.optional(XMLImage),
  coordinates: v.optional(XMLCoordinates),
  periods: v.optional(v.object({ period: v.array(XMLPeriod) })),
  links: v.optional(
    v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
  ),
  reverseLinks: v.optional(
    v.union([
      v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
      v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
      v.array(
        v.union([
          v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
          v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
        ]),
      ),
    ]),
  ),
  notes: v.optional(v.object({ note: v.array(XMLNote) })),
  properties: v.optional(v.object({ property: v.array(XMLProperty) })),
  bibliographies: v.optional(
    v.object({ bibliography: v.array(XMLBibliography) }),
  ),
};

const XMLDictionaryUnit = v.object(
  XMLUnitItemEntries,
  "XMLDictionaryUnit: Shape error",
);

const XMLDiscourseUnit = v.object(
  XMLUnitItemEntries,
  "XMLDiscourseUnit: Shape error",
);

const XMLEpigraphicUnit = v.object(
  XMLUnitItemEntries,
  "XMLEpigraphicUnit: Shape error",
);

const XMLAllographStroke = v.object(
  {
    points: v.optional(
      v.string("XMLAllographStroke: points is string and optional"),
    ),
    stroke: v.optional(
      v.string("XMLAllographStroke: stroke is string and optional"),
    ),
    "stroke-width": v.optional(
      v.string("XMLAllographStroke: stroke-width is string and optional"),
    ),
  },
  "XMLAllographStroke: Shape error",
);

const XMLAllograph = v.object(
  {
    identification: v.optional(
      v.object({
        ...v.partial(XMLIdentification).entries,
        fontURI: v.optional(
          v.string("XMLAllograph: fontURI is string and optional"),
        ),
        fontIndex_decimal: v.optional(
          v.string("XMLAllograph: fontIndex_decimal is string and optional"),
        ),
      }),
    ),
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    svg: v.optional(
      v.object({ polyline: v.optional(v.array(XMLAllographStroke)) }),
    ),
  },
  "XMLAllograph: Shape error",
);

const XMLScriptUnit = v.object(
  {
    ...XMLUnitItemEntries,
    allographs: v.optional(v.object({ allograph: v.array(XMLAllograph) })),
  },
  "XMLScriptUnit: Shape error",
);

export const XMLLink: v.GenericSchema<unknown, XML.XMLLink> = v.pipe(
  v.object(
    {
      tree: v.optional(v.array(XMLLinkedTree)),
      bibliography: v.optional(v.array(XMLLinkedBibliography)),
      concept: v.optional(v.array(XMLLinkedConcept)),
      spatialUnit: v.optional(v.array(XMLLinkedSpatialUnit)),
      period: v.optional(v.array(XMLLinkedPeriod)),
      person: v.optional(v.array(XMLLinkedPerson)),
      propertyVariable: v.optional(v.array(XMLLinkedPropertyVariable)),
      variable: v.optional(v.array(XMLLinkedPropertyVariable)),
      propertyValue: v.optional(v.array(XMLLinkedPropertyValue)),
      value: v.optional(v.array(XMLLinkedPropertyValue)),
      resource: v.optional(v.array(XMLLinkedResource)),
      text: v.optional(v.array(XMLLinkedText)),
      set: v.optional(v.array(XMLLinkedSet)),
      dictionaryUnit: v.optional(v.array(XMLLinkedDictionaryUnit)),
      discourseUnit: v.optional(v.array(XMLLinkedDiscourseUnit)),
      epigraphicUnit: v.optional(v.array(XMLLinkedEpigraphicUnit)),
      scriptUnit: v.optional(v.array(XMLLinkedScriptUnit)),
    },
    "XMLLink: Shape error",
  ),
  v.check((value) => {
    if (Object.keys(value).length > 0) {
      return true;
    }

    for (const knownCategory of ITEM_CATEGORIES) {
      if (value[knownCategory] != null) {
        return true;
      }
    }

    return false;
  }, "XMLLink: at least one link category is required"),
);

const XMLWebsiteContextLevel = v.intersect([
  XMLString,
  v.object(
    {
      payload: v.string("XMLWebsiteContextLevel: payload is required"),
      dataType: v.optional(
        v.string("XMLWebsiteContextLevel: dataType is optional string"),
      ),
    },
    "XMLWebsiteContextLevel: Shape error",
  ),
]);

const XMLWebsiteContextItemEntries = {
  identification: XMLIdentification,
  description: XMLOptionalContent,
  levels: v.optional(
    v.object(
      { level: v.array(XMLWebsiteContextLevel) },
      "XMLWebsiteContextItem: levels is object with level",
    ),
  ),
};

const XMLWebsiteContextItem = v.object(
  XMLWebsiteContextItemEntries,
  "XMLWebsiteContextItem: Shape error",
);

const XMLWebsiteFilterContextItem = v.object(
  {
    ...XMLWebsiteContextItemEntries,
    filterType: v.optional(
      v.picklist(
        ["property", "coordinates", "bibliography", "period"],
        "XMLWebsiteFilterContextItem: filterType is invalid",
      ),
    ),
    filterOption: v.optional(
      v.picklist(
        [
          "inline-displayed",
          "inline-sidebar-displayed-closed",
          "inline-sidebar-displayed-open",
          "sidebar-displayed-closed",
          "sidebar-displayed-open",
          "inline-sidebar-hidden",
        ],
        "XMLWebsiteFilterContextItem: filterOption is invalid",
      ),
    ),
    filterVariant: v.optional(
      v.picklist(
        ["checkbox", "chip", "range", "tile", "toggle"],
        "XMLWebsiteFilterContextItem: filterVariant is invalid",
      ),
    ),
  },
  "XMLWebsiteFilterContextItem: Shape error",
);

const XMLWebsiteContext = v.object(
  { context: v.array(XMLWebsiteContextItem) },
  "XMLWebsiteContext: Shape error",
);

const XMLWebsiteFilterContext = v.object(
  { context: v.array(XMLWebsiteFilterContextItem) },
  "XMLWebsiteFilterContext: Shape error",
);

const XMLWebsiteScope = v.object(
  {
    uuid: v.intersect([
      XMLString,
      v.object(
        {
          payload: v.pipe(
            v.string("XMLWebsiteScope: uuid payload is required"),
            v.check(
              isPseudoUuid,
              "XMLWebsiteScope: uuid payload is not a valid pseudo-UUID",
            ),
          ),
          type: v.string("XMLWebsiteScope: type is required"),
        },
        "XMLWebsiteScope: uuid is object with payload and type",
      ),
    ]),
    identification: XMLIdentification,
  },
  "XMLWebsiteScope: Shape error",
);

const XMLWebsiteOptions = v.object(
  {
    notes: v.optional(v.object({ note: v.array(XMLNote) })),
    scopes: v.optional(v.object({ scope: v.array(XMLWebsiteScope) })),
    flattenContexts: v.optional(v.array(XMLWebsiteContext)),
    suppressContexts: v.optional(v.array(XMLWebsiteContext)),
    filterContexts: v.optional(v.array(XMLWebsiteFilterContext)),
    sortContexts: v.optional(v.array(XMLWebsiteContext)),
    detailContexts: v.optional(v.array(XMLWebsiteContext)),
    downloadContexts: v.optional(v.array(XMLWebsiteContext)),
    labelContexts: v.optional(v.array(XMLWebsiteContext)),
    prominentContexts: v.optional(v.array(XMLWebsiteContext)),
  },
  "XMLWebsiteOptions: Shape error",
);

const XMLWebsiteStyle = v.intersect([
  XMLString,
  v.objectWithRest(
    {
      payload: v.string("XMLWebsiteStyle: payload is required"),
      variableUuid: v.pipe(
        v.string("XMLWebsiteStyle: variableUuid is required"),
        v.check(
          isPseudoUuid,
          "XMLWebsiteStyle: variableUuid is not a valid pseudo-UUID",
        ),
      ),
      valueUuid: v.optional(
        v.pipe(
          v.string("XMLWebsiteStyle: valueUuid is optional"),
          v.check(
            isPseudoUuid,
            "XMLWebsiteStyle: valueUuid is not a valid pseudo-UUID",
          ),
        ),
      ),
      category: v.optional(v.string("XMLWebsiteStyle: category is optional")),
      lucideIcon: v.optional(
        v.string("XMLWebsiteStyle: lucideIcon is optional"),
      ),
    },
    v.unknown(),
    "XMLWebsiteStyle: Shape error",
  ),
]);

const XMLWebsiteProperties = v.object(
  {
    property: v.array(XMLSimplifiedProperty),
    simplify: v.optional(XMLBoolean),
  },
  "XMLWebsiteProperties: Shape error",
);

const XMLWebsiteResourceGroup = v.lazy(() =>
  v.object(
    { resource: v.array(XMLWebsiteResource) },
    "XMLWebsiteResourceGroup: Shape error",
  ),
);

const XMLWebsiteSegment = v.lazy(() =>
  v.object(
    {
      segments: v.object(
        { tree: v.array(XMLWebsiteTree) },
        "XMLWebsiteSegment: segments is object with tree array",
      ),
      uuid: v.pipe(
        v.string("XMLWebsiteSegment: uuid is string and required"),
        v.check(
          isPseudoUuid,
          "XMLWebsiteSegment: uuid is not a valid pseudo-UUID",
        ),
      ),
      publicationDateTime: v.optional(
        customDateTime(
          "XMLWebsiteSegment: publicationDateTime is not a valid datetime",
        ),
      ),
    },
    "XMLWebsiteSegment: Shape error",
  ),
);

/**
A website resource item

The member order is load-bearing, because a union returns its first match
and every member is an object schema, which drops the keys its own shape
does not name. {@link XMLWebsiteSegment} goes first: every entry on
{@link XMLWebsiteResource} other than `uuid` is optional, so a segment
wrapper satisfies that schema too and would come back without its
`segments`. {@link XMLWebsiteResourceGroup} goes last for the mirror
reason, since a resource holding children satisfies the group shape and
would lose its own slug and properties.
*/
const XMLWebsiteResourceItem: v.GenericSchema<
  unknown,
  XML.XMLWebsiteResourceItem
> = v.lazy(() =>
  v.union([XMLWebsiteSegment, XMLWebsiteResource, XMLWebsiteResourceGroup]),
);

const XMLWebsiteResource: v.GenericSchema<unknown, XML.XMLWebsiteResource> =
  v.lazy(() =>
    v.object(
      {
        ...XMLBaseItem.entries,
        lang: v.optional(
          v.string("XMLWebsiteResource: lang is string and optional"),
        ),
        type: v.optional(
          v.string("XMLWebsiteResource: type is string and optional"),
        ),
        date: v.optional(
          v.union([
            customDateTime("XMLWebsiteResource: date is not a valid datetime"),
            XMLString,
          ]),
        ),
        href: v.optional(
          v.pipe(
            v.string("XMLWebsiteResource: href is string and optional"),
            v.url("XMLWebsiteResource: href is not a valid URL"),
          ),
        ),
        fileFormat: v.optional(
          v.string("XMLWebsiteResource: fileFormat is string and optional"),
        ),
        fileSize: XMLOptionalNumber,
        rend: v.optional(
          v.literal("inline", "XMLWebsiteResource: rend is inline"),
        ),
        height: XMLOptionalNumber,
        width: XMLOptionalNumber,
        image: v.optional(XMLImage),
        imagemap: v.optional(XMLImageMap),
        document: XMLOptionalContent,
        coordinates: v.optional(XMLCoordinates),
        periods: v.optional(v.object({ period: v.array(XMLPeriod) })),
        links: v.optional(
          v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
        ),
        reverseLinks: v.optional(
          v.union([
            v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
            ),
            v.array(
              v.union([
                v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
                v.lazy(
                  (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
                ),
              ]),
            ),
          ]),
        ),
        notes: v.optional(v.object({ note: v.array(XMLNote) })),
        bibliographies: v.optional(
          v.object({ bibliography: v.array(XMLBibliography) }),
        ),
        format: v.optional(v.string("XMLWebsiteResource: format is optional")),
        slug: v.optional(v.string("XMLWebsiteResource: slug is optional")),
        options: v.optional(XMLWebsiteOptions),
        properties: v.optional(XMLWebsiteProperties),
        resource: v.optional(v.array(XMLWebsiteResourceItem)),
      },
      "XMLWebsiteResource: Shape error",
    ),
  );

const XMLWebsiteTree = v.lazy(() =>
  v.object(
    {
      ...XMLBaseItem.entries,
      type: v.optional(v.string("XMLWebsiteTree: type is string and optional")),
      date: v.optional(
        v.union([
          customDateTime("XMLWebsiteTree: date is not a valid datetime"),
          XMLString,
        ]),
      ),
      links: v.optional(
        v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
      ),
      reverseLinks: v.optional(
        v.union([
          v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
          v.lazy((): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem),
          v.array(
            v.union([
              v.lazy((): v.GenericSchema<unknown, XML.XMLLink> => XMLLink),
              v.lazy(
                (): v.GenericSchema<unknown, XML.XMLDataItem> => XMLDataItem,
              ),
            ]),
          ),
        ]),
      ),
      notes: v.optional(v.object({ note: v.array(XMLNote) })),
      bibliographies: v.optional(
        v.object({
          bibliography: v.array(
            v.lazy(
              (): v.GenericSchema<unknown, XML.XMLBibliography> =>
                XMLBibliography,
            ),
          ),
        }),
      ),
      options: v.optional(XMLWebsiteOptions),
      styleOptions: v.optional(v.object({ style: v.array(XMLWebsiteStyle) })),
      properties: v.optional(XMLWebsiteProperties),
      items: v.optional(
        v.object({ resource: v.optional(v.array(XMLWebsiteResourceItem)) }),
      ),
    },
    "XMLWebsiteTree: Shape error",
  ),
);

export const XMLDataItem: v.GenericSchema<unknown, XML.XMLDataItem> = v.union(
  [
    v.object(
      { tree: v.array(XMLTree) },
      "XMLDataItem: tree is array of XMLTree",
    ),
    v.object(
      { bibliography: v.array(XMLBibliography) },
      "XMLDataItem: bibliography is array of XMLBibliography",
    ),
    v.object(
      { concept: v.array(XMLConcept) },
      "XMLDataItem: concept is array of XMLConcept",
    ),
    v.object(
      { spatialUnit: v.array(XMLSpatialUnit) },
      "XMLDataItem: spatialUnit is array of XMLSpatialUnit",
    ),
    v.object(
      { period: v.array(XMLPeriod) },
      "XMLDataItem: period is array of XMLPeriod",
    ),
    v.object(
      { person: v.array(XMLPerson) },
      "XMLDataItem: person is array of XMLPerson",
    ),
    v.object(
      { propertyVariable: v.array(XMLPropertyVariable) },
      "XMLDataItem: propertyVariable is array of XMLPropertyVariable",
    ),
    v.object(
      { variable: v.array(XMLPropertyVariable) },
      "XMLDataItem: variable is array of XMLPropertyVariable",
    ),
    v.object(
      { propertyValue: v.array(XMLPropertyValue) },
      "XMLDataItem: propertyValue is array of XMLPropertyValue",
    ),
    v.object(
      { value: v.array(XMLPropertyValue) },
      "XMLDataItem: value is array of XMLPropertyValue",
    ),
    v.object(
      { resource: v.array(XMLResource) },
      "XMLDataItem: resource is array of XMLResource",
    ),
    v.object(
      { text: v.array(XMLText) },
      "XMLDataItem: text is array of XMLText",
    ),
    v.object({ set: v.array(XMLSet) }, "XMLDataItem: set is array of XMLSet"),
    v.object(
      { dictionaryUnit: v.array(XMLDictionaryUnit) },
      "XMLDataItem: dictionaryUnit is array of XMLDictionaryUnit",
    ),
    v.object(
      { discourseUnit: v.array(XMLDiscourseUnit) },
      "XMLDataItem: discourseUnit is array of XMLDiscourseUnit",
    ),
    v.object(
      { epigraphicUnit: v.array(XMLEpigraphicUnit) },
      "XMLDataItem: epigraphicUnit is array of XMLEpigraphicUnit",
    ),
    v.object(
      { scriptUnit: v.array(XMLScriptUnit) },
      "XMLDataItem: scriptUnit is array of XMLScriptUnit",
    ),
  ],
  "XMLDataItem: Shape error",
);

/**
Whether any child of these items has children of its own

Driven by the child element's name rather than an accessor, so the check does
not have to name a declared element type and cannot drift from one.
*/
function hasNestedRecursiveChildren(
  items: ReadonlyArray<unknown>,
  childKey: string,
): boolean {
  for (const item of items) {
    for (const child of readArrayProperty(item, childKey)) {
      if (readArrayProperty(child, childKey).length > 0) {
        return true;
      }
    }
  }

  return false;
}

const XMLTopLevelDataItem = v.pipe(
  XMLDataItem,
  v.check((dataItem) => {
    if ("tree" in dataItem) {
      return true;
    }

    if (
      "bibliography" in dataItem &&
      hasNestedRecursiveChildren(dataItem.bibliography, "bibliography")
    ) {
      return false;
    }

    if (
      "concept" in dataItem &&
      hasNestedRecursiveChildren(dataItem.concept, "concept")
    ) {
      return false;
    }

    if (
      "spatialUnit" in dataItem &&
      hasNestedRecursiveChildren(dataItem.spatialUnit, "spatialUnit")
    ) {
      return false;
    }

    if (
      "period" in dataItem &&
      hasNestedRecursiveChildren(dataItem.period, "period")
    ) {
      return false;
    }

    if (
      "resource" in dataItem &&
      hasNestedRecursiveChildren(dataItem.resource, "resource")
    ) {
      return false;
    }

    return true;
  }, "XMLDataItem: standalone recursive item children cannot contain nested recursive children"),
);

const XMLItemLinks = v.object(
  {
    payload: v.optional(
      v.string("XMLItemLinks: payload is string and optional"),
    ),
    tree: v.optional(
      v.array(XMLTree, "XMLItemLinks: tree is array of XMLTree"),
    ),
    bibliography: v.optional(
      v.array(
        XMLBibliography,
        "XMLItemLinks: bibliography is array of XMLBibliography",
      ),
    ),
    concept: v.optional(
      v.array(XMLConcept, "XMLItemLinks: concept is array of XMLConcept"),
    ),
    spatialUnit: v.optional(
      v.array(
        XMLSpatialUnit,
        "XMLItemLinks: spatialUnit is array of XMLSpatialUnit",
      ),
    ),
    period: v.optional(
      v.array(XMLPeriod, "XMLItemLinks: period is array of XMLPeriod"),
    ),
    person: v.optional(
      v.array(XMLPerson, "XMLItemLinks: person is array of XMLPerson"),
    ),
    propertyVariable: v.optional(
      v.array(
        XMLPropertyVariable,
        "XMLItemLinks: propertyVariable is array of XMLPropertyVariable",
      ),
    ),
    variable: v.optional(
      v.array(
        XMLPropertyVariable,
        "XMLItemLinks: variable is array of XMLPropertyVariable",
      ),
    ),
    propertyValue: v.optional(
      v.array(
        XMLPropertyValue,
        "XMLItemLinks: propertyValue is array of XMLPropertyValue",
      ),
    ),
    value: v.optional(
      v.array(
        XMLPropertyValue,
        "XMLItemLinks: value is array of XMLPropertyValue",
      ),
    ),
    resource: v.optional(
      v.array(XMLResource, "XMLItemLinks: resource is array of XMLResource"),
    ),
    text: v.optional(
      v.array(XMLText, "XMLItemLinks: text is array of XMLText"),
    ),
    set: v.optional(v.array(XMLSet, "XMLItemLinks: set is array of XMLSet")),
    dictionaryUnit: v.optional(
      v.array(
        XMLDictionaryUnit,
        "XMLItemLinks: dictionaryUnit is array of XMLDictionaryUnit",
      ),
    ),
    discourseUnit: v.optional(
      v.array(
        XMLDiscourseUnit,
        "XMLItemLinks: discourseUnit is array of XMLDiscourseUnit",
      ),
    ),
    epigraphicUnit: v.optional(
      v.array(
        XMLEpigraphicUnit,
        "XMLItemLinks: epigraphicUnit is array of XMLEpigraphicUnit",
      ),
    ),
    scriptUnit: v.optional(
      v.array(
        XMLScriptUnit,
        "XMLItemLinks: scriptUnit is array of XMLScriptUnit",
      ),
    ),
  },
  "XMLItemLinks: Shape error",
);

export const XMLItemLinksData: v.GenericSchema<unknown, XML.XMLItemLinksData> =
  v.object(
    {
      result: v.object({
        ochre: v.object(
          {
            payload: v.optional(
              v.string("XMLItemLinksData: payload is string and optional"),
            ),
            items: v.optional(XMLItemLinks),
          },
          "XMLItemLinksData: ochre",
        ),
      }),
    },
    "XMLItemLinksData: Shape error",
  );

const XMLGallery = v.object(
  {
    payload: v.optional(v.string("XMLGallery: payload is string and optional")),
    project: v.object(
      {
        uuid: v.optional(v.string("XMLGallery: project uuid is optional")),
        identification: XMLIdentification,
        dateFormat: v.optional(
          v.string("XMLGallery: project dateFormat is optional"),
        ),
        page: v.optional(v.picklist(["item", "entry"])),
      },
      "XMLGallery: project is object with identification",
    ),
    item: v.object(
      {
        uuid: v.optional(v.string("XMLGallery: item uuid is optional")),
        identification: XMLIdentification,
        category: v.optional(XMLItemCategory),
        type: v.optional(v.string("XMLGallery: item type is optional")),
        maxLength: XMLOptionalNumber,
      },
      "XMLGallery: item is object with identification",
    ),
    resource: v.optional(
      v.array(XMLResource, "XMLGallery: resource is array of XMLResource"),
    ),
    maxLength: XMLNumber,
  },
  "XMLGallery: Shape error",
);

export const XMLGalleryData = v.object(
  {
    result: v.object({
      ochre: v.object({ gallery: XMLGallery }, "XMLGalleryData: ochre"),
    }),
  },
  "XMLGalleryData: Shape error",
);

const XMLTreeIndexEntry: v.GenericSchema<unknown, XML.XMLTreeIndexEntry> =
  v.variant(
    "kind",
    [
      v.object(
        {
          kind: v.literal("heading"),
          name: v.string(
            "XMLTreeIndexEntry: heading name is string and required",
          ),
          abbreviation: v.optional(
            v.string(
              "XMLTreeIndexEntry: heading abbreviation is string and optional",
            ),
          ),
          indexEntry: v.optional(
            v.array(
              v.lazy(
                (): v.GenericSchema<unknown, XML.XMLTreeIndexEntry> =>
                  XMLTreeIndexEntry,
              ),
            ),
          ),
        },
        "XMLTreeIndexEntry: heading shape error",
      ),
      v.object(
        {
          kind: v.literal("item"),
          category: v.picklist(
            ITEM_CATEGORIES.filter(
              (category): category is XML.XMLTreeIndexElementName =>
                category !== "tree",
            ),
            "XMLTreeIndexEntry: item category is not one a Tree can hold",
          ),
          uuid: v.string("XMLTreeIndexEntry: item uuid is string and required"),
          type: v.optional(
            v.string("XMLTreeIndexEntry: item type is string and optional"),
          ),
          identification: XMLIdentification,
          description: v.optional(v.union([XMLContent, XMLString])),
          indexEntry: v.optional(
            v.array(
              v.lazy(
                (): v.GenericSchema<unknown, XML.XMLTreeIndexEntry> =>
                  XMLTreeIndexEntry,
              ),
            ),
          ),
        },
        "XMLTreeIndexEntry: item shape error",
      ),
    ],
    "XMLTreeIndexEntry: kind is heading or item",
  );

export const XMLTreeIndexData: v.GenericSchema<unknown, XML.XMLTreeIndexData> =
  v.object(
    {
      result: v.object({
        ochre: v.object(
          {
            treeIndex: v.object(
              {
                found: v.picklist(["true", "false"]),
                indexEntry: v.optional(v.array(XMLTreeIndexEntry)),
              },
              "XMLTreeIndexData: treeIndex shape error",
            ),
          },
          "XMLTreeIndexData: ochre",
        ),
      }),
    },
    "XMLTreeIndexData: Shape error",
  );

const XMLSetItems = v.intersect([
  XMLItemLinks,
  v.object(
    { totalCount: XMLNumber, page: XMLNumber, pageSize: XMLNumber },
    "XMLSetItems: Shape error",
  ),
]);

export const XMLSetItemsData: v.GenericSchema<unknown, XML.XMLSetItemsData> =
  v.object(
    {
      result: v.object({
        ochre: v.object({ items: XMLSetItems }, "XMLSetItemsData: ochre"),
      }),
    },
    "XMLSetItemsData: Shape error",
  );

const XMLItemLocation = v.object(
  {
    uuid: v.string("XMLItemLocation: uuid is string and required"),
    category: v.string("XMLItemLocation: category is string and required"),
    scopeUuid: v.string("XMLItemLocation: scopeUuid is string and required"),
    publicationDateTime: v.optional(
      customDateTime(
        "XMLItemLocation: publicationDateTime is not a valid datetime",
      ),
    ),
    identification: XMLIdentification,
    coordinates: v.optional(XMLCoordinates),
    mapData: XMLMapData,
    popupView: v.optional(XMLItemView),
    value: v.optional(
      v.array(
        v.intersect([
          v.object(
            {
              variable: v.string(
                "XMLItemLocation: value variable is string and required",
              ),
              uuid: v.string(
                "XMLItemLocation: value uuid is string and required",
              ),
            },
            "XMLItemLocation: value is object with variable and uuid",
          ),
          XMLContent,
        ]),
      ),
    ),
  },
  "XMLItemLocation: Shape error",
);

export const XMLItemLocationsData = v.object(
  {
    result: v.object({
      ochre: v.object(
        {
          items: v.object(
            {
              totalCount: XMLNumber,
              scope: v.optional(
                v.array(
                  v.object(
                    {
                      uuid: v.string(
                        "XMLItemLocationsData: scope uuid is string and required",
                      ),
                      uuidBelongsTo: v.string(
                        "XMLItemLocationsData: scope uuidBelongsTo is string and required",
                      ),
                      belongsTo: v.string(
                        "XMLItemLocationsData: scope belongsTo is string and required",
                      ),
                      metadata: XMLMetadata,
                    },
                    "XMLItemLocationsData: scope is object with uuid, uuidBelongsTo, belongsTo, and metadata",
                  ),
                ),
              ),
              itemLocation: v.optional(
                v.array(
                  XMLItemLocation,
                  "XMLItemLocationsData: itemLocation is array of XMLItemLocation",
                ),
              ),
            },
            "XMLItemLocationsData: items is object with totalCount",
          ),
        },
        "XMLItemLocationsData: ochre",
      ),
    }),
  },
  "XMLItemLocationsData: Shape error",
);

const XMLMapLayer = v.object(
  {
    uuid: v.string("XMLMapLayer: uuid is string and required"),
    category: v.string("XMLMapLayer: category is string and required"),
    type: v.optional(v.string("XMLMapLayer: type is string and optional")),
    href: v.optional(v.string("XMLMapLayer: href is string and optional")),
    WKID: XMLOptionalNumber,
    identification: XMLIdentification,
  },
  "XMLMapLayer: Shape error",
);

const XMLMapSource = v.object(
  {
    uuid: v.string("XMLMapSource: uuid is string and required"),
    category: v.string("XMLMapSource: category is string and required"),
    WKID: XMLOptionalNumber,
    identification: XMLIdentification,
    mapLayer: v.optional(
      v.array(XMLMapLayer, "XMLMapSource: mapLayer is array of XMLMapLayer"),
    ),
  },
  "XMLMapSource: Shape error",
);

export const XMLMapSourcesData = v.object(
  {
    result: v.object({
      ochre: v.object(
        {
          mapSources: v.object(
            {
              mapSource: v.optional(
                v.array(
                  XMLMapSource,
                  "XMLMapSourcesData: mapSource is array of XMLMapSource",
                ),
              ),
            },
            "XMLMapSourcesData: mapSources is object",
          ),
        },
        "XMLMapSourcesData: ochre",
      ),
    }),
  },
  "XMLMapSourcesData: Shape error",
);

export const XMLData: v.GenericSchema<unknown, XML.XMLData> = v.object(
  {
    result: v.object({
      ochre: v.intersect([
        v.object(
          {
            uuid: v.pipe(
              v.string("XMLData: uuid is string and required"),
              v.check(isPseudoUuid, "XMLData: uuid is not a valid pseudo-UUID"),
            ),
            belongsTo: v.string("XMLData: belongsTo is string and required"),
            uuidBelongsTo: v.pipe(
              v.string("XMLData: uuidBelongsTo is string and required"),
              v.check(
                isPseudoUuid,
                "XMLData: uuidBelongsTo is not a valid pseudo-UUID",
              ),
            ),
            publicationDateTime: customDateTime(
              "XMLData: publicationDateTime is not a valid datetime",
            ),
            metadata: XMLMetadata,
            persistentUrl: v.optional(
              v.pipe(
                v.string("XMLData: persistentUrl is string and optional"),
                v.url("XMLData: persistentUrl is not a valid URL"),
              ),
            ),
          },
          "XMLData: ochre is object with uuid, belongsTo, uuidBelongsTo, publicationDateTime, and metadata",
        ),
        XMLTopLevelDataItem,
      ]),
    }),
  },
  "XMLData: Shape error",
);

export const XMLWebsiteData = v.object(
  {
    result: v.object(
      {
        ochre: v.object(
          {
            uuid: v.pipe(
              v.string("XMLWebsiteData: uuid is string and required"),
              v.check(
                isPseudoUuid,
                "XMLWebsiteData: uuid is not a valid pseudo-UUID",
              ),
            ),
            belongsTo: v.string(
              "XMLWebsiteData: belongsTo is string and required",
            ),
            uuidBelongsTo: v.pipe(
              v.string("XMLWebsiteData: uuidBelongsTo is string and required"),
              v.check(
                isPseudoUuid,
                "XMLWebsiteData: uuidBelongsTo is not a valid pseudo-UUID",
              ),
            ),
            publicationDateTime: customDateTime(
              "XMLWebsiteData: publicationDateTime is not a valid datetime",
            ),
            metadata: XMLMetadata,
            persistentUrl: v.optional(
              v.pipe(
                v.string(
                  "XMLWebsiteData: persistentUrl is string and optional",
                ),
                v.url("XMLWebsiteData: persistentUrl is not a valid URL"),
              ),
            ),
            tree: v.array(XMLWebsiteTree),
            styleLabels: v.optional(
              v.object({
                styleLabel: v.optional(
                  v.array(
                    v.intersect([
                      v.object(
                        {
                          valueUuid: v.string(
                            "XMLWebsiteData: styleLabel valueUuid is string and required",
                          ),
                        },
                        "XMLWebsiteData: styleLabel is object with valueUuid",
                      ),
                      XMLContent,
                    ]),
                  ),
                ),
              }),
            ),
          },
          "XMLWebsiteData: ochre is object with website tree",
        ),
      },
      "XMLWebsiteData: result is object with ochre",
    ),
  },
  "XMLWebsiteData: Shape error",
);

/**
Whether two types are exactly the same, in both directions
*/
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

/**
Whether a schema's inferred output matches the type declared for it

A schema annotated `v.GenericSchema<unknown, T>` only promises its output is
assignable to `T`, which is how a field came to be declared in xml/types.ts,
read by the parser, and never validated. The schemas here infer their own
shapes instead, and this compares each inferred shape against the declared
type: the key sets have to match exactly, so an extra or missing field is a
build error, and the output still has to satisfy the declared type.
*/
type SchemaMatchesType<
  TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
  TType,
> =
  Exact<keyof v.InferOutput<TSchema>, keyof TType> extends true
    ? v.InferOutput<TSchema> extends TType
      ? true
      : false
    : false;

/**
Whether a schema's inferred output satisfies the type declared for it

For the two shapes carrying a rest signature, whose key set is `string` on
the inferred side and a literal union on the declared side.
*/
type SchemaSatisfiesType<
  TSchema extends v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>,
  TType,
> = v.InferOutput<TSchema> extends TType ? true : false;

type AssertAllTrue<T extends ReadonlyArray<true>> = T;

type _SchemaAssertions = AssertAllTrue<
  [
    SchemaMatchesType<typeof XMLString, XML.XMLString>,
    SchemaSatisfiesType<typeof XMLNumber, number>,
    SchemaSatisfiesType<typeof XMLBoolean, boolean>,
    SchemaMatchesType<typeof XMLIdentification, XML.XMLIdentification>,
    SchemaMatchesType<typeof XMLMetadata, XML.XMLMetadata>,
    SchemaMatchesType<typeof XMLLicense, XML.XMLLicense>,
    SchemaMatchesType<typeof XMLContextValue, XML.XMLContextValue>,
    SchemaSatisfiesType<typeof XMLContextItem, XML.XMLContextItem>,
    SchemaMatchesType<typeof XMLEmptyContext, XML.XMLEmptyContext>,
    SchemaMatchesType<typeof XMLContextGroup, XML.XMLContextGroup>,
    SchemaMatchesType<typeof XMLContext, XML.XMLContext>,
    SchemaMatchesType<typeof XMLPartialDates, XML.XMLPartialDates>,
    SchemaMatchesType<typeof XMLEvent, XML.XMLEvent>,
    SchemaMatchesType<typeof XMLCoordinatesSource, XML.XMLCoordinatesSource>,
    SchemaMatchesType<typeof XMLCoordinates, XML.XMLCoordinates>,
    SchemaMatchesType<typeof XMLImage, XML.XMLImage>,
    SchemaMatchesType<typeof XMLImageMapArea, XML.XMLImageMapArea>,
    SchemaMatchesType<typeof XMLImageMap, XML.XMLImageMap>,
    SchemaMatchesType<typeof XMLNote, XML.XMLNote>,
    SchemaMatchesType<typeof XMLLinkedTree, XML.XMLLinkedTree>,
    SchemaMatchesType<typeof XMLLinkedSet, XML.XMLLinkedSet>,
    SchemaMatchesType<typeof XMLLinkedConcept, XML.XMLLinkedConcept>,
    SchemaMatchesType<typeof XMLLinkedSpatialUnit, XML.XMLLinkedSpatialUnit>,
    SchemaMatchesType<typeof XMLLinkedPeriod, XML.XMLLinkedPeriod>,
    SchemaMatchesType<typeof XMLLinkedPerson, XML.XMLLinkedPerson>,
    SchemaMatchesType<
      typeof XMLLinkedPropertyVariable,
      XML.XMLLinkedPropertyVariable
    >,
    SchemaMatchesType<
      typeof XMLLinkedPropertyValue,
      XML.XMLLinkedPropertyValue
    >,
    SchemaMatchesType<typeof XMLLinkedResource, XML.XMLLinkedResource>,
    SchemaMatchesType<typeof XMLLinkedText, XML.XMLLinkedText>,
    SchemaMatchesType<
      typeof XMLLinkedDictionaryUnit,
      XML.XMLLinkedDictionaryUnit
    >,
    SchemaMatchesType<
      typeof XMLLinkedDiscourseUnit,
      XML.XMLLinkedDiscourseUnit
    >,
    SchemaMatchesType<
      typeof XMLLinkedEpigraphicUnit,
      XML.XMLLinkedEpigraphicUnit
    >,
    SchemaMatchesType<typeof XMLLinkedScriptUnit, XML.XMLLinkedScriptUnit>,
    SchemaMatchesType<typeof XMLLinkedBibliography, XML.XMLLinkedBibliography>,
    SchemaMatchesType<typeof XMLHeading, XML.XMLHeading>,
    SchemaMatchesType<typeof XMLTree, XML.XMLTree>,
    SchemaMatchesType<typeof XMLSetStyle, XML.XMLSetStyle>,
    SchemaMatchesType<typeof XMLItemLocation, XML.XMLItemLocation>,
    SchemaMatchesType<typeof XMLItemLocationsData, XML.XMLItemLocationsData>,
    SchemaMatchesType<typeof XMLMapLayer, XML.XMLMapLayer>,
    SchemaMatchesType<typeof XMLMapSource, XML.XMLMapSource>,
    SchemaMatchesType<typeof XMLMapSourcesData, XML.XMLMapSourcesData>,
    SchemaMatchesType<typeof XMLSet, XML.XMLSet>,
    SchemaMatchesType<typeof XMLBibliography, XML.XMLBibliography>,
    SchemaMatchesType<typeof XMLInterpretation, XML.XMLInterpretation>,
    SchemaMatchesType<typeof XMLConcept, XML.XMLConcept>,
    SchemaMatchesType<typeof XMLObservation, XML.XMLObservation>,
    SchemaMatchesType<typeof XMLSpatialUnit, XML.XMLSpatialUnit>,
    SchemaMatchesType<typeof XMLPeriod, XML.XMLPeriod>,
    SchemaMatchesType<typeof XMLPerson, XML.XMLPerson>,
    SchemaMatchesType<typeof XMLPropertyValue, XML.XMLPropertyValue>,
    SchemaMatchesType<typeof XMLPropertyVariable, XML.XMLPropertyVariable>,
    SchemaMatchesType<typeof XMLResource, XML.XMLResource>,
    SchemaMatchesType<typeof XMLText, XML.XMLText>,
    SchemaMatchesType<typeof XMLDictionaryUnit, XML.XMLDictionaryUnit>,
    SchemaMatchesType<typeof XMLDiscourseUnit, XML.XMLDiscourseUnit>,
    SchemaMatchesType<typeof XMLEpigraphicUnit, XML.XMLEpigraphicUnit>,
    SchemaMatchesType<typeof XMLAllographStroke, XML.XMLAllographStroke>,
    SchemaMatchesType<typeof XMLAllograph, XML.XMLAllograph>,
    SchemaMatchesType<typeof XMLScriptUnit, XML.XMLScriptUnit>,
    SchemaMatchesType<
      typeof XMLWebsiteContextLevel,
      XML.XMLWebsiteContextLevel
    >,
    SchemaMatchesType<typeof XMLWebsiteContextItem, XML.XMLWebsiteContextItem>,
    SchemaMatchesType<
      typeof XMLWebsiteFilterContextItem,
      XML.XMLWebsiteFilterContextItem
    >,
    SchemaMatchesType<typeof XMLWebsiteContext, XML.XMLWebsiteContext>,
    SchemaMatchesType<
      typeof XMLWebsiteFilterContext,
      XML.XMLWebsiteFilterContext
    >,
    SchemaMatchesType<typeof XMLWebsiteScope, XML.XMLWebsiteScope>,
    SchemaMatchesType<typeof XMLWebsiteOptions, XML.XMLWebsiteOptions>,
    SchemaSatisfiesType<typeof XMLWebsiteStyle, XML.XMLWebsiteStyle>,
    SchemaMatchesType<typeof XMLWebsiteProperties, XML.XMLWebsiteProperties>,
    SchemaMatchesType<
      typeof XMLWebsiteResourceGroup,
      XML.XMLWebsiteResourceGroup
    >,
    SchemaMatchesType<typeof XMLWebsiteSegment, XML.XMLWebsiteSegment>,
    SchemaMatchesType<typeof XMLWebsiteTree, XML.XMLWebsiteTree>,
    SchemaSatisfiesType<typeof XMLTopLevelDataItem, XML.XMLDataItem>,
    SchemaMatchesType<typeof XMLItemLinks, XML.XMLItemLinks>,
    SchemaMatchesType<typeof XMLGallery, XML.XMLGallery>,
    SchemaMatchesType<typeof XMLGalleryData, XML.XMLGalleryData>,
    SchemaMatchesType<typeof XMLSetItems, XML.XMLSetItems>,
    SchemaMatchesType<typeof XMLWebsiteData, XML.XMLWebsiteData>,
  ]
>;
