---
title: String functions in AQL
menuTitle: String
weight: 50
description: >-
  AQL offers functions for string processing
---
## CHAR_LENGTH()

`CHAR_LENGTH(str) → length`

Return the number of characters in `str` (not byte length).

| Input  | Length |
|--------|--------|
| String | Number of Unicode characters |
| Number | Number of Unicode characters that represent the number |
| Array  | Number of Unicode characters from the resulting stringification |
| Object | Number of Unicode characters from the resulting stringification |
| true   | 4 |
| false  | 5 |
| null   | 0 |

- **str** (string): a string. If a number is passed, it will be casted to string first.
- returns **length** (number): the character length of `str` (not byte length)

```aql
---
name: aqlCharLength_1
description: |
  Get the number of characters of a string:
---
RETURN CHAR_LENGTH("foo")
```

```aql
---
name: aqlCharLength_2
description: |
  An object is converted to a string first, so the result is the length of its
  JSON representation:
---
LET value = {foo: "bar"}
RETURN {
  str: JSON_STRINGIFY(value),
  len: CHAR_LENGTH(value)
}
```

## CONCAT()

`CONCAT(value1, value2, ... valueN) → str`

Concatenate the values passed as `value1` to `valueN`.

- **values** (any, *repeatable*): elements of arbitrary type (at least 1)
- returns **str** (string): a concatenation of the elements. `null` values
  are ignored. Array and object values are JSON-encoded in their entirety.

