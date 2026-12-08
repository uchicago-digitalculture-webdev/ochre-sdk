import { describe, expect, it } from "vitest";
import { fetchGallery } from "#/fetchers/gallery.js";
import { fetchItemChildren } from "#/fetchers/item-children.js";
import { fetchItemHasOcr } from "#/fetchers/item-has-ocr.js";
import { fetchItemLinks } from "#/fetchers/item-links.js";
import { fetchItemOcrData } from "#/fetchers/item-ocr-data.js";
import { fetchItem } from "#/fetchers/item.js";
import { fetchTreeIndex } from "#/fetchers/tree/tree-index.js";
import { fetchWebsiteMetadata } from "#/fetchers/website-metadata.js";
import { ochreFixtureFetch } from "#/fixtures.js";

const ITEM_UUID = "10000000-0000-4000-8000-000000000000";
const CHILD_UUID = "10000000-0000-4000-8000-000000000001";
const PAGE_UUID = "10000000-0000-4000-8000-000000000002";

function ochre(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<result><ochre uuid="${ITEM_UUID}" belongsTo="TEST" uuidBelongsTo="${ITEM_UUID}" publicationDateTime="2026-01-01T00:00:00Z">${body}</ochre></result>`;
}

function linkedResourceXML(label: string): string {
  return `<resource uuid="${CHILD_UUID}">
  <identification><label><content lang="eng"><string>${label}</string></content></label></identification>
</resource>`;
}

describe("fetchItemLinks", () => {
  it("posts a query branching on every collection category alias and parses the links", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<items>${linkedResourceXML("Linked")}</items>`),
    );

    const result = await fetchItemLinks(ITEM_UUID, { fetch: mock.fetch });

    expect(result.error).toBeNull();
    expect(result.items?.[0]?.uuid).toBe(CHILD_UUID);

    const body = mock.requests[0]!.body;
    expect(body).toContain(`let $item-uuid := "${ITEM_UUID}"`);
    expect(body).toContain("$source-items/observations/observation/links/*");
    expect(body).toContain('fn:collection("ochre/resource")');
    expect(body).toContain("local:omit-supplemental(");
  });

  it("reports an invalid UUID without reaching the network", async () => {
    const mock = ochreFixtureFetch("");

    const result = await fetchItemLinks("not-a-uuid", { fetch: mock.fetch });

    expect(result.items).toBeNull();
    expect(result.error).not.toBeNull();
    expect(mock.requests).toHaveLength(0);
  });
});

describe("fetchItemChildren", () => {
  it("posts a child query for the requested item and parses the children", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<items>${linkedResourceXML("Child")}</items>`),
    );

    const result = await fetchItemChildren(ITEM_UUID, { fetch: mock.fetch });

    expect(result.error).toBeNull();
    expect(result.items?.[0]?.uuid).toBe(CHILD_UUID);
    expect(mock.requests[0]!.body).toContain(ITEM_UUID);
  });
});

describe("fetchGallery", () => {
  it("parses a gallery projection and posts the project abbreviation", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<gallery maxLength="1">
  <project uuid="${ITEM_UUID}">
    <identification><label><content lang="eng"><string>Project</string></content></label></identification>
  </project>
  <item uuid="${ITEM_UUID}" category="resource">
    <identification><label><content lang="eng"><string>Item</string></content></label></identification>
  </item>
  ${linkedResourceXML("Gallery resource")}
</gallery>`),
    );

    const result = await fetchGallery(
      { uuid: ITEM_UUID, page: 1, perPage: 10 },
      { fetch: mock.fetch },
    );

    expect(result.error).toBeNull();
    expect(result.gallery?.resources[0]?.uuid).toBe(CHILD_UUID);
    expect(result.gallery?.maxLength).toBe(1);
    expect(mock.requests[0]!.body).toContain(ITEM_UUID);
  });
});

function itemXML(category: string, body: string): string {
  return ochre(`<metadata>
  <dataset>TEST</dataset>
  <description>Test</description>
  <publisher>TEST</publisher>
  <identifier>${ITEM_UUID}</identifier>
  <language default="true">eng</language>
  <item category="${category}" type="" uuid="${ITEM_UUID}">
    <identification><label><content xml:lang="eng"><string>Item</string></content></label></identification>
  </item>
</metadata>
<${category} uuid="${ITEM_UUID}" publicationDateTime="2026-01-01T00:00:00Z">${body}</${category}>`);
}

