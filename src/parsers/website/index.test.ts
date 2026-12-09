import * as v from "valibot";
import { describe, expect, it } from "vitest";
import type {
  XMLContent,
  XMLIdentification,
  XMLSimplifiedProperty,
  XMLString,
} from "#/xml/types.js";
import { fetchWebsite } from "#/fetchers/website.js";
import { ochreFixtureFetch } from "#/fixtures.js";
import { parseWebsite } from "#/parsers/website/index.js";
import { XMLWebsiteData as XMLWebsiteDataSchema } from "#/xml/schemas.js";

const PUBLICATION_DATE = "2026-01-01T00:00:00Z";

const UUID = {
  ochre: "10000000-0000-4000-8000-000000000000",
  project: "10000000-0000-4000-8000-000000000001",
  website: "10000000-0000-4000-8000-000000000002",
  page: "10000000-0000-4000-8000-000000000003",
  element: "10000000-0000-4000-8000-000000000004",
  linkedResource: "10000000-0000-4000-8000-000000000005",
  presentation: "10000000-0000-4000-8000-000000000006",
  component: "10000000-0000-4000-8000-000000000007",
  variant: "10000000-0000-4000-8000-000000000008",
  variable: "10000000-0000-4000-8000-000000000009",
  value: "10000000-0000-4000-8000-000000000010",
  scope: "10000000-0000-4000-8000-000000000011",
  segmentWrapper: "10000000-0000-4000-8000-000000000012",
  segmentTree: "10000000-0000-4000-8000-000000000013",
  block: "10000000-0000-4000-8000-000000000015",
  secondElement: "10000000-0000-4000-8000-000000000016",
} as const;

function xmlString(payload: string): XMLString {
  return { payload };
}

function content(payload: string): XMLContent {
  return { content: [{ lang: "eng", string: [xmlString(payload)] }] };
}

function identification(label: string): XMLIdentification {
  return { label: content(label) };
}

function property(
  label: string,
  payload: string,
  children: Array<XMLSimplifiedProperty> = [],
): XMLSimplifiedProperty {
  return {
    label: { payload: label, uuid: UUID.presentation },
    value: [{ payload, dataType: "string" }],
    property: children,
  };
}

function booleanProperty(
  label: string,
  isTrue: boolean,
): XMLSimplifiedProperty {
  return {
    label: { payload: label, uuid: UUID.presentation },
    value: [{ payload: isTrue.toString(), dataType: "boolean" }],
    property: [],
  };
}

function documentWithDirectLinkedString() {
  return {
    content: [
      {
        lang: "eng",
        string: [
          {
            links: {
              resource: [
                {
                  uuid: UUID.linkedResource,
                  publicationDateTime: PUBLICATION_DATE,
                  type: "webpage",
                  href: "https://example.com/resource",
                  identification: identification("Linked resource"),
                },
              ],
            },
            properties: {
              property: [
                {
                  label: { payload: "<missing item>", uuid: "" },
                  value: [{ payload: "--Value--", dataType: "" }],
                },
              ],
            },
            string: [xmlString("Linked callout")],
            annotation: "10000000-0000-4000-8000-000000000014",
          },
        ],
      },
    ],
  };
}

function elementResource() {
  return {
    uuid: UUID.element,
    publicationDateTime: PUBLICATION_DATE,
    identification: identification("Text element"),
    properties: {
      property: [
        property("presentation", "element", [
          property("component", "text", [property("variant", "banner")]),
        ]),
      ],
      simplify: "true",
    },
    document: documentWithDirectLinkedString(),
  };
}

function segmentTree() {
  return {
    uuid: UUID.segmentTree,
    publicationDateTime: PUBLICATION_DATE,
    identification: {
      ...identification("Embedded website"),
      abbreviation: content("embedded-website"),
    },
    properties: {
      property: [property("presentation", "website")],
      simplify: "true",
    },
  };
}

function pageResource(
  resource: Array<object> = [
    elementResource(),
    {
      uuid: UUID.segmentWrapper,
      publicationDateTime: PUBLICATION_DATE,
      segments: { tree: [segmentTree()] },
    },
  ],
) {
  return {
    uuid: UUID.page,
    publicationDateTime: PUBLICATION_DATE,
    identification: identification("Home"),
    slug: "",
    properties: {
      property: [property("presentation", "page")],
      simplify: "true",
    },
    resource,
  };
}

