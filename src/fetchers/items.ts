/* eslint-disable unicorn/no-incorrect-template-string-interpolation */
import * as v from "valibot";
import type {
  FetchBaseOptions,
  FetchLanguages,
  FetchRuntimeOptions,
  ParserOptions,
} from "#/parsers/helpers.js";
import type {
  ItemCategory,
  ItemsContainer,
  ItemsContainerCategory,
  Query,
  SetItem,
  SetItemsSort,
} from "#/types/index.js";
import type { XMLSetItems } from "#/xml/types.js";
import { ITEM_CATEGORY_ALIASES } from "#/categories.js";
import { getErrorOutput } from "#/errors.js";
import { requestOchre } from "#/fetchers/request.js";
import { parseSetItems } from "#/parsers/index.js";
import {
  parseRequestedLanguages,
  resolveContentLanguages,
} from "#/parsers/languages.js";
import { compileContainerItemsQuery } from "#/query.js";
import { readArrayProperty } from "#/reflection.js";
import { itemsParametersSchema } from "#/schemas.js";
import { XMLSetItemsData as XMLSetItemsDataSchema } from "#/xml/schemas.js";
import { getContentLanguage, stringLiteral } from "#/xquery.js";

type SortWithDirection = Exclude<SetItemsSort, { target: "none" }>;
type PropertyValueSort = Extract<SetItemsSort, { target: "propertyValue" }>;
type PropertyValueSortDataType = PropertyValueSort["dataType"];

/**
Whether a container payload carries any item of a category
@param items - The parsed `<items>` payload
@param category - The category to look for
@returns True when the payload carries at least one item of it
@internal
*/
export function hasItemsCategory(
  items: XMLSetItems,
  category: ItemCategory,
): boolean {
  const aliases = ITEM_CATEGORY_ALIASES[category];
  for (const alias of aliases) {
    if (readArrayProperty(items, alias).length > 0) {
      return true;
    }
  }

  return false;
}

function mapSortDirectionToXQuery(
  direction: SortWithDirection["direction"],
): "ascending" | "descending" {
  return direction === "desc" ? "descending" : "ascending";
}

function buildStringOrderByClause(
  direction: "ascending" | "descending",
): string {
  return `($sortKey = "") ascending, lower-case($sortKey) ${direction}, $position ascending`;
}

function buildTypedOrderByClause(
  direction: "ascending" | "descending",
): string {
  return `empty($sortKey) ascending, $sortKey ${direction}, $position ascending`;
}

function buildPropertyValueValuePath(sort: PropertyValueSort): string {
  const propertyVariableUuidLiteral = stringLiteral(sort.propertyVariableUuid);

  return `$item//properties//property[label/@uuid=${propertyVariableUuidLiteral}]/value[not(@i)]`;
}

function buildPropertyValueStringSortKeyExpression(
  sort: PropertyValueSort,
): string {
  const languageLiteral = stringLiteral(sort.language ?? "eng");
  const propertyValuePath = buildPropertyValueValuePath(sort);

  return `string((for $v in ${propertyValuePath}
        let $candidate := string-join($v/content[@xml:lang=${languageLiteral}]/string, "")
        where string-length($candidate) gt 0
        return $candidate)[1])`;
}

function buildPropertyValueTypedSortKeyExpression(parameters: {
  sort: PropertyValueSort;
  dataType: Exclude<PropertyValueSortDataType, "string" | "IDREF">;
}): string {
  const { sort, dataType } = parameters;

  const propertyValuePath = buildPropertyValueValuePath(sort);

  switch (dataType) {
    case "integer": {
      return `(for $v in ${propertyValuePath}
        let $candidate := normalize-space(string($v/@rawValue))
        where $candidate castable as xs:integer
        return xs:integer($candidate))[1]`;
    }
    case "decimal":
    case "time": {
      return `(for $v in ${propertyValuePath}
        let $candidate := normalize-space(string($v/@rawValue))
        where $candidate castable as xs:decimal
        return xs:decimal($candidate))[1]`;
    }
    case "boolean": {
      return `(for $v in ${propertyValuePath}
        let $candidate := lower-case(normalize-space(string($v/@rawValue)))
        where $candidate = ("true", "false", "1", "0")
        return if ($candidate = ("true", "1")) then 1 else 0)[1]`;
    }
    case "date": {
      return `(for $v in ${propertyValuePath}
        let $candidate := normalize-space(string($v/@rawValue))
        where $candidate castable as xs:date or $candidate castable as xs:dateTime
        return if ($candidate castable as xs:date) then xs:date($candidate) else xs:date(xs:dateTime($candidate)))[1]`;
    }
    case "dateTime": {
      return `(for $v in ${propertyValuePath}
        let $candidate := normalize-space(string($v/@rawValue))
        where $candidate castable as xs:dateTime
        return xs:dateTime($candidate))[1]`;
    }
  }
}