describe("fetchItem for text, dictionary, and writing system units", () => {
  it("parses a script unit with its allographs and a note linking to another script unit", async () => {
    const mock = ochreFixtureFetch(
      itemXML(
        "scriptUnit",
        `<identification>
  <label><content xml:lang="eng"><string>X6</string></content></label>
  <abbreviation><content xml:lang="eng"><string>0x133D6</string></content></abbreviation>
</identification>
<description><content xml:lang="eng"><string>a round loaf</string></content></description>
<properties><property>
  <label uuid="${PAGE_UUID}"><content xml:lang="eng"><string>Script unit shape</string></content></label>
  <value uuid="${CHILD_UUID}" category="propertyValue" dataType="xs:string"><content xml:lang="eng"><string>Low narrow</string></content></value>
</property></properties>
<notes><note noteNo="0"><content xml:lang="eng">
  <string whitespace="trailing">Apt to be confused with</string>
  <string><links><scriptUnit uuid="${CHILD_UUID}" publicationDateTime="2026-01-01T00:00:00Z">
    <identification><label><content xml:lang="eng"><string>N9</string></content></label></identification>
    <reading uuid="" type="">N9</reading>
  </scriptUnit></links></string>
</content></note></notes>
<links><scriptUnit uuid="${CHILD_UUID}" publicationDateTime="2026-01-01T00:00:00Z">
  <identification><label><content xml:lang="eng"><string>A1</string></content></label></identification>
  <reading uuid="${PAGE_UUID}" type="phonogram">s</reading>
</scriptUnit></links>
<allographs><allograph>
  <identification fontURI="CleoVwxy" fontIndex_decimal="189" fontIndex_hexadecimal="&amp;#xbd;"><label>𓏖</label></identification>
  <svg>
    <polyline fill="none" stroke-width="3" stroke="#800000" points="70,63 70,64 71,65"><animate dur="1"/></polyline>
    <polyline fill="none" stroke-width="3" stroke="#800000" points=""><animate dur="5"/></polyline>
  </svg>
</allograph></allographs>`,
      ),
    );

    const result = await fetchItem(ITEM_UUID, { fetch: mock.fetch });

    expect(result.error).toBeNull();
    const item = result.item;
    if (item?.category !== "scriptUnit") {
      throw new Error("Expected a script unit");
    }

    expect(item.identification.label.getText("eng")).toBe("X6");
    expect(item.identification.abbreviation?.getText("eng")).toBe("0x133D6");
    expect(item.description?.getText("eng")).toBe("a round loaf");
    expect(item.properties).toHaveLength(1);
    expect(item.notes[0]?.content.getRichText("eng")).toContain(
      `<InternalLink uuid="${CHILD_UUID}">N9</InternalLink>`,
    );
    expect(item.links[0]).toMatchObject({
      category: "scriptUnit",
      uuid: CHILD_UUID,
      reading: { uuid: PAGE_UUID, type: "phonogram", text: "s" },
    });
    expect(item.allographs).toHaveLength(1);
    expect(item.allographs[0]).toMatchObject({
      font: { name: "CleoVwxy", characterIndex: 189 },
      strokes: [
        {
          points: [
            { x: 70, y: 63 },
            { x: 70, y: 64 },
            { x: 71, y: 65 },
          ],
          color: "#800000",
          width: 3,
        },
      ],
    });
    expect(item.allographs[0]?.label?.getText("eng")).toBe("𓏖");
  });

  it.each(["dictionaryUnit", "discourseUnit", "epigraphicUnit"] as const)(
    "parses a %s with the fields every item can publish",
    async (category) => {
      const mock = ochreFixtureFetch(
        itemXML(
          category,
          `<identification><label><content xml:lang="eng"><string>wí:gi</string></content></label></identification>
<properties><property>
  <label uuid="${PAGE_UUID}"><content xml:lang="eng"><string>Classification</string></content></label>
  <value uuid="${CHILD_UUID}" category="propertyValue" dataType="xs:string"><content xml:lang="eng"><string>Lemma</string></content></value>
</property></properties>
<links>${linkedResourceXML("Linked")}</links>
<notes><note noteNo="0"><content xml:lang="eng"><string>A note</string></content></note></notes>
<events><event><label><content xml:lang="eng"><string>Recorded</string></content></label></event></events>
<periods><period type="BC/AD" uuid="${PAGE_UUID}" publicationDateTime="2026-01-01T00:00:00Z"><identification><label><content xml:lang="eng"><string>18th century CE</string></content></label></identification></period></periods>
<bibliographies><bibliography uuid="${PAGE_UUID}" n="0" publicationDateTime="2026-01-01T00:00:00Z"><identification><label><content xml:lang="eng"><string>Quarterly List of Publications</string></content></label></identification></bibliography></bibliographies>
<coordinates><coord type="point" latitude="55.95483" longitude="-3.21006"/></coordinates>`,
        ),
      );

      const result = await fetchItem(ITEM_UUID, {
        category,
        fetch: mock.fetch,
      });

      expect(result.error).toBeNull();
      expect(result.item).toMatchObject({ category, uuid: ITEM_UUID });
      expect(result.item?.identification.label.getText("eng")).toBe("wí:gi");
      expect(result.item?.properties).toHaveLength(1);
      expect(result.item?.links[0]?.uuid).toBe(CHILD_UUID);
      expect(result.item?.notes).toHaveLength(1);
      expect(result.item?.events[0]?.label.getText("eng")).toBe("Recorded");
      expect(result.item?.periods[0]?.identification.label.getText("eng")).toBe(
        "18th century CE",
      );
      expect(
        result.item?.bibliographies[0]?.identification.label.getText("eng"),
      ).toBe("Quarterly List of Publications");
      expect(result.item?.coordinates).toHaveLength(1);
      expect(result.item?.image).toBeNull();
    },
  );
});