function websiteData(page = pageResource()) {
  return {
    result: {
      ochre: {
        uuid: UUID.ochre,
        belongsTo: "TEST",
        uuidBelongsTo: UUID.project,
        publicationDateTime: PUBLICATION_DATE,
        metadata: {
          dataset: xmlString("Dataset"),
          description: xmlString("Description"),
          publisher: xmlString("Publisher"),
          identifier: xmlString("Identifier"),
          language: [{ payload: "eng", default: "true" }],
          project: {
            uuid: UUID.project,
            identification: identification("Project"),
          },
          item: {
            identification: identification("Website"),
            category: "tree",
            type: "lesson",
          },
        },
        tree: [
          {
            uuid: UUID.website,
            publicationDateTime: PUBLICATION_DATE,
            identification: identification("Website"),
            description: content("Website description"),
            properties: {
              property: [property("presentation", "website")],
              simplify: "true",
            },
            options: {
              scopes: {
                scope: [
                  {
                    uuid: { payload: UUID.scope, type: "tree" },
                    identification: identification("Scope"),
                  },
                ],
              },
              filterContexts: [
                {
                  context: [
                    {
                      identification: identification("Filter"),
                      filterOption: "inline-displayed",
                      levels: {
                        level: [
                          {
                            payload: `${UUID.variable},${UUID.value}`,
                            dataType: "string",
                          },
                        ],
                      },
                    },
                  ],
                },
              ],
              notes: {
                note: [
                  {
                    noteNo: "1",
                    title: "Title label",
                    payload: "Browse title",
                  },
                ],
              },
            },
            styleOptions: {
              style: [
                {
                  payload: "Important",
                  variableUuid: UUID.variable,
                  valueUuid: UUID.value,
                  category: "value",
                  textColor: "#880000",
                  lucideIcon: "search",
                },
              ],
            },
            items: { resource: [page] },
          },
        ],
      },
    },
  };
}

function minimalMetadataXML(): string {
  return `
    <metadata>
      <dataset>Dataset</dataset>
      <description>Description</description>
      <publisher>Publisher</publisher>
      <identifier>Identifier</identifier>
      <language default="true">eng</language>
      <item category="tree" type="lesson">
        <identification>
          <label><content lang="eng"><string>Website</string></content></label>
        </identification>
      </item>
    </metadata>`;
}

function minimalWebsiteXML(): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<result>
  <ochre uuid="${UUID.ochre}" belongsTo="TEST" uuidBelongsTo="${UUID.project}" publicationDateTime="${PUBLICATION_DATE}">
    ${minimalMetadataXML()}
    <tree uuid="${UUID.website}" publicationDateTime="${PUBLICATION_DATE}">
      <identification>
        <label><content lang="eng"><string>Website</string></content></label>
      </identification>
      <properties simplify="true">
        <property>
          <label uuid="${UUID.presentation}">presentation</label>
          <value dataType="string">website</value>
        </property>
      </properties>
      <items>
        <resource uuid="${UUID.page}" slug="" publicationDateTime="${PUBLICATION_DATE}">
          <identification>
            <label><content lang="eng"><string>Home</string></content></label>
          </identification>
          <properties simplify="true">
            <property>
              <label uuid="${UUID.presentation}">presentation</label>
              <value dataType="string">page</value>
            </property>
          </properties>
        </resource>
      </items>
    </tree>
  </ochre>
</result>`;
}

function protectedWebsiteXML(
  privacy: "password" | "credentials-ochre",
): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<result>
  <ochre uuid="${UUID.ochre}" belongsTo="TEST" uuidBelongsTo="${UUID.project}" publicationDateTime="${PUBLICATION_DATE}">
    ${minimalMetadataXML()}
    <tree uuid="${UUID.website}" publicationDateTime="${PUBLICATION_DATE}">
      <identification>
        <label><content lang="eng"><string>Protected Site</string></content></label>
      </identification>
      <properties simplify="true">
        <property>
          <label uuid="${UUID.presentation}">presentation</label>
          <value dataType="string">website</value>
          <property>
            <label uuid="${UUID.presentation}">privacy</label>
            <value dataType="string">${privacy}</value>
          </property>
        </property>
      </properties>
      <items>
        <resource uuid="${UUID.page}" slug="" publicationDateTime="${PUBLICATION_DATE}">
          <identification>
            <label><content lang="eng"><string>Home</string></content></label>
          </identification>
          <properties simplify="true">
            <property>
              <label uuid="${UUID.presentation}">presentation</label>
              <value dataType="string">page</value>
            </property>
          </properties>
        </resource>
      </items>
    </tree>
  </ochre>
</result>`;
}