{{< tip >}}
You can also use the [`+` operator](../operators.md#string-operators) for string
concatenation if at least one of its two operands is a string, for example,
`"foo" + "bar"` or `"answer: " + 42`. Unlike `CONCAT()`, the `+` operator
performs arithmetic addition if both operands are non-string values.
{{< /tip >}}

```aql
---
name: aqlConcatStrings_1
description: |
  Concatenate multiple strings:
---
RETURN CONCAT("foo", "bar", "baz")
```

```aql
---
name: aqlConcatNumbers_1
description: |
  Numbers are converted to strings:
---
RETURN CONCAT(1, 2, 3)
```

```aql
---
name: aqlConcatPrimitiveTypes_1
description: |
  Boolean values and numbers are converted to strings, whereas `null` is
  ignored:
---
RETURN CONCAT(null, false, 0, true, "")
```

```aql
---
name: aqlConcatCompoundTypes_1
description: |
  Arrays and objects are JSON-encoded:
---
RETURN CONCAT([5, 6], {foo: "bar"})
```

---

`CONCAT(anyArray) → str`

If a single array is passed to `CONCAT()`, its members are concatenated.

- **anyArray** (array): array with elements of arbitrary type
- returns **str** (string): a concatenation of the array elements. `null` values
  are ignored. Array and object values are JSON-encoded in their entirety.

```aql
---
name: aqlConcatStrings_2
description: |
  Concatenate the strings of an array:
---
RETURN CONCAT( [ "foo", "bar", "baz" ] )
```

```aql
---
name: aqlConcatNumbers_2
description: |
  Numbers in the array are converted to strings:
---
RETURN CONCAT( [1, 2, 3] )
```

```aql
---
name: aqlConcatPrimitiveTypes_2
description: |
  Boolean values and numbers in the array are converted to strings, whereas
  `null` is ignored:
---
RETURN CONCAT( [null, false, 0, true, ""] )
```

```aql
---
name: aqlConcatCompoundTypes_2
description: |
  Arrays and objects in the array are JSON-encoded:
---
RETURN CONCAT( [[5, 6], {foo: "bar"}] )
```

## CONCAT_SEPARATOR()

`CONCAT_SEPARATOR(separator, value1, value2, ... valueN) → joinedString`

Concatenate the strings passed as arguments `value1` to `valueN` using the
*separator* string.

- **separator** (string): an arbitrary separator string
- **values** (string\|array, *repeatable*): strings or arrays of strings as multiple
  arguments (at least 1)
- returns **joinedString** (string): a concatenated string of the elements, using
  `separator` as separator string. `null` values are ignored. Array and object
  values are JSON-encoded in their entirety.

```aql
---
name: aqlConcatSeparatorStrings_1
description: |
  Join multiple strings with a comma and a space in between:
---
RETURN CONCAT_SEPARATOR(", ", "foo", "bar", "baz")
```

```aql
---
name: aqlConcatSeparatorNumbers_1
description: |
  Numbers are converted to strings:
---
RETURN CONCAT_SEPARATOR(", ", 1, 2, 3)
```

```aql
---
name: aqlConcatSeparatorPrimitiveTypes_1
description: |
  The `null` value is ignored, but the empty string is not, which is why the
  result ends with a separator:
---
RETURN CONCAT_SEPARATOR(", ", null, false, 0, true, "")
```

```aql
---
name: aqlConcatSeparatorCompoundTypes_1
description: |
  Arrays and objects are JSON-encoded, without using the separator for their
  elements:
---
RETURN CONCAT_SEPARATOR(", ", [5, 6], {foo: "bar"})
```

---

`CONCAT_SEPARATOR(separator, anyArray) → joinedString`

If a single array is passed as second argument to `CONCAT_SEPARATOR()`, its
members are concatenated.

- **separator** (string): an arbitrary separator string
- **anyArray** (array): array with elements of arbitrary type
- returns **joinedString** (string): a concatenated string of the elements, using
  `separator` as separator string. `null` values are ignored. Array and object
  values are JSON-encoded in their entirety.

```aql
---
name: aqlConcatSeparatorStrings_2
description: |
  Join the strings of an array with a comma and a space in between:
---
RETURN CONCAT_SEPARATOR(", ", ["foo", "bar", "baz"])
```

```aql
---
name: aqlConcatSeparatorNumbers_2
description: |
  Numbers in the array are converted to strings:
---
RETURN CONCAT_SEPARATOR(", ", [1, 2, 3])
```

```aql
---
name: aqlConcatSeparatorPrimitiveTypes_2
description: |
  A `null` value in the array is ignored, but an empty string is not, which is
  why the result ends with a separator:
---
RETURN CONCAT_SEPARATOR(", ", [null, false, 0, true, ""])
```

```aql
---
name: aqlConcatSeparatorCompoundTypes_2
description: |
  Arrays and objects in the array are JSON-encoded, without using the separator
  for their elements:
---
RETURN CONCAT_SEPARATOR(", ", [[5, 6], {foo: "bar"}])
```

## CONTAINS()

`CONTAINS(text, search, returnIndex) → match`

Check whether the string `search` is contained in the string `text`.
The string matching performed by `CONTAINS()` is case-sensitive.

To determine if or at which position a value is included in an **array**, see the
[`POSITION()` array function](array.md#position).

- **text** (string): the haystack
- **search** (string): the needle
- **returnIndex** (bool, *optional*): if set to `true`, the character position
  of the match is returned instead of a boolean. The default is `false`.
- returns **match** (bool\|number): by default, `true` is returned if `search`
  is contained in `text`, and `false` otherwise. With `returnIndex` set to `true`,
  the position of the first occurrence of `search` within `text` is returned 
  (starting at offset 0), or `-1` if it is not contained.
  If `text` or `search` is not a string, `null` is returned and a warning is
  raised.

```aql
---
name: aqlContainsMatch
description: |
  Check whether a string contains a substring:
---
RETURN CONTAINS("foobarbaz", "bar")
```

```aql
---
name: aqlContains
description: |
  The result is `false` if the string doesn't contain the substring:
---
RETURN CONTAINS("foobarbaz", "horse")
```

```aql
---
name: aqlContainsMatchIndex
description: |
  Get the position of the substring by setting the third argument to `true`:
---
RETURN CONTAINS("foobarbaz", "bar", true)
```

```aql
---
name: aqlContainsNoMatchIndex
description: |
  If there is no match, the position is `-1`:
---
RETURN CONTAINS("foobarbaz", "horse", true)
```

## COUNT()

This is an alias for [`LENGTH()`](#length).

## CRC32()

`CRC32(text) → hash`

Calculate the CRC32 checksum for `text` and return it in a hexadecimal
string representation. The polynomial used is `0x1EDC6F41`. The initial
value used is `0xFFFFFFFF`, and the final XOR value is also `0xFFFFFFFF`.

- **text** (string): a string
- returns **hash** (string): CRC32 checksum as hex string

```aql
---
name: aqlCrc32
description: |
  Calculate the CRC32 checksum of a string:
---
RETURN CRC32("foobar")
```

## ENCODE_URI_COMPONENT()

`ENCODE_URI_COMPONENT(value) → encodedString`

Return the URI component-encoded string of `value`.

- **value** (string): a string
- returns **encodedString** (string): the URI component-encoded `value`

```aql
---
name: aqlEncodeUriComponent
description: |
  Encode a string with characters that have a special meaning or are not allowed
  in a URI component:
---
RETURN ENCODE_URI_COMPONENT("fünf %")
```

## FIND_FIRST()

`FIND_FIRST(text, search, start, end) → position`

Return the position of the first occurrence of the string `search` inside the
string `text`. Positions start at 0.

- **text** (string): the haystack
- **search** (string): the needle
- **start** (number, *optional*): limit the search to a subset of the text,
  beginning at `start`
- **end** (number, *optional*): limit the search to a subset of the text,
  ending at `end`
- returns **position** (number): the character position of the match. If `search`
  is not contained in `text`, -1 is returned. If `search` is empty, `start` is returned.

```aql
---
name: aqlFindFirst_1
description: |
  Find the first occurrence of a substring:
---
RETURN FIND_FIRST("foobarbaz", "ba")
```

```aql
---
name: aqlFindFirst_2
description: |
  Start the search at position `4` to skip the first occurrence:
---
RETURN FIND_FIRST("foobarbaz", "ba", 4)
```

```aql
---
name: aqlFindFirst_3
description: |
  There is no match if the search is limited to the positions `0` to `3`,
  because the substring would need to end at position `4`:
---
RETURN FIND_FIRST("foobarbaz", "ba", 0, 3)
```

## FIND_LAST()

`FIND_LAST(text, search, start, end) → position`

Return the position of the last occurrence of the string `search` inside the
string `text`. Positions start at 0.

- **text** (string): the haystack
- **search** (string): the needle
- **start** (number, *optional*): limit the search to a subset of the text,
  beginning at *start*
- **end** (number, *optional*): limit the search to a subset of the text,
  ending at *end*
- returns **position** (number): the character position of the match. If `search`
  is not contained in `text`, -1 is returned.
  If `search` is empty, the string length is returned, or `end` + 1.

```aql
---
name: aqlFindLast_1
description: |
  Find the last occurrence of a substring:
---
RETURN FIND_LAST("foobarbaz", "ba")
```

```aql
---
name: aqlFindLast_2
description: |
  There is no match if the search starts at position `7`, after the start of the
  last occurrence:
---
RETURN FIND_LAST("foobarbaz", "ba", 7)
```

```aql
---
name: aqlFindLast_3
description: |
  Limit the search to the positions `0` to `4` to exclude the last occurrence:
---
RETURN FIND_LAST("foobarbaz", "ba", 0, 4)
```

## FNV64()

`FNV64(text) → hash`

Calculate the FNV-1A 64 bit hash for `text` and return it in a hexadecimal
string representation.

- **text** (string): a string
- returns **hash** (string): FNV-1A hash as hex string

```aql
---
name: aqlFnv64
description: |
  Calculate the FNV-1A hash of a string:
---
RETURN FNV64("foobar")
```

## IPV4_FROM_NUMBER()

`IPV4_FROM_NUMBER(numericAddress) → stringAddress`

Converts a numeric IPv4 address value into its string representation.

- **numericAddress** (number): a numeric representation of an IPv4 address, for
  example produced by [`IPV4_TO_NUMBER()`](#ipv4_to_number). The number must be
  an unsigned integer between 0 and 4294967295 (both inclusive).
- returns **stringAddress** (string): the string representation of the IPv4
  address. If the input `numberAddress` is not a valid representation of an
  IPv4 address, the function returns `null` and produces a warning.

```aql
---
name: aqlIPv4FromNumber_1
description: |
  Convert the lowest possible number to an IPv4 address:
---
RETURN IPV4_FROM_NUMBER(0)
```

```aql
---
name: aqlIPv4FromNumber_2
description: |
  Convert the numeric representation of the address `8.8.8.8`:
---
RETURN IPV4_FROM_NUMBER(134744072)
```

```aql
---
name: aqlIPv4FromNumber_3
description: |
  Convert the numeric representation of the localhost address:
---
RETURN IPV4_FROM_NUMBER(2130706433)
```

```aql
---
name: aqlIPv4FromNumber_4
description: |
  Convert the numeric representation of a private network address:
---
RETURN IPV4_FROM_NUMBER(3232235521)
```

```aql
---
name: aqlIPv4FromNumber_5
description: |
  A negative number is not a valid IPv4 address. The result is `null` and a
  warning is raised:
---
RETURN IPV4_FROM_NUMBER(-23) // invalid, produces a warning // expectedWarning(ERROR_QUERY_FUNCTION_ARGUMENT_TYPE_MISMATCH)
```

## IPV4_TO_NUMBER()

`IPV4_TO_NUMBER(stringAddress) → numericAddress`

Converts an IPv4 address string into its numeric representation.

- **stringAddress** (string): a string representing an IPv4 address
- returns **numericAddress** (number): the numeric representation of the IPv4
  address, as an unsigned integer. If the input `stringAddress` is not a valid
  representation of an IPv4 address, the function returns `null` and produces
  a warning.

```aql
---
name: aqlIPv4ToNumber_1
description: |
  Convert the lowest possible IPv4 address to a number:
---
RETURN IPV4_TO_NUMBER("0.0.0.0")
```

```aql
---
name: aqlIPv4ToNumber_2
description: |
  Convert the address `8.8.8.8` to a number:
---
RETURN IPV4_TO_NUMBER("8.8.8.8")
```

```aql
---
name: aqlIPv4ToNumber_3
description: |
  Convert the localhost address to a number:
---
RETURN IPV4_TO_NUMBER("127.0.0.1")
```

```aql
---
name: aqlIPv4ToNumber_4
description: |
  Convert a private network address to a number:
---
RETURN IPV4_TO_NUMBER("192.168.0.1")
```

```aql
---
name: aqlIPv4ToNumber_5
description: |
  For a string that is not a valid IPv4 address, the result is `null` and a
  warning is raised:
---
RETURN IPV4_TO_NUMBER("milk") // invalid, produces a warning // expectedWarning(ERROR_QUERY_FUNCTION_ARGUMENT_TYPE_MISMATCH)
```

## IS_IPV4()

`IS_IPV4(value) → bool`

Check if an arbitrary string is suitable for interpretation as an IPv4 address.

- **value** (string): an arbitrary string
- returns **bool** (bool): `true` if `value` is a string that can be interpreted
  as an IPv4 address. To be considered valid, the string must contain of 4 octets
  of decimal numbers with 1 to 3 digits length each, allowing the values 0 to 255.
  The octets must be separated by periods and must not have padding zeroes.

```aql
---
name: aqlIsIPv4_1
description: |
  Check whether a string is a valid IPv4 address:
---
RETURN IS_IPV4("127.0.0.1")
```

```aql
---
name: aqlIsIPv4_2
description: |
  The octets can have one to three digits:
---
RETURN IS_IPV4("8.8.8.8")
```

```aql
---
name: aqlIsIPv4_3
description: |
  Octets with padding zeros are invalid:
---
RETURN IS_IPV4("008.008.008.008")
```

```aql
---
name: aqlIsIPv4_4
description: |
  An octet with more than three digits is invalid:
---
RETURN IS_IPV4("12345.2.3.4")
```

```aql
---
name: aqlIsIPv4_5
description: |
  An address with fewer than four octets is invalid:
---
RETURN IS_IPV4("12.34")
```

```aql
---
name: aqlIsIPv4_6
description: |
  Values other than strings are invalid:
---
RETURN IS_IPV4(8888)
```

## JSON_PARSE()

`JSON_PARSE(text) → value`

Return an AQL value described by the JSON-encoded input string.

- **text** (string): the string to parse as JSON
- returns **value** (any): the value corresponding to the given JSON text.
  For input values that are no valid JSON strings, the function will return `null`.

```aql
---
name: aqlJsonParse_1
description: |
  Parse a number:
---
RETURN JSON_PARSE("123")
```

```aql
---
name: aqlJsonParse_2
description: |
  Parse an array with elements of different types:
---
RETURN JSON_PARSE("[ true, false, null, -0.5 ]")
```

```aql
---
name: aqlJsonParse_3
description: |
  Parse an object. You can use single quotes for the AQL string to avoid having
  to escape the double quotes of the JSON:
---
RETURN JSON_PARSE('{"a": 1}')
```

```aql
---
name: aqlJsonParse_4
description: |
  Parse a string. The double quotes are part of the JSON:
---
RETURN JSON_PARSE('"abc"')
```

```aql
---
name: aqlJsonParse_5
description: |
  A string without double quotes is not valid JSON. The result is `null` and a
  warning is raised:
---
RETURN JSON_PARSE("abc") // invalid JSON // expectedWarning(ERROR_QUERY_FUNCTION_ARGUMENT_TYPE_MISMATCH)
```

## JSON_STRINGIFY()

`JSON_STRINGIFY(value) → text`

Return a JSON string representation of the input value.

- **value** (any): the value to convert to a JSON string
- returns **text** (string): the JSON string representing `value`.
  For input values that cannot be converted to JSON, the function 
  will return `null`.

```aql
---
name: aqlJsonStringify_1
description: |
  Convert a boolean value to JSON:
---
RETURN JSON_STRINGIFY(true)
```

```aql
---
name: aqlJsonStringify_2
description: |
  Convert a string to JSON, which adds double quotes:
---
RETURN JSON_STRINGIFY("abc")
```

```aql
---
name: aqlJsonStringify_3
description: |
  Convert an array with a nested object to JSON:
---
RETURN JSON_STRINGIFY( [1, {'2': .5}] )
```

## LEFT()

`LEFT(value, n) → substring`

Return the `n` leftmost characters of the string `value`.

To return the rightmost characters, see [`RIGHT()`](#right).\
To take a part from an arbitrary position off the string,
see [`SUBSTRING()`](#substring).

- **value** (string): a string
- **n** (number): how many characters to return
- returns **substring** (string): at most `n` characters of `value`,
  starting on the left-hand side of the string

```aql
---
name: aqlLeft_1
description: |
  Get the first three characters of a string:
---
RETURN LEFT("foobar", 3)
```

```aql
---
name: aqlLeft_2
description: |
  The entire string is returned if it is shorter than the requested length:
---
RETURN LEFT("foobar", 10)
```

## LENGTH()

`LENGTH(str) → length`

Determine the character length of a string.

- **str** (string): a string. If a number is passed, it will be casted to string first.
- returns **length** (number): the character length of `str` (not byte length)

`LENGTH()` can also determine the [number of elements](array.md#length) in an array,
the [number of attribute keys](document-object.md#length) of an object / document and
the [amount of documents](miscellaneous.md#length) in a collection.

```aql
---
name: aqlLengthString_1
description: |
  Get the number of characters of a string:
---
RETURN LENGTH("foobar")
```

```aql
---
name: aqlLengthString_2
description: |
  Characters that are encoded using multiple bytes in UTF-8 count as one
  character each:
---
RETURN LENGTH("电脑坏了")
```

## LEVENSHTEIN_DISTANCE()

`LEVENSHTEIN_DISTANCE(value1, value2) → distance`

Calculate the [Damerau-Levenshtein distance](https://en.wikipedia.org/wiki/Damerau%E2%80%93Levenshtein_distance)
between two strings.

- **value1** (string): a string
- **value2** (string): a string
- returns **distance** (number): calculated Damerau-Levenshtein distance
  between the input strings `value1` and `value2`

```aql
---
name: aqlLevenshteinDistance_1
description: |
  Three characters need to be removed to get from one string to the other:
---
RETURN LEVENSHTEIN_DISTANCE("foobar", "bar")
```

```aql
---
name: aqlLevenshteinDistance_2
description: |
  Whitespace characters count, too:
---
RETURN LEVENSHTEIN_DISTANCE(" ", "")
```

```aql
---
name: aqlLevenshteinDistance_3
description: |
  Compare two sentences that differ in multiple words:
---
RETURN LEVENSHTEIN_DISTANCE("The quick brown fox jumps over the lazy dog", "The quick black dog jumps over the brown fox")
```

```aql
---
name: aqlLevenshteinDistance_4
description: |
  Compare two strings with umlauts. A missing word of five characters and a
  space result in a distance of `6`:
---
RETURN LEVENSHTEIN_DISTANCE("der mötör trötet", "der trötet")
```

## LIKE()

`LIKE(text, search, caseInsensitive) → bool`

Check whether the pattern `search` is contained in the string `text`,
using wildcard matching.

- `_`: A single arbitrary character
- `%`: Zero, one or many arbitrary characters
- `\\_`: A literal underscore
- `\\%`: A literal percent sign

{{< info >}}
Literal backslashes require different amounts of escaping depending on the
context:
- `\` in bind variables (_Table_ view mode) in the web interface (automatically
  escaped to `\\` unless the value is wrapped in double quotes and already
  escaped properly)
- `\\` in bind variables (_JSON_ view mode) and queries in the web interface
- `\\` in bind variables in _arangosh_
- `\\\\` in queries in _arangosh_
- Double the amount compared to _arangosh_ in shells that use backslashes for
escaping (`\\\\` in bind variables and `\\\\\\\\` in queries)

The AQL examples in this documentation use the escaping of the web interface,
so you can paste them into its query editor and run them unchanged.
{{< /info >}}

The `LIKE()` function cannot be accelerated by any sort of index. However,
the [ArangoSearch `LIKE()` function](arangosearch.md#like) that
is used in the context of a `SEARCH` operation is backed by View indexes.

- **text** (string): the string to search in
- **search** (string): a search pattern that can contain the wildcard characters
  `%` (meaning any sequence of characters, including none) and `_` (any single
  character). Literal `%` and `_` must be escaped with backslashes.
  *search* cannot be a variable or a document attribute. The actual value must
  be present at query parse time already.
- **caseInsensitive** (bool, *optional*): if set to `true`, the matching will be
  case-insensitive. The default is `false`.
- returns **bool** (bool): `true` if the pattern is contained in `text`,
  and `false` otherwise

```aql
---
name: aqlLikeString_1
description: |
  The `_` wildcard matches exactly one character, whereas `%` matches any number
  of characters:
---
RETURN [
  LIKE("cart", "ca_t"),
  LIKE("carrot", "ca_t"),
  LIKE("carrot", "ca%t")
]
```

```aql
---
name: aqlLikeString_2
description: |
  The pattern needs to match the entire text. Use a `%` wildcard on both sides
  to find a substring:
---
RETURN [
  LIKE("foo bar baz", "bar"),
  LIKE("foo bar baz", "%bar%"),
  LIKE("bar", "%bar%")
]
```

```aql
---
name: aqlLikeString_3
description: |
  The matching is case-sensitive unless you set the third argument to `true`:
---
RETURN [
  LIKE("FoO bAr BaZ", "fOo%bAz"),
  LIKE("FoO bAr BaZ", "fOo%bAz", true)
]
```

## LOWER()

`LOWER(value) → lowerCaseString`

Convert upper-case letters in `value` to their lower-case counterparts.
All other characters are returned unchanged.

The case mapping follows the rules of the configured
[server language](../../components/arangodb-server/options.md#--icu-language),
which matters for Greek, Turkish, Azeri, and Lithuanian. For example,
`LOWER("I")` returns `"ı"` with a Turkish server language.

- **value** (string): a string
- returns **lowerCaseString** (string): `value` with upper-case characters converted
  to lower-case characters

```aql
---
name: aqlLower
description: |
  Convert a string to lower-case:
---
RETURN LOWER("AVOcado")
```

## LTRIM()

`LTRIM(value, chars) → strippedString`

Return the string `value` with whitespace stripped from the start only.

To strip from the end only, see [`RTRIM()`](#rtrim).\
To strip both sides, see [`TRIM()`](#trim).

- **value** (string): a string
- **chars** (string, *optional*): override the characters that should
  be removed from the string. It defaults to `\r\n \t` (i.e. `0x0d`, `0x0a`,
  `0x20` and `0x09`).
- returns **strippedString** (string): `value` without `chars` at the
  left-hand side

```aql
---
name: aqlLtrim_1
description: |
  A string without leading whitespace is returned unchanged:
---
RETURN LTRIM("foo bar")
```

```aql
---
name: aqlLtrim_2
description: |
  Remove the leading whitespace, but not the trailing whitespace:
---
RETURN LTRIM("  foo bar  ")
```

```aql
---
name: aqlLtrim_3
description: |
  Remove a custom set of characters from the start of the string:
---
RETURN LTRIM("--==[foo-bar]==--", "-=[]")
```

## MD5()

`MD5(text) → hash`

Calculate the MD5 checksum for `text` and return it in a hexadecimal
string representation.

- **text** (string): a string
- returns **hash** (string): MD5 checksum as hex string

```aql
---
name: aqlMd5
description: |
  Calculate the MD5 checksum of a string:
---
RETURN MD5("foobar")
```

## NGRAM_POSITIONAL_SIMILARITY()

`NGRAM_POSITIONAL_SIMILARITY(input, target, ngramSize) → similarity`

Calculates the [_n_-gram similarity](https://webdocs.cs.ualberta.ca/~kondrak/papers/spire05.pdf)
between `input` and `target` using _n_-grams with minimum and maximum length of
`ngramSize`.

The similarity is calculated by counting how long the longest sequence of
matching _n_-grams is, divided by the **longer argument's** total _n_-gram count.
Partially matching _n_-grams are counted, whereas
[`NGRAM_SIMILARITY()`](#ngram_similarity) counts only fully matching _n_-grams.

The _n_-grams for both input and target are calculated on the fly,
not involving Analyzers.

- **input** (string): source text to be tokenized into _n_-grams
- **target** (string): target text to be tokenized into _n_-grams
- **ngramSize** (number): minimum as well as maximum _n_-gram length
- returns **similarity** (number): value between `0.0` and `1.0`

```aql
---
name: aqlNgramPositionalSimilarity
description: |
  Compare two pairs of similar strings, each with an _n_-gram length of `2` and
  `3`:
---
RETURN [
  NGRAM_POSITIONAL_SIMILARITY("quick fox", "quick foxx", 2),
  NGRAM_POSITIONAL_SIMILARITY("quick fox", "quick foxx", 3),
  NGRAM_POSITIONAL_SIMILARITY("quick fox", "quirky fox", 2),
  NGRAM_POSITIONAL_SIMILARITY("quick fox", "quirky fox", 3)
]
```

## NGRAM_SIMILARITY()

`NGRAM_SIMILARITY(input, target, ngramSize) → similarity`

Calculates [_n_-gram similarity](https://webdocs.cs.ualberta.ca/~kondrak/papers/spire05.pdf)
between `input` and `target` using _n_-grams with minimum and maximum length of
`ngramSize`.

The similarity is calculated by counting how long the longest sequence of
matching _n_-grams is, divided by **target's** total _n_-gram count.
Only fully matching _n_-grams are counted, whereas
[`NGRAM_POSITIONAL_SIMILARITY()`](#ngram_positional_similarity) counts partially
matching _n_-grams too. This behavior matches the similarity measure used in
[`NGRAM_MATCH()`](arangosearch.md#ngram_match).

The _n_-grams for both input and target are calculated on the fly, not involving
Analyzers.

- **input** (string): source text to be tokenized into _n_-grams
- **target** (string): target text to be tokenized into _n_-grams
- **ngramSize** (number): minimum as well as maximum _n_-gram length
- returns **similarity** (number): value between `0.0` and `1.0`

```aql
---
name: aqlNgramSimilarity
description: |
  Compare two pairs of similar strings, each with an _n_-gram length of `2` and
  `3`:
---
RETURN [
  NGRAM_SIMILARITY("quick fox", "quick foxx", 2),
  NGRAM_SIMILARITY("quick fox", "quick foxx", 3),
  NGRAM_SIMILARITY("quick fox", "quirky fox", 2),
  NGRAM_SIMILARITY("quick fox", "quirky fox", 3)
]
```

## PARTITION()

`PARTITION(value, separator, occurrence) → strArray`

Split the given string `value` at a single occurrence of the `separator` and
return an array of exactly three strings:

1. The part before the separator.
2. The separator itself.
3. The part after the separator.

Unlike [`SPLIT()`](#split), which splits a string at every occurrence of a
separator (and whose `limit` parameter only caps the number of returned parts,
discarding the rest of the string), `PARTITION()` splits at a single occurrence
and always returns an array of three elements, keeping everything after the
separator in the last element. This makes it convenient to use together with
[array destructuring](../operators.md#array-destructuring).

- **value** (string): The string to split.
- **separator** (string): A non-empty string to split the `value` at.
- **occurrence** (number, *optional*): which occurrence of the `separator` to
  split at. The default is `1`. A positive value selects the n-th occurrence
  counted from the start of the string (`1` is the first match), and a negative
  value selects from the end (`-1` is the last match).
- returns **strArray** (array\|null): An array of three strings (the part before
  the matched occurrence of the `separator`, the `separator` itself, and the part
  after it).

  If the requested occurrence of the `separator` does not exist, the
  result depends on the sign of `occurrence`: for a positive `occurrence`, the
  array is `[ value, "", "" ]`, and for a negative `occurrence`, the array is
  `[ "", "", value ]`.

  The function returns `null` and raises a query warning if
  the `value` or the `separator` is not a string, if the `separator` is an empty
  string, or if the `occurrence` is `0` or not an integer.

```aql
---
name: aqlPartition_1
description: |
  Split a string at the first occurrence of the separator:
---
RETURN PARTITION("foo:bar:baz", ":")
```

```aql
---
name: aqlPartition_2
description: |
  The `separator` can be a multi-character string:
---
RETURN PARTITION("before:delimiter:after", ":delimiter:")
```

```aql
---
name: aqlPartition_3
description: |
  If the `separator` is not found, the whole `value` is returned as the first
  element and the other two elements are empty strings:
---
RETURN PARTITION("foo-bar", ":")
```

```aql
---
name: aqlPartitionOcc_2
description: |
  Split at the last occurrence of the separator:
---
RETURN PARTITION("foo:bar:baz", ":", -1)
```

```aql
---
name: aqlPartitionOcc_3
description: |
  Combine `PARTITION()` with array destructuring to assign the three parts to
  individual variables:
---
LET [before, delim, after] = PARTITION("foo:bar:baz", ":", -1)
RETURN after
```

```aql
---
name: aqlPartitionOcc_4
description: |
  A positive `occurrence` that exceeds the number of matches returns the whole
  `value` as the first element:
---
RETURN PARTITION("foo-bar", "-", 5)
```

```aql
---
name: aqlPartitionOcc_5
description: |
  A negative `occurrence` that exceeds the number of matches returns the whole
  `value` as the last element:
---
RETURN PARTITION("foo-bar", "-", -5)
```

## RANDOM_TOKEN()

`RANDOM_TOKEN(length) → randomString`

Generate a pseudo-random token string with the specified length.
The algorithm for token generation should be treated as opaque.

- **length** (number): desired string length for the token. It must be greater
  or equal to 0 and at most 65536. A `length` of 0 returns an empty string.
- returns **randomString** (string): a generated token consisting of lowercase
  letters, uppercase letters and numbers

```aql
---
name: aqlRandomToken
description: |
  Generate two random tokens with a length of eight characters:
---
RETURN [
  RANDOM_TOKEN(8),
  RANDOM_TOKEN(8)
]
```

## REGEX_MATCHES()

`REGEX_MATCHES(text, regex, caseInsensitive) → stringArray`

Return the first match of the `regex` in the given string `text`, along with the
text that each capturing group of the `regex` matched.

- **text** (string): the string to search in
- **regex** (string): a [regular expression](#regular-expression-syntax)
  to use for matching the `text`
- **caseInsensitive** (bool, *optional*): if set to `true`, the matching will be
  case-insensitive. The default is `false`.
- returns **stringArray** (array\|null): an array of strings containing the match
  and the text captured by the groups, `null` if the `regex` does not match the
  `text`, or `null` and a warning if the expression is invalid

The function reports the first match only, not every match in the `text`. The
`regex` does not need to match the entire `text` unless you anchor it with `^`
and `$`. Note that `$` also matches before a line terminator at the end of the
`text`. Use `\z` instead of `$` to rule this out (see [Assertions](#assertions)).

The first element of the returned array is always the entire match, even if you
do not define any [capturing group](#groups-and-back-references). Every capturing
group adds one more element, ordered by the position of the groups' opening
parentheses. A capturing group that is part of the expression but does not
participate in the match, such as a skipped optional group, contributes an empty
string. Non-capturing groups (`(?:...)`) do not add elements.

If the `regex` does not match the `text`, the function returns `null` but does
**not** raise a warning. A warning is only raised in addition to the `null` value
if the regular expression itself is invalid.

{{< info >}}
Up to v3.12.12, `REGEX_MATCHES()` returns `[ "" ]` for an empty `text` and a
non-empty `regex` without evaluating the `regex`. From v3.12.13 onward, an empty
`text` is matched like any other string. A `regex` that can match an empty
string, such as `^$`, returns `[ "" ]`, whereas one that cannot, such as
`^[a-z]+$`, returns `null`.
{{< /info >}}

```aql
---
name: aqlRegexMatches_1
description: |
  An anchored expression without capturing groups. The only element is the
  entire match, which is the full input string in this case:
---
RETURN REGEX_MATCHES("My-us3r_n4m3", "^[a-z0-9_-]{3,16}$", true)
```

```aql
---
name: aqlRegexMatches_2
description: |
  An expression that doesn't match returns `null` and no warning. The `h` is
  not a valid hexadecimal digit here:
---
RETURN REGEX_MATCHES("#4d82h4", "^#?([a-f0-9]{6}|[a-f0-9]{3})$", true)
```

```aql
---
name: aqlRegexMatches_3
description: |
  An anchored expression with three capturing groups. The entire match is
  followed by the text that each group captured:
---
RETURN REGEX_MATCHES("john@doe.com", "^([a-z0-9_\\.-]+)@([\\da-z-]+)\\.([a-z\\.]{2,6})$", false)
```

```aql
---
name: aqlRegexMatches_4
description: |
  An unanchored expression that matches three times in the input string. Only
  the first match is reported, followed by the text that its two capturing
  groups matched:
---
RETURN REGEX_MATCHES("foo=1, bar=22, baz=333", "(\\w+)=(\\d+)")
```

```aql
---
name: aqlRegexMatches_5
description: |
  The third capturing group is optional. It contributes an empty string if it
  doesn't take part in the match, and the text it captured if it does. The
  non-capturing group around it adds no element of its own:
---
RETURN [
  REGEX_MATCHES("v2.5", "v(\\d+)\\.(\\d+)(?:\\.(\\d+))?"),
  REGEX_MATCHES("v2.5.1", "v(\\d+)\\.(\\d+)(?:\\.(\\d+))?")
]
```

## REGEX_SPLIT()

`REGEX_SPLIT(text, splitExpression, caseInsensitive, limit) → stringArray`

Split the given string `text` into a list of strings at positions where
`splitExpression` matches.

- **text** (string): the string to split
- **splitExpression** (string): a [regular expression](#regular-expression-syntax)
  to use for splitting the `text`. You can define a capturing group to keep matches
- **caseInsensitive** (bool, *optional*): if set to `true`, the matching will be
  case-insensitive. The default is `false`.
- **limit** (number, *optional*): limit the number of split values in the result.
  If no `limit` is given, the number of splits returned is not bounded.
- returns **stringArray** (array): an array of strings, or `null` and a warning
  if the expression is invalid

The matched separators are removed from the result unless you wrap them in a
[capturing group](#groups-and-back-references), in which case the captured text
is kept as an element between the surrounding parts.

```aql
---
name: aqlRegexSplit_1
description: |
  Split a string at line breaks of the LF, CRLF, and CR styles. The `\r\n`
  alternative has to come first, or the halves of a CRLF match separately and
  leave an empty element between them. The `\R` shorthand matches all three.
---
RETURN REGEX_SPLIT("This is a line (LF).\nThis is another line (CRLF).\r\nThis again is a line (CR).\rThe last line.", "\r\n|\r|\n")
```

```aql
---
name: aqlRegexSplit_2
description: |
  Split at any run of whitespace and commas. The quantifier makes
  consecutive separators count as one, so that no empty elements are
  produced:
---
RETURN REGEX_SPLIT("hypertext language, programming", "[\\s, ]+")
```

```aql
---
name: aqlRegexSplit_3
description: |
  The separator is discarded unless a capturing group keeps it:
---
RETURN [
  REGEX_SPLIT("Capture the article", "(the)"),
  REGEX_SPLIT("Don't capture the article", "the")
]
```

```aql
---
name: aqlRegexSplit_4
description: |
  Split case-insensitively, so that the pattern `a,b` also matches `A,B`,
  and limit the result to three elements:
---
RETURN REGEX_SPLIT("cA,Bc,A,BcA,BcA,Bc", "a,b", true, 3)
```

## REGEX_TEST()

`REGEX_TEST(text, search, caseInsensitive) → bool`

Check whether the pattern `search` is contained in the string `text`,
using regular expression matching.

- **text** (string): the string to search in
- **search** (string): a [regular expression](#regular-expression-syntax)
  search pattern
- **caseInsensitive** (bool, *optional*): if set to `true`, the matching will be
  case-insensitive. The default is `false`.
- returns **bool** (bool): `true` if the pattern is contained in `text`,
  and `false` otherwise, or `null` and a warning if the expression is invalid

A partial match anywhere in the `text` is sufficient. Anchor the pattern with `^`
and `$` if you want it to match the entire `text`. Note that `$` also matches
before a line terminator at the end of the `text`. Use `\z` instead of `$` to
rule this out (see [Assertions](#assertions)). Capturing groups have no
effect on the result. Use [`REGEX_MATCHES()`](#regex_matches) if you need the
matched text.

```aql
---
name: aqlRegexTest_1
description: |
  An unanchored pattern only needs to occur somewhere in the string:
---
RETURN REGEX_TEST("the quick brown fox", "the.*fox")
```

```aql
---
name: aqlRegexTest_2
description: |
  An anchored pattern has to match the entire string:
---
RETURN REGEX_TEST("the quick brown fox", "^(a|the)\\s+(quick|slow).*f.x$")
```

```aql
---
name: aqlRegexTest_3
description: |
  The dot doesn't match line terminators, but an explicit `\n` does, letting
  the pattern span multiple lines:
---
RETURN REGEX_TEST("the\nquick\nbrown\nfox", "^the(\n[a-w]+)+\nfox$")
```

## REGEX_REPLACE()

`REGEX_REPLACE(text, search, replacement, caseInsensitive) → string`

Replace the pattern `search` with the string `replacement` in the string
`text`, using regular expression matching.

- **text** (string): the string to search in
- **search** (string): a [regular expression](#regular-expression-syntax)
  search pattern
- **replacement** (string): the string to replace the `search` pattern with.
  It may reference [capturing groups](#groups-and-back-references) of the
  `search` pattern
- **caseInsensitive** (bool, *optional*): if set to `true`, the matching will be
  case-insensitive. The default is `false`.
- returns **string** (string): the string `text` with the `search` regex
  pattern replaced with the `replacement` string wherever the pattern exists
  in `text`, or `null` and a warning if the expression is invalid

All occurrences of the pattern are replaced, not just the first one.

In the `replacement`, `$0` refers to the entire match and `$1` to `$9` refer to
the text captured by the respective capturing group of the `search` pattern.
You can refer to a named capturing group with `${name}`. Referencing a group
number that the `search` pattern does not define returns `null` and raises a
warning. To insert a literal dollar sign, escape it as `\$`.

{{< warning >}}
The `$1` syntax is only meaningful in the `replacement`. Inside the `search`
pattern, use the back reference syntax `\1` to `\9` instead, because `$` is the
end-of-string assertion there. A pattern like `(a[0-9]{2}).*$1` therefore never
matches anything, whereas `(a[0-9]{2}).*\1` matches a repetition of what the
first group captured.
{{< /warning >}}

```aql
---
name: aqlRegexReplace_1
description: |
  Replace everything from `the` up to and including `fox` with a fixed
  string:
---
RETURN REGEX_REPLACE("the quick brown fox", "the.*fox", "jumped over")
```

```aql
---
name: aqlRegexReplace_2
description: |
  The matching is case-sensitive by default, so only the lower-case `a` is
  replaced and the upper-case ones are left alone:
---
RETURN REGEX_REPLACE("An Avocado", "a", "_")
```

```aql
---
name: aqlRegexReplace_3
description: |
  With `caseInsensitive` set to `true`, every occurrence is replaced
  regardless of its case:
---
RETURN REGEX_REPLACE("An Avocado", "a", "_", true)
```

```aql
---
name: aqlRegexReplace_4
description: |
  Reorder the parts of a date by referring to the capturing groups of the
  `search` pattern with `$1` to `$9` in the `replacement`:
---
RETURN REGEX_REPLACE("2024-01-31", "(\\d{4})-(\\d{2})-(\\d{2})", "$3/$2/$1")
```

```aql
---
name: aqlRegexReplace_5
description: |
  Collapse doubled words by matching a repetition with the back reference `\1`
  in the `search` pattern, and keeping a single occurrence with `$1` in the
  `replacement`:
---
RETURN REGEX_REPLACE("the the quick quick fox", "(\\w+) \\1", "$1")
```

```aql
---
name: aqlRegexReplace_6
description: |
  A named capturing group can be referred to by name in the `replacement`,
  using `${name}` instead of a group number:
---
RETURN REGEX_REPLACE("Jane Roe", "(?<first>\\w+) (?<last>\\w+)", "${last}, ${first}")
```

## REPEAT()

`REPEAT(value, count, separator) → repeatedString`

Repeat the input as many times as specified, optionally with a separator.

- **value** (string): a string
- **count** (number): how often to repeat the `value`
- **separator** (string, *optional*): a string to place between repetitions
- returns **repeatedString** (string\|null): a new string with the `value`
  repeated `count` times, or `null` and a warning if the output string exceeds
  the limit of 16 MB

```aql
---
name: aqlRepeat_1
description: |
  Repeat a string three times:
---
RETURN REPEAT("foo", 3)
```

```aql
---
name: aqlRepeat_2
description: |
  Place a separator between the repetitions:
---
RETURN REPEAT("foo", 3, " | ")
```

```aql
---
name: aqlRepeat_3
description: |
  A number is converted to a string first:
---
RETURN REPEAT(5, 5)
```

## REVERSE()

`REVERSE(value) → reversedString`

Return the reverse of the string `value`.

- **value** (string): a string
- returns **reversedString** (string): a new string with the characters in
  reverse order

The string is reversed by Unicode code point and not by byte. Code points above
U+FFFF, such as most emoji, are kept intact although they are encoded using
multiple bytes in UTF-8.

Note that what a reader perceives as a single character can be comprised of
multiple code points, for example a letter followed by a combining diacritical
mark, a symbol followed by a variation selector, or emoji joined by zero-width
joiners. Such sequences are reversed code point by code point like everything
else, which can change how the string is rendered.

Up to v3.12.12, code points above U+FFFF are each turned into two U+FFFD
replacement characters, and everything before a U+FFFF character in the input
is dropped.

To reverse an array, see the [`REVERSE()` array function](array.md#reverse).

```aql
---
name: aqlReverse_1
description: |
  Reverse a string that is comprised of ASCII characters:
---
RETURN REVERSE("foobar")
```

```aql
---
name: aqlReverse_2
description: |
  Reverse a string with characters that are each encoded using multiple bytes
  in UTF-8:
---
RETURN REVERSE("电脑坏了")
```

```aql
---
name: aqlReverse_3
description: |
  Reverse a string that contains an emoji with a code point above U+FFFF
  (U+1F951 Avocado). It remains a single character:
---
RETURN REVERSE("We 🥑 avocado!")
```

```aql
---
name: aqlReverse_4
description: |
  The heart emoji is comprised of two code points, the Black Heart Symbol
  (U+2764) and the Variation Selector-16 (U+FE0F). Reversing the string moves
  the variation selector in front of the symbol, which can change how the text
  is displayed:
---
RETURN REVERSE("We ❤️ avocado!")
```

## RIGHT()

`RIGHT(value, length) → substring`

Return the `length` rightmost characters of the string `value`.

To return the leftmost characters, see [`LEFT()`](#left).\
To take a part from an arbitrary position off the string,
see [`SUBSTRING()`](#substring).

- **value** (string): a string
- **length** (number): how many characters to return
- returns **substring** (string): at most `length` characters of `value`,
  starting on the right-hand side of the string

```aql
---
name: aqlRight_1
description: |
  Get the last three characters of a string:
---
RETURN RIGHT("foobar", 3)
```

```aql
---
name: aqlRight_2
description: |
  The entire string is returned if it is shorter than the requested length:
---
RETURN RIGHT("foobar", 10)
```

## RTRIM()

`RTRIM(value, chars) → strippedString`

Return the string `value` with whitespace stripped from the end only.

To strip from the start only, see [`LTRIM()`](#ltrim).\
To strip both sides, see [`TRIM()`](#trim).

- **value** (string): a string
- **chars** (string, *optional*): override the characters that should
  be removed from the string. It defaults to `\r\n \t` (i.e. `0x0d`, `0x0a`,
  `0x20` and `0x09`).
- returns **strippedString** (string): `value` without `chars` at the
  right-hand side

```aql
---
name: aqlRtrim_1
description: |
  A string without trailing whitespace is returned unchanged:
---
RETURN RTRIM("foo bar")
```

```aql
---
name: aqlRtrim_2
description: |
  Remove the trailing whitespace, but not the leading whitespace:
---
RETURN RTRIM("  foo bar  ")
```

```aql
---
name: aqlRtrim_3
description: |
  Remove a custom set of characters from the end of the string:
---
RETURN RTRIM("--==[foo-bar]==--", "-=[]")
```

## SHA1()

`SHA1(text) → hash`

Calculate the SHA1 checksum for `text` and returns it in a hexadecimal
string representation.

- **text** (string): a string
- returns **hash** (string): SHA1 checksum as hex string

```aql
---
name: aqlSha1
description: |
  Calculate the SHA1 checksum of a string:
---
RETURN SHA1("foobar")
```

## SHA256()

`SHA256(text) → hash`

Calculate the SHA256 checksum for `text` and return it in a hexadecimal
string representation.

- **text** (string): a string
- returns **hash** (string): SHA256 checksum as hex string

```aql
---
name: aqlSha256
description: |
  Calculate the SHA256 checksum of a string:
---
RETURN SHA256("foobar")
```

## SHA512()

`SHA512(text) → hash`

Calculate the SHA512 checksum for `text` and return it in a hexadecimal
string representation.

- **text** (string): a string
- returns **hash** (string): SHA512 checksum as hex string

```aql
---
name: aqlSha512
description: |
  Calculate the SHA512 checksum of a string:
---
RETURN SHA512("foobar")
```

## SOUNDEX()

`SOUNDEX(value) → soundexString`

Return the [Soundex](https://en.wikipedia.org/wiki/Soundex)
fingerprint of `value`.

- **value** (string): a string
- returns **soundexString** (string): a Soundex fingerprint of `value`

```aql
---
name: aqlSoundex
description: |
  Words that sound alike have the same Soundex fingerprint, even if they are
  spelled differently:
---
RETURN [
  SOUNDEX("example"),
  SOUNDEX("ekzampul"),
  SOUNDEX("soundex"),
  SOUNDEX("sounteks")
]
```

## SPLIT()

`SPLIT(value, separator, limit) → strArray`

Split the given string `value` into a list of strings, using the `separator`.

To split a string at a single occurrence of a separator and always get an array
of three elements (before, separator, and after the match), use the
[`PARTITION()` function](#partition) instead.

To split a document identifier (`_id`) into the collection name and document key
(`_key`), you should use the more optimized
[`PARSE_IDENTIFIER()` function](document-object.md#parse_identifier), respectively
[`PARSE_COLLECTION()`](document-object.md#parse_collection) or
[`PARSE_KEY()`](document-object.md#parse_key) to only extract the name or key.

- **value** (string): a string
- **separator** (string): either a string or a list of strings. If `separator` is
  an empty string, `value` will be split into a list of characters. If no `separator`
  is specified, `value` will be returned as array.
- **limit** (number, *optional*): limit the number of split values in the result.
  If no `limit` is given, the number of splits returned is not bounded.
- returns **strArray** (array): an array of strings

```aql
---
name: aqlSplit_1
description: |
  Split a string at every hyphen:
---
RETURN SPLIT( "foo-bar-baz", "-" )
```

```aql
---
name: aqlSplit_2
description: |
  Limit the result to one element. The rest of the string is discarded:
---
RETURN SPLIT( "foo-bar-baz", "-", 1 )
```

```aql
---
name: aqlSplit_3
description: |
  Split a string using multiple separators:
---
RETURN SPLIT( "foo, bar & baz", [ ", ", " & " ] )
```

## STARTS_WITH()

`STARTS_WITH(text, prefix) → startsWith`

Check whether the given string starts with `prefix`.

There is a corresponding [`STARTS_WITH()` ArangoSearch function](arangosearch.md#starts_with)
that can utilize View indexes.

- **text** (string): a string to compare against
- **prefix** (string): a string to test for at the start of the text
- returns **startsWith** (bool): whether the text starts with the given prefix

```aql
---
name: aqlStartsWith_1
description: |
  Check whether a string starts with a prefix:
---
RETURN STARTS_WITH("foobar", "foo")
```

```aql
---
name: aqlStartsWith_2
description: |
  The result is `false` if the string doesn't start with the prefix:
---
RETURN STARTS_WITH("foobar", "baz")
```

---

`STARTS_WITH(text, prefixes, minMatchCount) → startsWith`

Check if the given string starts with one of the `prefixes`.

- **text** (string): a string to compare against
- **prefixes** (array): an array of strings to test for at the start of the text
- **minMatchCount** (number, _optional_): minimum number of prefixes that
  should be satisfied. The default is `1` and it is the only meaningful value
  unless `STARTS_WITH()` is used in the context of a `SEARCH` expression where
  an attribute can have multiple values at the same time
- returns **startsWith** (bool): whether the text starts with at least
  *minMatchCount* of the given prefixes

```aql
---
name: aqlStartsWith_3
description: |
  By default, it is sufficient if one of the prefixes matches:
---
RETURN STARTS_WITH("foobar", ["bar", "foo"])
```

```aql
---
name: aqlStartsWith_4
description: |
  The result is `false` if none of the prefixes match:
---
RETURN STARTS_WITH("foobar", ["bar", "baz"])
```

## SUBSTITUTE()

`SUBSTITUTE(value, search, replace, limit) → substitutedString`

Replace search values in the string `value`.

- **value** (string): a string
- **search** (string\|array): if `search` is a string, all occurrences of
  `search` will be replaced in `value`. If `search` is an array of strings,
  each occurrence of a value contained in `search` will be replaced by the
  corresponding array element in `replace`. If `replace` has less list items
  than `search`, occurrences of unmapped `search` items will be replaced by an
  empty string.
  An empty search string matches at every character position, including the
  start and end of `value`. For example,
  `SUBSTITUTE("abc", "", "_")` returns `"_a_b_c_"`.
- **replace** (string\|array, *optional*): a replacement string, or an array of
  strings to replace the corresponding elements of `search` with. Can have less
  elements than `search` or be left out to remove matches. If `search` is an array
  but `replace` is a string, then all matches will be replaced with `replace`.
- **limit** (number, *optional*): cap the number of replacements to this value
- returns **substitutedString** (string): a new string with matches replaced
  (or removed)

The string is processed in a single pass from left to right. The leftmost
match is replaced and the search continues after the end of the match, so that
replaced text is not searched again. If multiple search values match at the
same position, the one that comes first in `search` wins. After a match of an
empty search string, a non-empty search value can still match at the same
position. For example, `SUBSTITUTE("abc", ["b", ""], ["-", "_"])` returns
`"_a-_c_"`, whereas `SUBSTITUTE("abc", ["", "b"], ["_", "-"])` returns
`"_a_-_c_"`.

```aql
---
name: aqlSubstitute_1
description: |
  Replace a substring:
---
RETURN SUBSTITUTE( "the quick brown foxx", "quick", "lazy" )
```

```aql
---
name: aqlSubstitute_2
description: |
  Replace multiple substrings with different values:
---
RETURN SUBSTITUTE( "the quick brown foxx", [ "quick", "foxx" ], [ "slow", "dog" ] )
```

```aql
---
name: aqlSubstitute_3
description: |
  Limit the number of replacements to `1`, so that only the first match is
  replaced:
---
RETURN SUBSTITUTE( "the quick brown foxx", [ "the", "foxx" ], [ "that", "dog" ], 1 )
```

```aql
---
name: aqlSubstitute_4
description: |
  If there are fewer replacement values than search values, the matches without
  a replacement value are removed, like `foxx` in this case:
---
RETURN SUBSTITUTE( "the quick brown foxx", [ "the", "quick", "foxx" ], [ "A", "VOID!" ] )
```

```aql
---
name: aqlSubstitute_5
description: |
  Replace multiple substrings with the same value:
---
RETURN SUBSTITUTE( "the quick brown foxx", [ "quick", "foxx" ], "xx" )
```

---

`SUBSTITUTE(value, mapping, limit) → substitutedString`

Alternatively, `search` and `replace` can be specified in a combined value.

- **value** (string): a string
- **mapping** (object): a lookup map with search strings as keys and replacement
  strings as values. Empty strings and `null` as values remove matches.
  Note that there is no defined order in which the mapping is processed. In case
  of overlapping searches and substitutions, one time the first entry may win,
  another time the second. If you need to ensure a specific order then choose
  the array-based variant of this function
- **limit** (number, *optional*): cap the number of replacements to this value
- returns **substitutedString** (string): a new string with matches replaced
  (or removed)

```aql
---
name: aqlSubstitute_6
description: |
  Use an object to map each search value to its replacement value:
---
RETURN SUBSTITUTE("the quick brown foxx", {
  "quick": "small",
  "brown": "slow",
  "foxx": "ant"
})
```

```aql
---
name: aqlSubstitute_7
description: |
  Use an empty string or `null` as the replacement value to remove the matches:
---
RETURN SUBSTITUTE("the quick brown foxx", { 
  "quick": "",
  "brown": null,
  "foxx": "ant"
})
```

```aql
---
name: aqlSubstitute_8
description: |
  Limit the number of replacements to `2`, so that the third match is preserved:
---
RETURN SUBSTITUTE("the quick brown foxx", {
  "quick": "small",
  "brown": "slow",
  "foxx": "ant"
}, 2)
```

## SUBSTRING()

`SUBSTRING(value, offset, length) → substring`

Return a substring of `value`.

To return the rightmost characters, see [`RIGHT()`](#right).\
To return the leftmost characters, see [`LEFT()`](#left).

- **value** (string): a string
- **offset** (number): start at this character of the string. Offsets start at 0.
  Negative offsets start from the end of the string. The last character has an
  index of -1
- **length** (number, *optional*): take this many characters. Omit the parameter
  to get the substring from `offset` to the end of the string
- returns **substring** (string): a substring of `value`

```aql
---
name: aqlSubstring_1
description: |
  Get a substring starting at the 6th character and until the end of the string:
---
RETURN SUBSTRING("Holy Guacamole!", 5)
```

```aql
---
name: aqlSubstring_2
description: |
  Get a 4 characters long substring, starting at the 11th character:
---
RETURN SUBSTRING("Holy Guacamole!", 10, 4)
```

```aql
---
name: aqlSubstring_3
description: |
  Get a 4 characters long substring, starting at the 5th from last character:
---
RETURN SUBSTRING("Holy Guacamole!", -5, 4)
```

## SUBSTRING_BYTES()

`SUBSTRING_BYTES(value, offset, length, left, right) → substring`

Return a substring of `value`, using an `offset` and `length` in bytes instead
of in number of characters.

This function is intended to be used together with the
[`OFFSET_INFO()` function](arangosearch.md#offset_info) for
[search highlighting](../../indexes-and-search/arangosearch/search-highlighting.md).

- **value** (string): a string
- **offset** (number): start at this byte of the UTF-8 encoded string.
  Offsets start at 0. Negative offsets start from the end of the string.
  The last byte has an index of -1. The offset needs to coincide with the
  beginning of a character's byte sequence
- **length** (number, *optional*): take this many bytes. Omit the parameter to
  get the substring from `offset` to the end of the string. The end byte
  (`offset` + `length`) needs to coincide with the end of a character's
  byte sequence
- **left** (number, *optional*): move the beginning of the substring to the left
  by this number of **characters**. If not specified, the default value is `0`.
- **right** (number, *optional*): move the ending of the substring to the right
  by this number of **characters**. If not specified, the default value is the
  value of `left`.
- returns **substring** (string\|null): a substring of `value`, or `null` and
  produces a warning if the start or end byte is in the middle of a character's
  byte sequence

```aql
---
name: aqlSubstringBytes_1
description: |
  Get a substring starting at the 11th byte (index 10) and until the end of the
  string. Note that the heart emoji is comprised of two characters, the Black
  Heart Symbol and the Variation Selector-16, each encoded using 3 bytes in
  UTF-8:
---
RETURN SUBSTRING_BYTES("We ❤️ avocado!", 10)
```

```aql
---
name: aqlSubstringBytes_2
description: |
  Get a 3 bytes long substring starting at the 4th byte (index 3), extracting
  the Black Heart Symbol:
---
RETURN SUBSTRING_BYTES("We ❤️ avocado!", 3, 3)
```

```aql
---
name: aqlSubstringBytes_3
description: |
  Get a 6 bytes long substring starting at the 15th byte from last, extracting
  the heart emoji:
---
RETURN SUBSTRING_BYTES("We ❤️ avocado!", -15, 6)
```

```aql
---
name: aqlSubstringBytes_4
description: |
  Try to get a 4 bytes long substring starting at the 15th byte from last,
  resulting in a `null` value and a warning because the substring contains an
  incomplete UTF-8 byte sequence:
---
RETURN SUBSTRING_BYTES("We ❤️ avocado!", -15, 4) // expectedWarning(ERROR_BAD_PARAMETER)
```

```aql
---
name: aqlSubstringBytes_5
description: |
  Get a 3 bytes long substring starting at the 4th byte (index 3), where the
  Black Heart Symbol is, but expand the selection by 3 characters to the left
  and 5 characters to the right:
---
RETURN SUBSTRING_BYTES("We ❤️ avocado!", 3, 3, 3, 5)
```

## TOKENS()

`TOKENS(input, analyzer) → tokenArray`

Split the `input` string(s) with the help of the specified `analyzer` into an
array. The resulting array can be used in `FILTER` or `SEARCH` statements with
the `IN` operator, but also be assigned to variables and returned. This can be
used to better understand how a specific Analyzer processes an input value.

It has a regular return value unlike all other ArangoSearch AQL functions and
is thus not limited to `SEARCH` operations. It is independent of Views.
A wrapping `ANALYZER()` call in a search expression does not affect the
`analyzer` argument nor allow you to omit it.

- **input** (string\|array): text to tokenize. Accepts recursive arrays of
  strings.
- **analyzer** (string): name of an [Analyzer](../../indexes-and-search/analyzers.md).
- returns **tokenArray** (array): array of strings with zero or more elements,
  each element being a token.

```aql
---
name: aqlTokens_1
description: |
  Tokenize a German text with the `text_de` Analyzer, which includes stemming,
  case conversion, and accent removal:
---
RETURN TOKENS("Lörem ipsüm, DOLOR SIT Ämet.", "text_de")
```

To search a View for documents where the `text` attribute contains certain
words/tokens in any order, you can use the function like this:

```aql
FOR doc IN viewName
  SEARCH ANALYZER(doc.text IN TOKENS("dolor amet lorem", "text_en"), "text_en")
  RETURN doc
```

It will match `{ "text": "Lorem ipsum, dolor sit amet." }` for instance. If you
want to search for tokens in a particular order, use
[`PHRASE()`](arangosearch.md#phrase) instead.

```aql
---
name: aqlTokens_2
description: |
  Tokenize an English text with the `text_en` Analyzer:
---
RETURN TOKENS("quick brown fox", "text_en")
```

```aql
---
name: aqlTokens_3
description: |
  If you pass an array of strings, then each string is tokenized individually:
---
RETURN TOKENS(["quick brown", "fox"], "text_en")
```

```aql
---
name: aqlTokens_4
description: |
  The result has the same nesting as the input array:
---
RETURN TOKENS(["quick brown", ["fox"]], "text_en")
```

In most cases you will want to flatten the resulting array for further usage,
because nested arrays are not accepted in `SEARCH` statements such as
`<array> ALL IN doc.<attribute>`:

```aql
LET tokens = TOKENS(["quick brown", ["fox"]], "text_en") // [ ["quick", "brown"], [["fox"]] ]
LET tokens_flat = FLATTEN(tokens, 2)                     // [ "quick", "brown", "fox" ]
FOR doc IN myView SEARCH ANALYZER(tokens_flat ALL IN doc.title, "text_en") RETURN doc
```

## TO_BASE64()

`TO_BASE64(value) → encodedString`

Return the Base64 representation of `value`.

- **value** (string): a string
- returns **encodedString** (string): a Base64 representation of `value`

```aql
---
name: aqlToBase64
description: |
  Encode two strings as Base64:
---
RETURN [
  TO_BASE64("ABC."),
  TO_BASE64("123456")
]
```

## TO_CHAR()

`TO_CHAR(codepoint) → character`

Return the character with the specified codepoint.

- **codepoint** (number): a Unicode codepoint
- returns **character** (string): the character with the specified codepoint

```aql
---
name: aqlToChar
description: |
  Get characters by their Unicode codepoints, using the decimal and the
  hexadecimal notation for the numbers:
---
RETURN [
  TO_CHAR(216),
  TO_CHAR(0x1F951)
]
```

## TO_HEX()

`TO_HEX(value) → hexString`

Return the hexadecimal representation of `value`.

- **value** (string): a string
- returns **hexString** (string): a hexadecimal representation of `value`

```aql
---
name: aqlToHex
description: |
  Get the hexadecimal representation of two strings. The `ü` character is
  encoded using two bytes in UTF-8:
---
RETURN [
  TO_HEX("ABC."),
  TO_HEX("ü")
]
```

## TRIM()

`TRIM(value, type) → strippedString`

Return the string `value` with whitespace stripped from the start and/or end.

The optional `type` parameter specifies from which parts of the string the
whitespace is stripped. [`LTRIM()`](#ltrim) and [`RTRIM()`](#rtrim) are preferred
however.

- **value** (string): a string
- **type** (number, *optional*): strip whitespace from the
  - `0` – start and end of the string (default)
  - `1` – start of the string only
  - `2` – end of the string only

---

`TRIM(value, chars) → strippedString`

Return the string `value` with whitespace stripped from the start and end.

- **value** (string): a string
- **chars** (string, *optional*): override the characters that should
  be removed from the string. It defaults to `\r\n \t` (i.e. `0x0d`, `0x0a`,
  `0x20` and `0x09`).
- returns **strippedString** (string): `value` without `chars` on both sides

```aql
---
name: aqlTrim_1
description: |
  A string without leading and trailing whitespace is returned unchanged:
---
RETURN TRIM("foo bar")
```

```aql
---
name: aqlTrim_2
description: |
  Remove the whitespace on both sides:
---
RETURN TRIM("  foo bar  ")
```

```aql
---
name: aqlTrim_3
description: |
  Remove a custom set of characters from both sides:
---
RETURN TRIM("--==[foo-bar]==--", "-=[]")
```

```aql
---
name: aqlTrim_4
description: |
  Tabs and line breaks are removed as well:
---
RETURN TRIM("  foobar\t \r\n ")
```

```aql
---
name: aqlTrim_5
description: |
  The specified characters are only removed from the start and the end, not
  within the string:
---
RETURN TRIM(";foo;bar;baz, ", ",; ")
```

## UPPER()

`UPPER(value) → upperCaseString`

Convert lower-case letters in `value` to their upper-case counterparts.
All other characters are returned unchanged.

The case mapping follows the rules of the configured
[server language](../../components/arangodb-server/options.md#--icu-language),
which matters for Greek, Turkish, Azeri, and Lithuanian. For example,
`UPPER("i")` returns `"İ"` with a Turkish server language.

- **value** (string): a string
- returns **upperCaseString** (string): `value` with lower-case characters converted
  to upper-case characters

```aql
---
name: aqlUpper
description: |
  Convert a string to upper-case:
---
RETURN UPPER("AVOcado")
```

## UUID()

`UUID() → UUIDString`

Return a universally unique identifier value.

- returns **UUIDString** (string): a universally unique identifier

```aql
---
name: aqlUuid
description: |
  Generate three UUIDs:
---
FOR i IN 1..3
  RETURN UUID()
```

## Regular Expression Syntax

The AQL functions `REGEX_MATCHES()`, `REGEX_SPLIT()`, `REGEX_TEST()`, and
`REGEX_REPLACE()`, as well as the `=~` and `!~` operators, use the regular
expression engine of the [ICU library](https://unicode-org.github.io/icu/userguide/strings/regexp.html).
Its syntax largely follows Perl-compatible regular expressions (PCRE), but a
few PCRE features are unavailable. See [Limitations](#limitations) below.

Patterns and the strings they are matched against are treated as Unicode text,
and quantifiers, character classes, and anchors operate on characters rather
than on bytes.

### Characters and character classes

A regular expression may consist of literal characters and the following
characters and sequences:

- `.` – the dot matches any single character except line terminators.
  To include line terminators, use `[\s\S]` instead to simulate `.` with *DOTALL* flag.
- `\d` – matches a single decimal digit of any script (Unicode category `Nd`),
  such as `7` or `٧`. Use `[0-9]` to only match the ASCII digits
- `\D` – negation of `\d`
- `\s` – matches a single whitespace character
- `\S` – matches a single non-whitespace character
- `\w` – matches a single word character of any script, i.e. a letter, a
  decimal digit, a combining mark, or a connector punctuation character such as
  the underscore. Use `[a-zA-Z0-9_]` to only match the ASCII word characters
- `\W` – negation of `\w`
- `\h` – matches a single horizontal whitespace character, such as a space or
  a tabulation, but not a line feed
- `\H` – negation of `\h`
- `\v` – matches a single vertical whitespace character, such as a line feed
- `\V` – negation of `\v`
- `\R` – matches any line break sequence, treating a `\r\n` pair as a single unit
- `\X` – matches a single grapheme cluster, that is, a base character together
  with any combining marks that follow it
- `\p{...}` – matches a character with the given Unicode property, for example
  `\p{L}` for any letter, `\p{Lu}` for any uppercase letter, or `\p{Greek}`
  for any character of the Greek script
- `\P{...}` – negation of `\p{...}`
- `\uFFFF`, `\xFF`, `\x{10FFFF}` – matches the character with the given
  hexadecimal code point
- `\Q...\E` – matches the enclosed characters literally, ignoring any special
  meaning they would otherwise have
- `[xyz]` – set of characters. Matches any of the enclosed characters
  (here: *x*, *y*, or *z*)
- `[^xyz]` – negated set of characters. Matches any other character than the
  enclosed ones (i.e. anything but *x*, *y*, or *z* in this case)
- `[x-z]` – range of characters. Matches any of the characters in the
  specified range, e.g. `[0-9A-F]` to match any character in
  *0123456789ABCDEF*
- `[^x-z]` – negated range of characters. Matches any other character than the
  ones specified in the range
- `[:alpha:]` – a named character class, which you can use on its own or as part
  of a larger set, like `[[:alpha:][:digit:]]`. Negate it with a caret directly
  after the colon, like `[:^alpha:]`
- `[[x-z]&&[^y]]` – intersection of two sets. Matches only characters that are
  in both sets (here: *x* or *z*)
- `[[x-z]--[y]]` – difference of two sets. Matches the characters of the first
  set except those in the second set (here: *x* or *z*)

To literally match one of the characters that have a special meaning in regular
expressions (`.`, `*`, `?`, `[`, `]`, `(`, `)`, `{`, `}`, `^`, `$`, and `\`)
you may need to escape the character with a backslash, which typically requires
escaping itself. The backslash of shorthand character classes like `\d`, `\s`,
and `\b` counts as literal backslash. The backslash of JSON escape sequences
like `\t` (tabulation), `\r` (carriage return), and `\n` (line feed) does not,
however.

{{< info >}}
Literal backslashes require different amounts of escaping depending on the
context:
- `\` in bind variables (_Table_ view mode) in the web interface (automatically
  escaped to `\\` unless the value is wrapped in double quotes and already
  escaped properly)
- `\\` in bind variables (_JSON_ view mode) and queries in the web interface
- `\\` in bind variables in _arangosh_
- `\\\\` in queries in _arangosh_
- Double the amount compared to _arangosh_ in shells that use backslashes for
escaping (`\\\\` in bind variables and `\\\\\\\\` in queries)

The AQL examples in this documentation use the escaping of the web interface,
so you can paste them into its query editor and run them unchanged.
{{< /info >}}

### Groups and back references

- `(xyz)` – defines and matches a pattern group. Also defines a capturing group.
- `(?:xyz)` – defines and matches a pattern group without capturing the match
- `(?<name>xyz)` – defines and matches a named capturing group. It is numbered
  like an unnamed capturing group in addition to being addressable by name
- `(?>xyz)` – defines and matches an atomic group. Once the group has matched,
  the engine does not backtrack into it to try alternative ways of matching it
- `(xy|z)` – matches either *xy* or *z*
- `\1` to `\9` – back reference. Matches the same text that the capturing group
  with the respective number matched earlier, for example `(ab)\1` to match *abab*
- `\k<name>` – back reference to a named capturing group

Capturing groups are numbered by the position of their opening parenthesis,
starting at `1`, and nested groups are numbered from the outside in. The number
`0` refers to the entire match. Non-capturing groups are not numbered.

The [`REGEX_MATCHES()`](#regex_matches) function returns the entire match
followed by the text each capturing group matched. In
[`REGEX_REPLACE()`](#regex_replace), you can insert the captured text into the
replacement string, but note that the replacement uses a different syntax than
the pattern does: `$1` to `$9` and `${name}` in the replacement, versus the back
references `\1` to `\9` and `\k<name>` within the pattern itself.

### Assertions

Assertions match a position rather than characters, and thus have a length
of zero:

- `^` – matches the beginning of the string (e.g. `^xyz`)
- `$` – matches the end of the string (e.g. `xyz$`), as well as the position
  directly before a line terminator at the very end of the string
- `\A` – matches the beginning of the string, unaffected by the *MULTILINE* flag
- `\z` – matches the end of the string, and unlike `$` never the position
  before a trailing line terminator
- `\Z` – matches the end of the string or the position before a trailing line
  terminator, unaffected by the *MULTILINE* flag
- `\b` – matches a word boundary
- `\B` – negation of `\b`
- `(?=xyz)` – positive lookahead. Succeeds if *xyz* matches at the current
  position, without consuming it
- `(?!xyz)` – negative lookahead. Succeeds if *xyz* does not match at the
  current position
- `(?<=xyz)` – positive lookbehind. Succeeds if *xyz* matches directly before
  the current position
- `(?<!xyz)` – negative lookbehind. Succeeds if *xyz* does not match directly
  before the current position

### Quantifiers

Characters and sequences may optionally be repeated using the following
quantifiers:

- `x?` – matches one or zero occurrences of *x*
- `x*` – matches zero or more occurrences of *x* (greedy)
- `x+` – matches one or more occurrences of *x* (greedy)
- `x*?` – matches zero or more occurrences of *x* (non-greedy)
- `x+?` – matches one or more occurrences of *x* (non-greedy)
- `x{y}` – matches exactly *y* occurrences of *x*
- `x{y,z}` – matches between *y* and *z* occurrences of *x*
- `x{y,}` – matches at least *y* occurrences of *x*

Appending a question mark to a quantifier makes it non-greedy, so that it
matches as few occurrences as possible, like `x??`, `x{y,z}?`, and `x{y,}?`.

Appending a plus sign makes a quantifier possessive, like `x?+`, `x*+`, `x++`,
and `x{y,z}+`. A possessive quantifier matches greedily and never gives back
any of the occurrences it matched, which can avoid expensive backtracking but
can also make an otherwise matching expression fail.

Note that `xyz+` matches *xyzzz*, but if you want to match *xyzxyz* instead,
you need to define a pattern group by wrapping the sub-expression in parentheses
and place the quantifier right behind it, like `(xyz)+`. This also creates a
capturing group, which adds an element to the result of
[`REGEX_MATCHES()`](#regex_matches) and shifts the numbering of the groups that
follow. Use a non-capturing group like `(?:xyz)+` if you only need the grouping.

### Flags

You can enable the following flags for the remainder of the enclosing group by
placing them in the pattern:

- `(?i)` – *CASE_INSENSITIVE*. Match letters regardless of their case
- `(?s)` – *DOTALL*. Let `.` match line terminators as well
- `(?m)` – *MULTILINE*. Let `^` and `$` match at the beginning and end of every
  line instead of only at the beginning and end of the entire string
- `(?x)` – *COMMENTS*. Ignore whitespace in the pattern and treat the rest of
  the line after an unescaped `#` as a comment

All flags are off by default. Combine multiple flags like `(?is)`, turn a flag
off again with a minus sign like `(?-i)`, and limit a flag to a group by writing
it like `(?i:xyz)`.

You can also add a comment anywhere in a pattern with `(?#...)`, independent of
the *COMMENTS* flag.

The `caseInsensitive` parameter of the regular expression functions is
equivalent to prefixing the pattern with `(?i)`, and therefore applies to the
entire pattern.

### Limitations

The following PCRE features are unavailable:

- Conditional patterns like `(?(1)yes|no)`
- Recursion and subroutine calls like `(?R)` and `(?1)`
- The `\K` escape sequence for resetting the reported match start. It does not
  raise an error but matches a literal `K` instead
- The `\N{UNICODE CHARACTER NAME}` escape sequence
- The `\g{...}` back reference syntax. Use `\1` to `\9` and `\k<name>` instead

The engine matches using backtracking. Patterns that combine nested quantifiers
with a subject that cannot match, such as `(a+)+$`, can take exponentially long
to evaluate. There is no upper bound on how long a single match may take, and a
query that is stuck in such a match cannot be interrupted until the match
completes, not even by the `maxRuntime` query option or by killing the query.
Avoid nested quantifiers over overlapping character sets, and consider using
atomic groups or possessive quantifiers to limit backtracking.
