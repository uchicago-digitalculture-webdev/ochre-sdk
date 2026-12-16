import { describe, expect, it } from "vitest";
import type { ParserOptions } from "#/parsers/helpers.js";
import type { ItemLinks, SimplifiedProperty } from "#/types/index.js";
import type { WebElementComponent } from "#/types/website.js";
import type {
  XMLIdentification,
  XMLSimplifiedProperty,
  XMLWebsiteResource,
} from "#/xml/types.js";
import {
  parseIdentification,
  parseLinks,
  parseSimplifiedProperties,
} from "#/parsers/index.js";
import { MultilingualString } from "#/parsers/multilingual.js";
import { parseBounds } from "#/parsers/website/bounds.js";
import {
  parseWebTitle,
  WEB_ELEMENT_COMPONENT_PARSERS,
} from "#/parsers/website/components.js";
import { websitePresentationReader } from "#/parsers/website/reader.js";

const OPTIONS: ParserOptions<readonly ["eng"]> = {
  languages: ["eng"] as const,
  defaultLanguage: "eng",
};

const PAGE_UUID = "10000000-0000-4000-8000-000000000001";
const IMAGE_UUID = "10000000-0000-4000-8000-000000000002";
const LABEL_UUID = "10000000-0000-4000-8000-000000000003";

function identification(label: string): XMLIdentification {
  return {
    label: { content: [{ lang: "eng", string: [{ payload: label }] }] },
  };
}

type XMLPropertyValue = NonNullable<XMLSimplifiedProperty["value"]>[number];

function property(
  label: string,
  value: XMLPropertyValue | string,
  children: Array<XMLSimplifiedProperty> = [],
): XMLSimplifiedProperty {
  return {
    label: { payload: label, uuid: LABEL_UUID },
    value: [typeof value === "string" ? { payload: value } : value],
    property: children,
  };
}

/**
The six-field bag every component parser takes, with nothing around it

There is no `ochre` envelope, no website tree and no page here: narrowing
the parsers to the page slug map is what makes that possible.
*/
function parameters(options: {
  component: string;
  componentProperties?: Array<XMLSimplifiedProperty>;
  links?: XMLWebsiteResource["links"];
  pageSlugs?: ReadonlyMap<string, string>;
}) {
  const elementResource: XMLWebsiteResource = {
    uuid: "10000000-0000-4000-8000-000000000000",
    identification: identification("Element"),
    links: options.links,
  };

  const parsed: Array<SimplifiedProperty<readonly ["eng"]>> =
    parseSimplifiedProperties(
      {
        property: [
          property(
            "component",
            options.component,
            options.componentProperties ?? [],
          ),
        ],
      },
      OPTIONS,
    );
  const componentProperty = parsed[0]!;

  const websiteLinks: ItemLinks<readonly ["eng"]> = parseLinks(
    elementResource.links,
    OPTIONS,
  );

  return {
    componentProperty,
    componentReader: websitePresentationReader(componentProperty.properties),
    presentationReader: websitePresentationReader(parsed),
    elementResource,
    websiteLinks,
    options: OPTIONS,
    pageSlugs: options.pageSlugs,
    componentDefaults: {},
  };
}

function pageSizes(...sizes: Array<string>): XMLSimplifiedProperty {
  return {
    label: { payload: "page-size", uuid: LABEL_UUID },
    value: sizes.map((size) => ({ payload: size, dataType: "integer" })),
  };
}