function makeFetchMock(
  websiteXml: string,
  securityStatus = 200,
): {
  fetch: (
    input: string | URL | Request,
    init?: RequestInit,
  ) => Promise<Response>;
  calls: Array<{ url: string; init?: RequestInit }>;
} {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  return {
    calls,
    fetch: async (input, init) => {
      const url = input.toString();
      calls.push({ url, init });
      if (url.includes("xquery")) {
        return new Response(websiteXml);
      }
      return new Response(null, { status: securityStatus });
    },
  };
}

function parseBlock(
  blockProperties: Array<XMLSimplifiedProperty>,
  resource: Array<object> = [elementResource()],
) {
  const rawData = websiteData(
    pageResource([
      {
        uuid: UUID.block,
        publicationDateTime: PUBLICATION_DATE,
        identification: identification("Block"),
        properties: { property: blockProperties, simplify: "true" },
        resource,
      },
    ]),
  );

  const parsedSchema = v.safeParse(XMLWebsiteDataSchema, rawData);
  if (!parsedSchema.success) {
    throw new Error("Website XML fixture should satisfy the schema");
  }

  const page = parseWebsite(parsedSchema.output, {
    languages: ["eng"] as const,
  }).items[0];
  if (page?.type !== "page") {
    throw new Error("Expected first Website item to be a page");
  }

  const block = page.items[0];
  if (block?.type !== "block") {
    throw new Error("Expected first page item to be a block");
  }

  return block;
}

function accordionSettings(block: ReturnType<typeof parseBlock>) {
  const settings: Record<string, unknown> = {};
  for (const [device, properties] of Object.entries(block.properties)) {
    if (properties.layout !== "accordion") {
      throw new Error(`Expected the ${device} layout to be an accordion`);
    }
    settings[device] = properties.accordion;
  }

  return settings;
}

