import { stringLiteral } from "#/xquery.js";

// The namespace is an identifier matched verbatim against the documents, not
// an address, so it has to stay on http.
// eslint-disable-next-line unicorn/prefer-https -- XML namespace identifier, not a URL
const ALTO_NAMESPACE = "http://www.loc.gov/standards/alto/ns-v2#";

/**
The local names OCHRE serves OCR word elements under

OCHRE varies the casing, and serves the elements both in the ALTO namespace
and in no namespace at all. Every selector over the layer has to accept all
of them: an `xs:QName("String")` narrowing matches 2 of the 18,446 documents
carrying an OCR layer, while the ALTO-namespaced `String` matches 14,650.
*/
const OCR_WORD_LOCAL_NAMES = ["String", "string"] as const;

/**
The name of the element wrapping an OCR layer inside an OCHRE document
@internal
*/
export const OCR_LAYER_ELEMENT_NAME = "ocr";

/**
The attribute an OCR word element holds its word in

The word is in the attribute rather than in the element's text content.
@internal
*/
export const OCR_WORD_CONTENT_ATTRIBUTE = "CONTENT";

/**
An XQuery sequence of every QName an OCR word element can carry

Use with the `cts:element-*` query constructors, which need concrete QNames
and cannot match on a case-folded local name the way {@link buildOcrWordPath}
does. This has to stay in agreement with that path: a word element the
narrowing misses is a document the search silently drops.
@internal
*/
export const OCR_WORD_QNAMES = `(${[
  ...OCR_WORD_LOCAL_NAMES.map(
    (localName) =>
      `fn:QName(${stringLiteral(ALTO_NAMESPACE)}, ${stringLiteral(localName)})`,
  ),
  ...OCR_WORD_LOCAL_NAMES.map(
    (localName) => `xs:QName(${stringLiteral(localName)})`,
  ),
].join(", ")})`;

/**
Build an XQuery path selecting every OCR layer beneath a node

Matches on `local-name()` so that a layer is selected in any namespace.
@param rootExpression - The XQuery expression to select from
@returns The XQuery path
@internal
*/
export function buildOcrLayerPath(rootExpression: string): string {
  return `${rootExpression}//*[local-name(.) = ${stringLiteral(OCR_LAYER_ELEMENT_NAME)}]`;
}

/**
Build an XQuery path selecting every OCR word element beneath an OCR layer

Matches on `local-name()` so that both the ALTO-namespaced and the
unnamespaced elements are selected, against exactly the local names
{@link OCR_WORD_QNAMES} narrows on, so the path and the narrowing always
agree. Comparing against a literal list measures around three times faster
than case-folding every element name. Word elements are selected at any
depth, because the hierarchy between the layer and its words is irregular
and is not parsed.
@param layerExpression - The XQuery expression selecting the OCR layers, as built by {@link buildOcrLayerPath}
@returns The XQuery path
@internal
*/
export function buildOcrWordPath(layerExpression: string): string {
  return `${layerExpression}//*[local-name(.) = (${OCR_WORD_LOCAL_NAMES.map((localName) => stringLiteral(localName)).join(", ")})][@${OCR_WORD_CONTENT_ATTRIBUTE}]`;
}