describe("web element component parsers", () => {
  it("reads a flat component from its defaults table", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS["empty-space"](
      parameters({
        component: "empty-space",
        componentProperties: [
          property("height", { payload: "20", uuid: LABEL_UUID }),
          property("width", "50%"),
        ],
      }),
    );

    expect(component).toStrictEqual({
      component: "empty-space",
      height: "20",
      width: "50%",
    });
  });

  it("resolves a button target through the page slug map", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS.button(
      parameters({
        component: "button",
        componentProperties: [
          property("link-to", {
            payload: "about",
            uuid: PAGE_UUID,
            slug: "about",
          }),
        ],
        pageSlugs: new Map([[PAGE_UUID, "docs/about"]]),
      }),
    );

    expect(component).toMatchObject({
      component: "button",
      href: "docs/about",
      isExternal: false,
      isRelative: true,
    });
  });

  it("falls back to the raw slug when no page slug map is supplied", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS.button(
      parameters({
        component: "button",
        componentProperties: [
          property("link-to", {
            payload: "about",
            uuid: PAGE_UUID,
            slug: "about",
          }),
        ],
      }),
    );

    expect(component).toMatchObject({ component: "button", href: "about" });
  });

  it("builds every linked image the same way", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS.image(
      parameters({
        component: "image",
        links: {
          resource: [
            {
              uuid: IMAGE_UUID,
              type: "image",
              identification: identification("Photo"),
              image: { width: 120, height: 80 },
            },
          ],
        },
      }),
    );

    expect(component).toMatchObject({
      component: "image",
      images: [{ uuid: IMAGE_UUID, width: 120, height: 80, quality: "high" }],
      captionSources: ["name"],
    });
  });

  it("reads every caption source in order, once each", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS.image(
      parameters({
        component: "image",
        componentProperties: [
          property("source-caption", "description"),
          property("source-caption", "name"),
          property("source-caption", "description"),
          property("source-caption", "unknown"),
        ],
        links: {
          resource: [
            {
              uuid: IMAGE_UUID,
              type: "image",
              identification: {
                ...identification("Photo"),
                abbreviation: {
                  content: [{ lang: "eng", string: [{ payload: "Ph." }] }],
                },
              },
              image: { width: 120, height: 80 },
            },
          ],
        },
      }),
    );

    expect(component).toMatchObject({
      component: "image",
      captionSources: ["description", "name"],
    });
    expect(
      component.component === "image"
        ? component.images[0]?.abbreviation?.getText("eng")
        : null,
    ).toBe("Ph.");
  });

  it("reads a collection's image settings over their defaults", () => {
    const links = {
      set: [{ uuid: PAGE_UUID, identification: identification("Set") }],
    };

    const unset = WEB_ELEMENT_COMPONENT_PARSERS.collection(
      parameters({ component: "collection", links }),
    );
    expect(unset).toMatchObject({
      image: {
        layout: "start",
        fit: "fit",
        alignment: null,
        aspectRatio: null,
        isPlaceholderDisplayed: true,
      },
    });

    const component = WEB_ELEMENT_COMPONENT_PARSERS.collection(
      parameters({
        component: "collection",
        componentProperties: [
          property("image-layout", "top"),
          property("image-fit", "fill"),
          property("image-aspect-ratio", "panorama"),
        ],
        links,
      }),
    );
    expect(component).toMatchObject({
      image: {
        layout: "top",
        fit: "fill",
        alignment: null,
        aspectRatio: "panorama",
        isPlaceholderDisplayed: true,
      },
    });
  });

  it("reads a collection's container from its Set or Tree links", () => {
    const set = { uuid: PAGE_UUID, identification: identification("Set") };
    const tree = { uuid: IMAGE_UUID, identification: identification("Tree") };

    expect(
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({ component: "collection", links: { set: [set] } }),
      ),
    ).toMatchObject({ container: "set", linkUuids: [PAGE_UUID] });

    expect(
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({ component: "collection", links: { tree: [tree] } }),
      ),
    ).toMatchObject({ container: "tree", linkUuids: [IMAGE_UUID] });

    expect(() =>
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({
          component: "collection",
          links: { set: [set], tree: [tree] },
        }),
      ),
    ).toThrow("Set and Tree links cannot be mixed");

    expect(() =>
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({ component: "collection" }),
      ),
    ).toThrow("Set or Tree links not found");
  });

  it("reads a collection's filter panel settings", () => {
    const links = {
      set: [{ uuid: PAGE_UUID, identification: identification("Set") }],
    };

    expect(
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({ component: "collection", links }),
      ),
    ).toMatchObject({
      filter: {
        isPanelDisplayed: false,
        panelPosition: "sidebar",
        panelSort: "default",
      },
    });

    expect(
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({
          component: "collection",
          componentProperties: [
            property("filter-panel-displayed", {
              payload: "true",
              dataType: "boolean",
            }),
            property("filter-panel-position", "top"),
            property("filter-panel-sort", "alphabetical"),
            property("filter-panel-result-counts-displayed", {
              payload: "false",
              dataType: "boolean",
            }),
          ],
          links,
        }),
      ),
    ).toMatchObject({
      filter: {
        isPanelDisplayed: true,
        panelPosition: "top",
        panelSort: "alphabetical",
        isPanelHelpTooltipsDisplayed: true,
        isPanelResultCountsDisplayed: false,
      },
    });
  });

  it("reads a collection's page sizes per device", () => {
    const links = {
      set: [{ uuid: PAGE_UUID, identification: identification("Set") }],
    };

    function collection(componentProperties: Array<XMLSimplifiedProperty>) {
      return WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({ component: "collection", componentProperties, links }),
      );
    }

    expect(collection([])).toMatchObject({
      pageSizes: { desktop: [], tablet: [], mobile: [] },
    });

    expect(
      collection([pageSizes("24", "12", "24", "0", "1000", "48")]),
    ).toMatchObject({
      pageSizes: {
        desktop: [24, 12, 48],
        tablet: [24, 12, 48],
        mobile: [24, 12, 48],
      },
    });

    expect(
      collection([
        pageSizes("48", "96"),
        property("overwrite-mobile", "collection", [pageSizes("8")]),
      ]),
    ).toMatchObject({
      pageSizes: { desktop: [48, 96], tablet: [48, 96], mobile: [8] },
    });

    expect(
      collection([
        property("overwrite-tablet", "collection", [pageSizes("16")]),
      ]),
    ).toMatchObject({ pageSizes: { desktop: [], tablet: [16], mobile: [] } });
  });

  it("shows the top pagination unless a collection turns it off", () => {
    const links = {
      set: [{ uuid: PAGE_UUID, identification: identification("Set") }],
    };

    expect(
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({ component: "collection", links }),
      ),
    ).toMatchObject({ isTopPaginationDisplayed: true });

    expect(
      WEB_ELEMENT_COMPONENT_PARSERS.collection(
        parameters({
          component: "collection",
          componentProperties: [
            property("top-pagination-displayed", {
              payload: "false",
              dataType: "boolean",
            }),
          ],
          links,
        }),
      ),
    ).toMatchObject({ isTopPaginationDisplayed: false });
  });

  it("names a title after its linked items when asked to", () => {
    const linkedName = MultilingualString.create(
      "eng",
      "UGAR 20101",
      OPTIONS.languages,
    );
    const ownIdentification = parseIdentification(
      identification("Images"),
      OPTIONS,
    );

    function title(children: Array<XMLSimplifiedProperty>) {
      return parseWebTitle(
        parseSimplifiedProperties(
          { property: [property("presentation", "title", children)] },
          OPTIONS,
        ),
        ownIdentification,
        { isNameDisplayed: true },
        () => linkedName,
      );
    }

    expect(title([]).label.getText("eng")).toBe("Images");
    expect(
      title([
        property("name-from-links", { payload: "true", dataType: "boolean" }),
      ]).label.getText("eng"),
    ).toBe("UGAR 20101");
  });

  it("reads an index's tree link, variant, and display settings", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS.index(
      parameters({
        component: "index",
        componentProperties: [
          property("variant", "tabs-vertical"),
          property("description-displayed", {
            payload: "true",
            dataType: "boolean",
          }),
          property("sidebar-displayed", {
            payload: "true",
            dataType: "boolean",
          }),
        ],
        links: {
          tree: [{ uuid: PAGE_UUID, identification: identification("Index") }],
        },
      }),
    );

    expect(component).toStrictEqual({
      component: "index",
      linkUuid: PAGE_UUID,
      variant: "tabs-vertical",
      isFilterInputDisplayed: false,
      isDescriptionDisplayed: true,
      isAbbreviationDisplayed: false,
      isSidebarDisplayed: true,
    });
  });

  it("falls back to the default index variant for an unassigned one", () => {
    const component = WEB_ELEMENT_COMPONENT_PARSERS.index(
      parameters({
        component: "index",
        componentProperties: [property("variant", "<unassigned>")],
        links: {
          tree: [{ uuid: PAGE_UUID, identification: identification("Index") }],
        },
      }),
    );

    expect(component).toMatchObject({ component: "index", variant: "default" });
  });

  it("names the component and the element when a required link is missing", () => {
    expect(() =>
      WEB_ELEMENT_COMPONENT_PARSERS.map(parameters({ component: "map" })),
    ).toThrow(/Map link not found for component “map”/);
  });

  it("covers every component OCHRE can name", () => {
    const componentNames: Array<WebElementComponent["component"]> = Object.keys(
      WEB_ELEMENT_COMPONENT_PARSERS,
    ) as Array<WebElementComponent["component"]>;

    expect(componentNames).toHaveLength(21);
  });
});

describe("parseBounds", () => {
  it("parses the semicolon form", () => {
    expect(parseBounds("1,2;3,4")).toStrictEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("parses the JSON form", () => {
    expect(parseBounds(" [[1,2],[3,4]]")).toStrictEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("rejects malformed JSON", () => {
    expect(() => parseBounds("[[1,2],")).toThrow(/Invalid bounds/);
  });

  it("rejects JSON that is not a pair of number pairs", () => {
    expect(() => parseBounds('[["a","b"],[3,4]]')).toThrow(/Invalid bounds/);
  });

  it("rejects a pair that is not numeric", () => {
    expect(() => parseBounds("1,2;3,x")).toThrow(/Invalid bounds/);
  });

  it("rejects a pair of the wrong length", () => {
    expect(() => parseBounds("1,2,3;4,5")).toThrow(/Invalid bounds/);
  });
});