describe("fetchTreeIndex", () => {
  it("keeps headings and nested items in Tree order with their index fields", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<treeIndex found="true">
  <indexEntry kind="heading" name="Man and his occupations" abbreviation="A">
    <indexEntry kind="item" category="scriptUnit" uuid="${CHILD_UUID}">
      <identification><label><content lang="eng"><string>A1</string></content></label></identification>
      <description><content lang="eng"><string>seated man</string></content></description>
    </indexEntry>
  </indexEntry>
  <indexEntry kind="item" category="resource" uuid="${PAGE_UUID}" type="externalDocument">
    <identification><label><content lang="eng"><string>Volume</string></content></label></identification>
    <description/>
    <indexEntry kind="item" category="value" uuid="${ITEM_UUID}">
      <identification><label><content lang="eng"><string>Chapter</string></content></label></identification>
    </indexEntry>
  </indexEntry>
</treeIndex>`),
    );

    const result = await fetchTreeIndex(ITEM_UUID, { fetch: mock.fetch });

    expect(result.error).toBeNull();
    const [heading, volume] = result.entries ?? [];
    expect(heading).toMatchObject({
      kind: "heading",
      name: "Man and his occupations",
      abbreviation: "A",
    });
    const glyph = heading?.entries[0];
    expect(
      glyph?.kind === "item" ? glyph.description?.getText("eng") : null,
    ).toBe("seated man");
    expect(volume).toMatchObject({
      kind: "item",
      uuid: PAGE_UUID,
      category: "resource",
      type: "externalDocument",
      description: null,
    });
    expect(volume?.entries[0]).toMatchObject({
      kind: "item",
      category: "propertyValue",
    });
    expect(mock.requests[0]!.body).toContain('fn:collection("ochre/tree")');
  });

  it("reports a Tree that does not exist", async () => {
    const mock = ochreFixtureFetch(ochre(`<treeIndex found="false"/>`));

    const result = await fetchTreeIndex(ITEM_UUID, { fetch: mock.fetch });

    expect(result.entries).toBeNull();
    expect(result.error).toContain("No OCHRE Tree found");
  });
});

describe("fetchItemHasOcr", () => {
  it("checks for a recognized word on the same document and paths the OCR search reads", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<ocrPresence found="true" hasOcr="true" />`),
    );

    const result = await fetchItemHasOcr(ITEM_UUID, { fetch: mock.fetch });

    expect(result).toStrictEqual({
      hasOcr: true,
      error: null,
      detailedError: null,
    });

    const body = mock.requests[0]!.body;
    expect(body).toContain(`doc("${ITEM_UUID}")`);
    expect(body).toContain('local-name(.) = "ocr"');
    expect(body).toContain('local-name(.) = ("String", "string")');
    expect(body).toContain('normalize-space(@CONTENT) ne ""');
    expect(body).not.toContain("local:omit-supplemental(");
  });

  it("reports an item without OCR text as false", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<ocrPresence found="true" hasOcr="false" />`),
    );

    const result = await fetchItemHasOcr(ITEM_UUID, { fetch: mock.fetch });

    expect(result.hasOcr).toBe(false);
    expect(result.error).toBeNull();
  });

  it("reports a missing item as an error rather than as having no OCR text", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<ocrPresence found="false" hasOcr="false" />`),
    );

    const result = await fetchItemHasOcr(ITEM_UUID, { fetch: mock.fetch });

    expect(result.hasOcr).toBeNull();
    expect(result.error).not.toBeNull();
  });

  it("reports an invalid UUID without reaching the network", async () => {
    const mock = ochreFixtureFetch("");

    const result = await fetchItemHasOcr("not-a-uuid", { fetch: mock.fetch });

    expect(result.hasOcr).toBeNull();
    expect(result.error).not.toBeNull();
    expect(mock.requests).toHaveLength(0);
  });
});

