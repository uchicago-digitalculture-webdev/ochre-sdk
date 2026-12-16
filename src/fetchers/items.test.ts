import { expect, it } from "vitest";
import { fetchItems } from "#/fetchers/items.js";

const UCHICAGO_NODE_SET_SCOPE_UUIDS = [
  "10268bd8-5e97-4f8c-b3f7-89d85d93a776",
  "6b81459f-978c-4958-affa-3f0e895bf86e",
  "a6af0d98-5e68-4565-953d-2633a6ce145c",
  "e59a10d4-c873-4aad-8a2f-f4e62240c5a3",
  "c103ea19-5617-480e-bdfa-8ae8e1d1f83f",
  "606c62dd-80ad-41db-ae1d-7a8b2ff7ef27",
] as const;

const CONVOCATION_PROGRAMS_SET_UUID = "96551f43-4905-49c3-8493-4d7c3bf0234e";

function buildInputValueQueries(value: string) {
  return {
    or: [
      {
        target: "title" as const,
        value,
        matchMode: "includes" as const,
        isCaseSensitive: false,
        language: "eng",
      },
      {
        target: "description" as const,
        value,
        matchMode: "includes" as const,
        isCaseSensitive: false,
        language: "eng",
      },
      {
        target: "bibliography" as const,
        value,
        matchMode: "includes" as const,
        isCaseSensitive: false,
        language: "eng",
      },
      {
        target: "periods" as const,
        value,
        matchMode: "includes" as const,
        isCaseSensitive: false,
        language: "eng",
      },
      {
        target: "property" as const,
        dataType: "all" as const,
        value,
        matchMode: "includes" as const,
        isCaseSensitive: false,
        language: "eng",
      },
    ],
  };
}

it("should fetch uchicago-node Set items for query: 'maps of Pilsen'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: buildInputValueQueries("maps of Pilsen"),
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(2);
});

it("should fetch uchicago-node Set items for query: 'west garfield' and properties", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: {
      and: [
        buildInputValueQueries("west garfield"),
        {
          target: "property",
          propertyVariable: "cf4b9fdc-6cef-4cc6-b6b6-7182aca93fb8",
          dataType: "date",
          from: "1886-01-01T00:00:00Z",
          to: "1896-12-31T23:59:59Z",
          matchMode: "exact",
          isCaseSensitive: true,
          language: "eng",
        },
        {
          target: "property",
          propertyVariable: "9f4ba746-585e-45b0-a654-43d52c9d840b",
          dataType: "IDREF",
          value: "ede04283-36d5-471b-a8ca-3f5836fd992d",
          matchMode: "exact",
          isCaseSensitive: true,
          language: "eng",
        },
        {
          target: "property",
          propertyVariable: "4c9fc941-5c23-4c22-84a8-628177d772bc",
          dataType: "IDREF",
          value: "0092cc2f-934d-4ae6-a69f-dd53ac41e6ff",
          matchMode: "exact",
          isCaseSensitive: true,
          language: "eng",
        },
      ],
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(3);
});

it("should fetch uchicago-node Set items for query: 'chicago' and property query: 'Media type filter' = 'Map'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: {
      and: [
        buildInputValueQueries("chicago"),
        {
          target: "property",
          propertyVariable: "8383140a-e676-417f-b5d8-863d9df6d905",
          dataType: "string",
          value: "Map",
          matchMode: "exact",
          isCaseSensitive: true,
          language: "eng",
        },
      ],
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(1741);
});

it("should fetch uchicago-node Set items for query: 'chicago' and exact property OR facet: 'Media type filter' in ('Map', 'Video')", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: {
      and: [
        buildInputValueQueries("chicago"),
        {
          or: [
            {
              target: "property",
              propertyVariable: "8383140a-e676-417f-b5d8-863d9df6d905",
              dataType: "string",
              value: "Map",
              matchMode: "exact",
              isCaseSensitive: true,
              language: "eng",
            },
            {
              target: "property",
              propertyVariable: "8383140a-e676-417f-b5d8-863d9df6d905",
              dataType: "string",
              value: "Video",
              matchMode: "exact",
              isCaseSensitive: true,
              language: "eng",
            },
          ],
        },
      ],
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(2220);
});

