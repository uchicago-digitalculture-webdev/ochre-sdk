import type { LanguageCodes, SimplifiedProperty } from "#/types/index.js";
import type {
  CssStyles,
  ResponsiveStyles,
  StylesheetItem,
} from "#/types/website.js";
import type { XMLWebsiteStyle } from "#/xml/types.js";
import { getProperty } from "#/getters.js";

const STYLESHEET_NON_STYLE_KEYS = new Set([
  "variableUuid",
  "valueUuid",
  "category",
  "payload",
  "content",
]);

/**
The CSS declarations a presentation variant carries

@param properties - Array of properties to parse
@param cssVariant - CSS variant to parse
@returns The CSS declarations keyed by property name
*/
function parseCssStylesFromProperties<T extends ReadonlyArray<string>>(
  properties: ReadonlyArray<SimplifiedProperty<T>>,
  cssVariant?: "tablet" | "mobile",
): CssStyles {
  const cssProperties =
    getProperty(properties, {
      label: "presentation",
      valueContent: cssVariant != null ? `css-${cssVariant}` : "css",
    })?.properties ?? [];

  const styles: CssStyles = {};
  for (const property of cssProperties) {
    const value = property.values[0]?.content.toString();
    if (value != null) {
      styles[property.variable.label] = value;
    }
  }

  return styles;
}

/**
The CSS declarations for every device a resource defines

Desktop takes the base declarations, and tablet and mobile take them with
their own overrides merged over.
@param properties - Array of properties to parse
@returns The styles per device
@internal
*/
export function parseResponsiveCssStyles<T extends ReadonlyArray<string>>(
  properties: ReadonlyArray<SimplifiedProperty<T>>,
): ResponsiveStyles {
  const desktop = parseCssStylesFromProperties(properties);

  return {
    desktop,
    tablet: {
      ...desktop,
      ...parseCssStylesFromProperties(properties, "tablet"),
    },
    mobile: {
      ...desktop,
      ...parseCssStylesFromProperties(properties, "mobile"),
    },
  };
}

/**
An empty set of responsive styles, for resources that define none
@returns The empty styles
@internal
*/
export function emptyResponsiveStyles(): ResponsiveStyles {
  return { desktop: {}, tablet: {}, mobile: {} };
}

/**
The stylesheet a website attaches to a property variable or value

OCHRE has no device dimension on stylesheet entries, so each one is a single
set of declarations, unlike the per-element styles above.
@param styles - The raw stylesheet entries
@returns The parsed stylesheet items
@internal
*/
export function parseStylesheets<T extends LanguageCodes>(
  styles: Array<XMLWebsiteStyle>,
): Array<StylesheetItem<T>> {
  const parsedStyles: Array<StylesheetItem<T>> = [];

  for (const style of styles) {
    const declarations: CssStyles = {};

    for (const [label, value] of Object.entries(style)) {
      if (STYLESHEET_NON_STYLE_KEYS.has(label)) {
        continue;
      }

      const valueString = value?.toString();
      if (valueString != null) {
        declarations[label] = valueString;
      }
    }

    if (style.category === "propertyValue" || style.valueUuid != null) {
      if (style.valueUuid == null) {
        throw new Error(
          `Stylesheet property value "${style.variableUuid}" is missing a value UUID`,
          { cause: style },
        );
      }

      parsedStyles.push({
        uuid: style.valueUuid,
        category: "propertyValue",
        variableUuid: style.variableUuid,
        label: null,
        icon: style.lucideIcon ?? null,
        styles: declarations,
      });
      continue;
    }

    parsedStyles.push({
      uuid: style.variableUuid,
      category: "propertyVariable",
      icon: style.lucideIcon ?? null,
      styles: declarations,
    });
  }

  return parsedStyles;
}