function buildPropertyValueOrderByClause(parameters: {
  dataType: PropertyValueSortDataType;
  direction: "ascending" | "descending";
}): string {
  const { dataType, direction } = parameters;

  const buildOrderByClause =
    dataType === "string" || dataType === "IDREF"
      ? buildStringOrderByClause
      : buildTypedOrderByClause;
  return buildOrderByClause(direction);
}

function buildOrderedItemsClause(sort: SetItemsSort): string {
  if (sort.target === "none") {
    return "let $orderedItems := $items";
  }

  const direction = mapSortDirectionToXQuery(sort.direction);

  if (sort.target === "title") {
    const languageLiteral = stringLiteral(sort.language ?? "eng");
    const sortKeyExpression = `string-join($item/identification/label/content[@xml:lang=${languageLiteral}]/string, "")`;

    return `let $orderedItems :=
    for $item at $position in $items
      let $sortKey := ${sortKeyExpression}
      stable order by ${buildStringOrderByClause(direction)}
      return $item`;
  }

  if (sort.target === "distance") {
    const longitudeScale = Math.cos((sort.latitude * Math.PI) / 180);

    return `let $orderedItems :=
    for $item at $position in $items
      let $point := ($item/coordinates/coord[@type = "point"][@latitude castable as xs:double][@longitude castable as xs:double])[1]
      let $plane := ($item/coordinates/coord[@type = "plane"][minimum/@latitude castable as xs:double][minimum/@longitude castable as xs:double][maximum/@latitude castable as xs:double][maximum/@longitude castable as xs:double])[1]
      let $latitude := if (exists($point)) then xs:double($point/@latitude) else if (exists($plane)) then (xs:double($plane/minimum/@latitude) + xs:double($plane/maximum/@latitude)) div 2 else ()
      let $longitude := if (exists($point)) then xs:double($point/@longitude) else if (exists($plane)) then (xs:double($plane/minimum/@longitude) + xs:double($plane/maximum/@longitude)) div 2 else ()
      let $sortKey := if (exists($latitude)) then ($latitude - ${sort.latitude}) * ($latitude - ${sort.latitude}) + ($longitude - ${sort.longitude}) * ($longitude - ${sort.longitude}) * ${longitudeScale * longitudeScale} else ()
      stable order by ${buildTypedOrderByClause(direction)}
      return $item`;
  }

  if (sort.target === "date") {
    return `let $orderedItems :=
    for $item at $position in $items
      let $sortKey := string(($item/@date, $item/interpretations/interpretation/@date)[1])
      stable order by ${buildStringOrderByClause(direction)}
      return $item`;
  }

  const sortKeyExpression =
    sort.dataType === "string" || sort.dataType === "IDREF"
      ? buildPropertyValueStringSortKeyExpression(sort)
      : buildPropertyValueTypedSortKeyExpression({
          sort,
          dataType: sort.dataType,
        });

  return `let $orderedItems :=
    for $item at $position in $items
      let $sortKey := ${sortKeyExpression}
      stable order by ${buildPropertyValueOrderByClause({ dataType: sort.dataType, direction })}
      return $item`;
}

type FetchItemsCategory<
  TContainer extends ItemsContainer,
  TContainedItemCategories extends
    | ReadonlyArray<ItemsContainerCategory<TContainer>>
    | undefined,
> =
  TContainedItemCategories extends ReadonlyArray<infer U>
    ? Extract<U, ItemsContainerCategory<TContainer>>
    : ItemsContainerCategory<TContainer>;

type FetchItemsParameters<TContainer extends ItemsContainer> = {
  container: TContainer;
  scopeUuids: Array<string>;
  queries?: Query | null;
  sort?: SetItemsSort;
  page: number;
  pageSize?: number;
};

type FetchItemsResult<TItem> =
  | {
      totalCount: number;
      page: number;
      pageSize: number;
      items: Array<TItem>;
      error: null;
      detailedError: null;
    }
  | {
      totalCount: null;
      page: null;
      pageSize: null;
      items: null;
      error: string;
      detailedError: string;
    };

function buildPagedItemsExpression(container: ItemsContainer): string {
  if (container === "set") {
    return "$pagedItems";
  }

  return `(for $item in $pagedItems
      return if (exists($item/@publicationDateTime))
        then $item
        else element { node-name($item) } {
          $item/ancestor::tree[1]/@publicationDateTime,
          $item/@*,
          $item/node()
        })`;
}