it("should fetch uchicago-node Set items for query: 'ca. 1870'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: buildInputValueQueries("ca. 1870"),
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(177);
});

it("should fetch uchicago-node Set items for query: 'cat'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: buildInputValueQueries("cat"),
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(1);
});

it("should fetch sosc-core-at-smart Set items for bibliographies query: 'Aristotle, The Politics'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: ["16f5a39a-47b9-492d-9f9c-b7e4ec4156b6"],
    queries: {
      target: "bibliography",
      value: "David Walker, An Appeal to the Colored Citizens of the World",
      matchMode: "exact",
      isCaseSensitive: true,
      language: "eng",
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(7);
});

it("should fetch sosc-core-at-smart Set items for periods query: '19th century CE'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: ["16f5a39a-47b9-492d-9f9c-b7e4ec4156b6"],
    queries: {
      target: "periods",
      value: "19th century CE",
      matchMode: "exact",
      isCaseSensitive: true,
      language: "eng",
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(16);
});

it("should fetch more uchicago-node Set items for wildcard query: 'cat*'", async () => {
  const { totalCount: catCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: buildInputValueQueries("cat"),
    page: 1,
    pageSize: 48,
  });
  const { totalCount: wildcardCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: buildInputValueQueries("cat*"),
    page: 1,
    pageSize: 48,
  });

  expect(catCount).toBe(1);
  expect(wildcardCount).toBe(28);
  expect(wildcardCount).toBeGreaterThan(catCount!);
});

it("should fetch uchicago-node Set items for stemmed query: 'train'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [...UCHICAGO_NODE_SET_SCOPE_UUIDS],
    queries: buildInputValueQueries("train"),
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(8);
});

it("should fetch convocation-programs Set items for OCR query: 'Cappaert'", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [CONVOCATION_PROGRAMS_SET_UUID],
    queries: {
      target: "ocr",
      value: "Cappaert",
      matchMode: "includes",
      isCaseSensitive: false,
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(1);
});

it("should fetch convocation-programs Set items for OCR phrase query: 'THE COLLEGE'", async () => {
  const { totalCount: phraseCount } = await fetchItems({
    container: "set",
    scopeUuids: [CONVOCATION_PROGRAMS_SET_UUID],
    queries: {
      target: "ocr",
      value: "THE COLLEGE",
      matchMode: "exact",
      isCaseSensitive: false,
    },
    page: 1,
    pageSize: 48,
  });
  const { totalCount: reversedPhraseCount } = await fetchItems({
    container: "set",
    scopeUuids: [CONVOCATION_PROGRAMS_SET_UUID],
    queries: {
      target: "ocr",
      value: "COLLEGE THE",
      matchMode: "exact",
      isCaseSensitive: false,
    },
    page: 1,
    pageSize: 48,
  });

  expect(phraseCount).toBe(31);
  expect(reversedPhraseCount).toBe(4);
});

it("should fetch convocation-programs Set items for a negated OCR query", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [CONVOCATION_PROGRAMS_SET_UUID],
    queries: {
      target: "ocr",
      value: "Cappaert",
      matchMode: "includes",
      isCaseSensitive: false,
      isNegated: true,
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(146);
});

it("should fetch convocation-programs Set items for an OCR query OR-ed with a title query", async () => {
  const { totalCount } = await fetchItems({
    container: "set",
    scopeUuids: [CONVOCATION_PROGRAMS_SET_UUID],
    queries: {
      or: [
        {
          target: "ocr",
          value: "Cappaert",
          matchMode: "includes",
          isCaseSensitive: false,
        },
        {
          target: "title",
          value: "page 4",
          matchMode: "exact",
          isCaseSensitive: false,
          language: "eng",
        },
      ],
    },
    page: 1,
    pageSize: 48,
  });

  expect(totalCount).toBe(2);
});