describe("parseWebsite", () => {
  it("parses Website XML options, simplified properties, segment wrappers, and direct linked text", () => {
    const rawData = websiteData();
    const parsedSchema = v.safeParse(XMLWebsiteDataSchema, rawData);
    expect(parsedSchema.success).toBe(true);
    if (!parsedSchema.success) {
      throw new Error("Website XML fixture should satisfy the schema");
    }

    const website = parseWebsite(parsedSchema.output, {
      languages: ["eng"] as const,
    });

    expect(website.uuid).toBe(UUID.website);
    expect(website.belongsTo).toStrictEqual({
      uuid: UUID.project,
      abbreviation: "TEST",
    });
    expect(website.description?.getText("eng")).toBe("Website description");
    expect(website.properties.options.scopes?.[0]?.uuid).toBe(UUID.scope);
    expect(website.properties.options.labels.title?.getText("eng")).toBe(
      "Browse title",
    );
    expect(website.properties.options.stylesheets.properties[0]).toMatchObject({
      uuid: UUID.value,
      variableUuid: UUID.variable,
      category: "propertyValue",
      icon: "search",
    });

    const filter = website.properties.options.contextTree?.filter[0];
    expect(filter?.filterType).toBe("property");
    expect(filter?.isInlineDisplayed).toBe(true);
    expect(filter?.context).toStrictEqual([
      { variableUuid: UUID.variable, valueUuid: UUID.value },
    ]);

    const page = website.items[0];
    if (page?.type !== "page") {
      throw new Error("Expected first Website item to be a page");
    }

    expect(page.slug).toBe("");
    expect(page.items).toHaveLength(1);

    const element = page.items[0];
    if (element?.type !== "element") {
      throw new Error("Expected first page item to be an element");
    }
    if (element.component !== "text") {
      throw new Error("Expected first element to be a text component");
    }

    expect(element.variant).toStrictEqual({ name: "banner" });
    expect(element.content.getRichText("eng")).toContain(
      '<ExternalLink href="https://example.com/resource">Linked callout</ExternalLink>',
    );
  });

  it("resolves a stack block for every device and keeps every item in order", () => {
    const block = parseBlock(
      [
        property("presentation", "block", [
          property("layout", "stack"),
          property("overwrite-mobile", "block", [
            property("layout", "vertical"),
          ]),
        ]),
      ],
      [elementResource(), { ...elementResource(), uuid: UUID.secondElement }],
    );

    expect(block.properties).toStrictEqual({
      desktop: { layout: "stack", wrap: "nowrap", spacing: null, gap: null },
      tablet: { layout: "stack", wrap: "nowrap", spacing: null, gap: null },
      mobile: { layout: "vertical", wrap: "nowrap", spacing: null, gap: null },
    });
    expect(block.items.map((item) => item.uuid)).toStrictEqual([
      UUID.element,
      UUID.secondElement,
    ]);
  });

  it("stacks a horizontal block on mobile unless the mobile overwrite sets a layout", () => {
    const stacked = parseBlock([
      property("presentation", "block", [
        property("layout", "horizontal"),
        property("gap", "1rem"),
        property("overwrite-tablet", "block", [property("gap", "2rem")]),
      ]),
    ]);

    expect(stacked.properties.desktop).toMatchObject({
      layout: "horizontal",
      gap: "1rem",
    });
    expect(stacked.properties.tablet).toMatchObject({
      layout: "horizontal",
      gap: "2rem",
    });
    expect(stacked.properties.mobile).toMatchObject({
      layout: "vertical",
      gap: "1rem",
    });

    const horizontal = parseBlock([
      property("presentation", "block", [
        property("layout", "horizontal"),
        property("overwrite-mobile", "block", [
          property("layout", "horizontal"),
        ]),
      ]),
    ]);

    expect(horizontal.properties.mobile.layout).toBe("horizontal");
  });

  it("collapses an accordion only on tablet and mobile when it leaves the accordion settings unset", () => {
    const block = parseBlock([
      property("presentation", "block", [property("layout", "accordion")]),
    ]);

    expect(accordionSettings(block)).toStrictEqual({
      desktop: {
        isEnabled: false,
        isExpandedByDefault: true,
        isSidebarDisplayed: false,
      },
      tablet: {
        isEnabled: true,
        isExpandedByDefault: true,
        isSidebarDisplayed: false,
      },
      mobile: {
        isEnabled: true,
        isExpandedByDefault: true,
        isSidebarDisplayed: false,
      },
    });
  });

  it("applies an accordion's explicit settings on every device and shows the sidebar on smaller devices only when their overwrite asks", () => {
    const block = parseBlock([
      property("presentation", "block", [
        property("layout", "accordion"),
        booleanProperty("accordion-enabled", true),
        booleanProperty("accordion-expanded", false),
        booleanProperty("accordion-sidebar-displayed", true),
        property("overwrite-tablet", "block", [
          booleanProperty("accordion-enabled", false),
        ]),
        property("overwrite-mobile", "block", [
          booleanProperty("accordion-sidebar-displayed", true),
        ]),
      ]),
    ]);

    expect(accordionSettings(block)).toStrictEqual({
      desktop: {
        isEnabled: true,
        isExpandedByDefault: false,
        isSidebarDisplayed: true,
      },
      tablet: {
        isEnabled: false,
        isExpandedByDefault: false,
        isSidebarDisplayed: false,
      },
      mobile: {
        isEnabled: true,
        isExpandedByDefault: false,
        isSidebarDisplayed: true,
      },
    });
  });

  it("parses accordion items when only one device uses the accordion layout", () => {
    const block = parseBlock(
      [
        property("presentation", "block", [
          property("layout", "vertical"),
          property("overwrite-mobile", "block", [
            property("layout", "accordion"),
          ]),
        ]),
      ],
      [
        {
          ...elementResource(),
          resource: [{ ...elementResource(), uuid: UUID.secondElement }],
        },
      ],
    );

    expect(block.properties.desktop.layout).toBe("vertical");
    expect(block.properties.mobile).toMatchObject({
      layout: "accordion",
      accordion: { isEnabled: true },
    });
    expect(block.items[0]?.type).toBe("accordion-item");
  });

  it("merges the tablet and mobile styles over the base styles", () => {
    const block = parseBlock([
      property("presentation", "block"),
      property("presentation", "css", [
        property("color", "red"),
        property("padding", "1rem"),
      ]),
      property("presentation", "css-mobile", [property("padding", "0")]),
    ]);

    expect(block.cssStyles).toStrictEqual({
      desktop: { color: "red", padding: "1rem" },
      tablet: { color: "red", padding: "1rem" },
      mobile: { color: "red", padding: "0" },
    });
  });
});