/**
Fetches and parses one page of the items a Set or a Tree holds

Counting, filtering, sorting and paginating run inside the container's own
OCHRE document, so a container of tens of thousands of items can be paged
without fetching it whole. Tree items nested under headings are returned
flat, in document order. OCHRE publishes Tree items as identification-only
stubs unless the Tree is published with item properties, so a `property`
query or a `propertyValue` sort only works on a Tree that carries them. A Tree
item without its own publication date takes the Tree's, since publishing a
Tree publishes the items it lists.

@param parameters - The parameters for the fetch
@param parameters.container - Whether the scope UUIDs name Sets or Trees
@param parameters.scopeUuids - The container UUIDs to search within
@param parameters.queries - Recursive query tree used to filter matching items
@param parameters.sort - Optional sorting configuration applied before pagination.
For propertyValue sorting, dataType is required and the sort key uses the first valid leaf value (value[not(@i)]).
@param parameters.page - The page number (1-indexed)
@param parameters.pageSize - The number of items per page
@param containedItemCategories - The categories of the items to fetch
@param options - Options for the fetch
@param options.fetch - The fetch function to use
@returns The parsed items, deduplicated by UUID, or an error if the fetch/parse fails
*/
export async function fetchItems<
  const TContainer extends ItemsContainer,
  const TContainedItemCategories extends
    | ReadonlyArray<ItemsContainerCategory<TContainer>>
    | undefined = undefined,
  const TLanguages extends ReadonlyArray<string> | undefined = undefined,
>(
  parameters: FetchItemsParameters<TContainer>,
  containedItemCategories?: TContainedItemCategories,
  options?: FetchBaseOptions<TLanguages>,
): Promise<
  FetchItemsResult<
    SetItem<
      FetchItemsCategory<TContainer, TContainedItemCategories>,
      FetchLanguages<TLanguages>
    >
  >
>;
export async function fetchItems(
  parameters: FetchItemsParameters<ItemsContainer>,
  containedItemCategories?: ReadonlyArray<ItemCategory>,
  options?: FetchRuntimeOptions,
): Promise<FetchItemsResult<SetItem<ItemCategory, ReadonlyArray<string>>>> {
  try {
    const {
      container,
      scopeUuids,
      belongsToCollectionScopeUuids,
      queries,
      sort,
      page,
      pageSize,
    } = v.parse(itemsParametersSchema, parameters);

    const requestedLanguages = parseRequestedLanguages(options?.languages);
    const startPosition = (page - 1) * pageSize + 1;

    const output = await requestOchre({
      xquery: compileContainerItemsQuery({
        container,
        scopeUuids,
        belongsToCollectionScopeUuids,
        queries,
        contentLanguage: getContentLanguage(options),
        body: ({
          items,
          omitSupplemental,
        }) => `  let $totalCount := count(${items})
  ${buildOrderedItemsClause(sort)}
  let $pagedItems := subsequence($orderedItems, ${startPosition}, ${pageSize})

  return <items totalCount="{$totalCount}" page="${page}" pageSize="${pageSize}">{
    ${omitSupplemental(buildPagedItemsExpression(container))}
  }</items>`,
      }),
      schema: XMLSetItemsDataSchema,
      label: `OCHRE ${container === "set" ? "Set" : "Tree"} items`,
      options,
    });

    if (containedItemCategories != null) {
      const missingCategories = containedItemCategories.filter(
        (category) => !hasItemsCategory(output.result.ochre.items, category),
      );

      if (missingCategories.length > 0) {
        throw new Error(
          `No items found for item categories: ${missingCategories.join(", ")}`,
          { cause: missingCategories },
        );
      }
    }

    const languages = resolveContentLanguages(
      output.result.ochre.items,
      requestedLanguages,
    );
    const parserOptions: ParserOptions<ReadonlyArray<string>> = { languages };
    const items = parseSetItems(output.result.ochre.items, {
      containedItemCategories,
      languages: parserOptions.languages,
    });

    const itemsByUuid = new Map<
      string,
      SetItem<ItemCategory, ReadonlyArray<string>>
    >();
    for (const item of items) {
      if (!itemsByUuid.has(item.uuid)) {
        itemsByUuid.set(item.uuid, item);
      }
    }

    return {
      totalCount: output.result.ochre.items.totalCount,
      page: output.result.ochre.items.page,
      pageSize: output.result.ochre.items.pageSize,
      items: itemsByUuid.values().toArray(),
      error: null,
      detailedError: null,
    };
  } catch (error) {
    return {
      totalCount: null,
      page: null,
      pageSize: null,
      items: null,
      ...getErrorOutput(error, "Failed to fetch items"),
    };
  }
}