const CINEMETRICS_FILMS_TREE_UUID = "5f69ef7c-9006-4e7a-bf56-0f266346f9fb";
const CINEMETRICS_ARTICLES_TREE_UUID = "a2dcbd31-f5fc-44be-92fd-a0296a13016c";

it("should paginate a large Tree", async () => {
  const { totalCount, items, error } = await fetchItems(
    {
      container: "tree",
      scopeUuids: [CINEMETRICS_FILMS_TREE_UUID],
      sort: { target: "title", direction: "asc" },
      page: 1,
      pageSize: 25,
    },
    ["concept"],
    { languages: ["eng"] },
  );

  expect(error).toBeNull();
  expect(totalCount).toBeGreaterThan(20_000);
  expect(items).toHaveLength(25);
});

it("should return the last page of a large Tree", async () => {
  const pageSize = 25;
  const first = await fetchItems(
    {
      container: "tree",
      scopeUuids: [CINEMETRICS_FILMS_TREE_UUID],
      sort: { target: "title", direction: "asc" },
      page: 1,
      pageSize,
    },
    ["concept"],
    { languages: ["eng"] },
  );

  expect(first.totalCount).not.toBeNull();

  const lastPage = Math.ceil(first.totalCount! / pageSize);
  const { items, error } = await fetchItems(
    {
      container: "tree",
      scopeUuids: [CINEMETRICS_FILMS_TREE_UUID],
      sort: { target: "title", direction: "asc" },
      page: lastPage,
      pageSize,
    },
    ["concept"],
    { languages: ["eng"] },
  );

  expect(error).toBeNull();
  expect(items?.length).toBeGreaterThan(0);
});

it("should filter Tree items by a query", async () => {
  const { totalCount, items, error } = await fetchItems(
    {
      container: "tree",
      scopeUuids: [CINEMETRICS_FILMS_TREE_UUID],
      queries: {
        target: "title",
        value: "space odyssey",
        matchMode: "includes",
        isCaseSensitive: false,
        language: "eng",
      },
      page: 1,
      pageSize: 25,
    },
    ["concept"],
    { languages: ["eng"] },
  );

  expect(error).toBeNull();
  expect(totalCount).toBeGreaterThan(0);
  expect(totalCount).toBeLessThan(100);

  const matchedItems = items ?? [];
  for (const item of matchedItems) {
    expect(item.identification.label.getText("eng").toLowerCase()).toContain(
      "odyssey",
    );
  }
});

it("should flatten the items a Tree nests under headings", async () => {
  const { totalCount, items, error } = await fetchItems(
    {
      container: "tree",
      scopeUuids: [CINEMETRICS_ARTICLES_TREE_UUID],
      sort: { target: "title", direction: "asc" },
      page: 1,
      pageSize: 100,
    },
    ["resource"],
    { languages: ["eng"] },
  );

  expect(error).toBeNull();
  expect(totalCount).toBeGreaterThan(10);
  expect(items?.length).toBe(totalCount);

  const flattenedItems = items ?? [];
  for (const item of flattenedItems) {
    expect(item.category).toBe("resource");
  }
});

it("should return nothing for a Tree UUID that is not published", async () => {
  const { totalCount, items, error } = await fetchItems({
    container: "tree",
    scopeUuids: ["00000000-0000-0000-0000-000000000000"],
    page: 1,
  });

  expect(error).toBeNull();
  expect(totalCount).toBe(0);
  expect(items).toHaveLength(0);
});

it("should date Tree items without their own publication date by their Tree", async () => {
  const { items, error } = await fetchItems(
    {
      container: "tree",
      scopeUuids: ["03f70e24-1a43-45f2-a1fe-74c917cb32f9"],
      page: 1,
      pageSize: 50,
    },
    ["resource"],
    { languages: ["eng"] },
  );

  expect(error).toBeNull();
  expect(items?.length).toBeGreaterThan(0);
  expect(items?.every((item) => item.publicationDateTime != null)).toBe(true);
});