describe("fetchWebsite", () => {
  it("fetches Website XML by normalized abbreviation and parses it", async () => {
    const mock = ochreFixtureFetch(minimalWebsiteXML());

    const result = await fetchWebsite(" TEST-WEBSITE ", { fetch: mock.fetch });

    expect(result.error).toBeNull();
    if (result.website == null) {
      throw new Error("Expected fetchWebsite to parse the XML response");
    }

    expect(mock.requests[0]!.body).toContain('"test-website"');
    expect(mock.requests[0]!.body).toContain("local:omit-supplemental(");
    expect(mock.requests[0]!.url).toContain("xsl=none");
    expect(result.website.uuid).toBe(UUID.website);
    expect(result.website.items[0]?.type).toBe("page");
    expect(result.protectedWebsite).toBeNull();
  });

  it("returns protectedWebsite with minimal info for a password-protected site when no credentials are given", async () => {
    const mock = makeFetchMock(protectedWebsiteXML("password"));
    const result = await fetchWebsite("test-website", { fetch: mock.fetch });

    expect(result.error).toBeNull();
    expect(result.website).toBeNull();
    expect(result.protectedWebsite).not.toBeNull();
    expect(result.protectedWebsite?.uuid).toBe(UUID.website);
    expect(result.protectedWebsite?.properties.privacy).toBe("password");
    expect(result.protectedWebsite?.identification.label.getText("eng")).toBe(
      "Protected Site",
    );
    expect(mock.calls).toHaveLength(1);
  });

  it("returns protectedWebsite with minimal info for an OCHRE-credentials-protected site when no credentials are given", async () => {
    const mock = makeFetchMock(protectedWebsiteXML("credentials-ochre"));
    const result = await fetchWebsite("test-website", { fetch: mock.fetch });

    expect(result.error).toBeNull();
    expect(result.website).toBeNull();
    expect(result.protectedWebsite?.properties.privacy).toBe(
      "credentials-ochre",
    );
    expect(mock.calls).toHaveLength(1);
  });

  it("validates a shared password and returns the full website on success", async () => {
    const mock = makeFetchMock(protectedWebsiteXML("password"), 200);
    const result = await fetchWebsite("test-website", {
      fetch: mock.fetch,
      credentials: "correct-password",
    });

    expect(result.error).toBeNull();
    expect(result.protectedWebsite).toBeNull();
    expect(result.website?.uuid).toBe(UUID.website);
    expect(result.website?.properties.privacy).toBe("password");

    expect(mock.calls).toHaveLength(2);
    const securityCall = mock.calls[1]!;
    expect(securityCall.init?.method).toBe("POST");
    expect(securityCall.init?.headers).toMatchObject({
      "Content-Type": "application/json",
    });

    const body = JSON.parse(securityCall.init?.body as string) as unknown;
    expect(body).toMatchObject({
      uuid: UUID.website,
      data: { security: { validate: "correct-password" } },
    });
  });

  it("validates OCHRE credentials and sends both validate and userOCHRE in the security request", async () => {
    const mock = makeFetchMock(protectedWebsiteXML("credentials-ochre"), 200);
    const result = await fetchWebsite("test-website", {
      fetch: mock.fetch,
      credentials: { username: "john", password: "secret" },
    });

    expect(result.error).toBeNull();
    expect(result.website?.uuid).toBe(UUID.website);

    const body = JSON.parse(mock.calls[1]!.init?.body as string) as unknown;
    expect(body).toMatchObject({
      uuid: UUID.website,
      data: { security: { validate: "secret", userOCHRE: "john" } },
    });
  });

  it("returns an error when credentials are invalid (403 from security endpoint)", async () => {
    const mock = makeFetchMock(protectedWebsiteXML("password"), 403);
    const result = await fetchWebsite("test-website", {
      fetch: mock.fetch,
      credentials: "wrong-password",
    });

    expect(result.website).toBeNull();
    expect(result.protectedWebsite).toBeNull();
    expect(result.error).not.toBeNull();
    expect(mock.calls).toHaveLength(2);
  });

  it("returns an error when the initial fetch fails", async () => {
    const result = await fetchWebsite("test-website", {
      fetch: async () =>
        new Response(null, {
          status: 500,
          statusText: "Internal Server Error",
        }),
    });

    expect(result.website).toBeNull();
    expect(result.protectedWebsite).toBeNull();
    expect(result.error).not.toBeNull();
  });
});