describe("fetchItemOcrData", () => {
  it("matches OCR words by case-folded local name and scopes the search to one document", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<ocrMatches found="true">
  <ocrMatch id="${ITEM_UUID}:1:1" resourceUuid="${CHILD_UUID}" pageNumber="2" text="Chicago">
    <ocrString content="Chicago" x="10" y="20" width="30" height="40" vertices="" />
  </ocrMatch>
</ocrMatches>`),
    );

    const result = await fetchItemOcrData(ITEM_UUID, "Chicago", {
      fetch: mock.fetch,
    });

    expect(result.error).toBeNull();
    expect(result.ocrMatches?.[0]).toMatchObject({
      id: `${ITEM_UUID}:1:1`,
      resourceUuid: CHILD_UUID,
      pageNumber: 2,
      text: "Chicago",
      strings: [{ content: "Chicago", x: 10, y: 20 }],
      context: null,
    });

    const body = mock.requests[0]!.body;
    expect(body).toContain(`doc("${ITEM_UUID}")`);
    expect(body).toContain('local-name(.) = "ocr"');
    expect(body).toContain('local-name(.) = ("String", "string")');
    expect(body).not.toContain("local:omit-supplemental(");
  });

  it("reports an item with no OCR layer as an error rather than an empty result", async () => {
    const mock = ochreFixtureFetch(ochre(`<ocrMatches found="false" />`));

    const result = await fetchItemOcrData(ITEM_UUID, "Chicago", {
      fetch: mock.fetch,
    });

    expect(result.ocrMatches).toBeNull();
    expect(result.error).not.toBeNull();
  });
});

describe("fetchWebsiteMetadata", () => {
  it("resolves a slug through the shared page slug rules", async () => {
    const mock = ochreFixtureFetch(
      ochre(`<metadata>
  <dataset>Dataset</dataset>
  <publisher>Publisher</publisher>
  <description>Description</description>
  <identifier>Identifier</identifier>
  <language default="true">eng</language>
  <project uuid="${ITEM_UUID}">
    <identification><label><content lang="eng"><string>Project</string></content></label></identification>
  </project>
  <item category="tree" type="website">
    <identification><label><content lang="eng"><string>Website</string></content></label></identification>
  </item>
</metadata>
<tree uuid="${ITEM_UUID}">
  <identification><label><content lang="eng"><string>Website</string></content></label></identification>
  <properties simplify="true">
    <property><label uuid="${ITEM_UUID}">presentation</label><value>website</value></property>
  </properties>
  <items>
    <resource uuid="${PAGE_UUID}">
      <identification><label><content lang="eng"><string>About</string></content></label></identification>
    </resource>
  </items>
</tree>`),
    );

    const result = await fetchWebsiteMetadata("TEST-WEBSITE", {
      slug: "/docs/about/",
      fetch: mock.fetch,
    });

    expect(result.error).toBeNull();
    expect(result.websiteMetadata?.uuid).toBe(ITEM_UUID);
    expect(result.websiteMetadata?.webpageTitle?.getText("eng")).toBe("About");

    const body = mock.requests[0]!.body;
    expect(body).toContain('let $target-slug := "docs/about"');
    expect(body).toContain('$website/tree[1], $target-slug, ""');
    expect(body).toContain("declare function local:page-slug(");
    expect(body).toContain("declare function local:page-child-slug-prefix(");
  });

  it("requires a slug", async () => {
    const mock = ochreFixtureFetch("");

    const result = await fetchWebsiteMetadata("TEST-WEBSITE", {
      slug: undefined!,
      fetch: mock.fetch,
    });

    expect(result.websiteMetadata).toBeNull();
    expect(result.error).not.toBeNull();
    expect(mock.requests).toHaveLength(0);
  });
});
