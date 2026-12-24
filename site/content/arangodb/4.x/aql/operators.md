---
title: Operators
menuTitle: Operators
weight: 15
description: >-
  AQL supports a number of operators that can be used in expressions,
  such as for arithmetic, comparing values, and logically combining conditions
---
## Comparison operators

Comparison (or relational) operators compare two operands. They can be used with
any input data types, and return a boolean result value.

The following comparison operators are supported:

| Operator   | Description
|:-----------|:-----------
| `==`       | equality
| `!=`       | inequality
| `<`        | less than 
| `<=`       | less or equal
| `>`        | greater than
| `>=`       | greater or equal
| `IN`       | test if a value is contained in an array
| `NOT IN`   | test if a value is not contained in an array
| `LIKE`     | tests if a string value matches a pattern
| `NOT LIKE` | tests if a string value does not match a pattern
| `=~`       | tests if a string value matches a regular expression
| `!~`       | tests if a string value does not match a regular expression

Each of the comparison operators returns a boolean value if the comparison can
be evaluated and returns *true* if the comparison evaluates to true, and *false*
otherwise.

The comparison operators accept any data types for the first and second
operands. However, `IN` and `NOT IN` only return a meaningful result if
their right-hand operand is an array. `LIKE` and `NOT LIKE` only execute
if both operands are string values. All four operators do not perform
implicit type casts if the compared operands have different types, i.e.
they test for strict equality or inequality (`0` is different to `"0"`,
`[0]`, `false` and `null` for example).

```aql
     0  ==  null            // false
     1  >   0               // true
  true  !=  null            // true
    45  <=  "yikes!"        // true
    65  !=  "65"            // true
    65  ==  65              // true
  1.23  >   1.32            // false
   1.5  IN  [ 2, 3, 1.5 ]   // true
 "foo"  IN  null            // false
42  NOT IN  [ 17, 40, 50 ]  // true
 "abc"  ==  "abc"           // true
 "abc"  ==  "ABC"           // false
 "foo"  LIKE  "f%"          // true
 "foo"  NOT LIKE  "f%"      // false
 "foo"  =~  "^f[o].$"       // true
 "foo"  !~  "[a-z]+bar$"    // true
```

The `LIKE` operator checks whether its left operand matches the pattern specified
in its right operand. The pattern can consist of regular characters and wildcards.
The supported wildcards are `_` to match a single arbitrary character, and `%` to
match any number of arbitrary characters. Literal `%` and `_` need to be escaped
with a backslash. Backslashes need to be escaped themselves, which effectively
means that two reverse solidus characters need to precede a literal percent sign
or underscore. In _arangosh_, additional escaping is required, making it four
backslashes in total preceding the to-be-escaped character.

```aql
    "abc" LIKE "a%"          // true
    "abc" LIKE "_bc"         // true
"a_b_foo" LIKE "a\\_b\\_foo" // true
```

The pattern matching performed by the `LIKE` operator is case-sensitive.

The `NOT LIKE` operator has the same characteristics as the `LIKE` operator
but with the result negated. It is thus identical to `NOT (… LIKE …)`. Note
the parentheses, which are necessary for certain expressions:

```aql
FOR doc IN coll
  RETURN NOT doc.attr LIKE "…"
```

The return expression gets transformed into `LIKE(!doc.attr, "…")`, leading
to unexpected results. `NOT(doc.attr LIKE "…")` gets transformed into the
more reasonable `! LIKE(doc.attr, "…")`.

The regular expression operators `=~` and `!~` expect their left-hand operands to
be strings, and their right-hand operands to be strings containing valid regular
expressions as specified in the documentation for the AQL function
[`REGEX_TEST()`](functions/string.md#regex_test).

## Array comparison operators

All comparison operators also exist as an *array variant*. In the array variant,
a `==`, `!=`, `>`, `>=`, `<`, `<=`, `IN`, `NOT IN`, `LIKE`, `NOT LIKE`, `=~`, or `!~` operator
is prefixed with an `ALL`, `ANY`, `NONE`, or `AT LEAST (<expression>)` keyword.
This changes the operator's behavior to compare the individual array elements of
the left-hand argument to the right-hand argument. Depending on the quantifying
keyword, all, any, none, or at least the specified number of these comparisons
need to be satisfied to evaluate to `true` overall.

You can also combine one of the supported comparison operators with the special
`AT LEAST (<expression>)` operator to require an arbitrary number of elements
to satisfy the condition to evaluate to `true`. You can use a static number or
calculate it dynamically using an expression.

The number needs to be a non-negative integer. Negative and non-numeric values
are treated as `0` and fractional numbers are truncated, and the query raises a
warning in these cases. If the number is greater than the length of the array,
the condition evaluates to `false`.

```aql
[ 1, 2, 3 ]  ALL IN  [ 2, 3, 4 ]  // false
[ 1, 2, 3 ]  ALL IN  [ 1, 2, 3 ]  // true
[ 1, 2, 3 ]  NONE IN  [ 3 ]       // false
[ 1, 2, 3 ]  NONE IN  [ 23, 42 ]  // true
[ 1, 2, 3 ]  ANY IN  [ 4, 5, 6 ]  // false
[ 1, 2, 3 ]  ANY IN  [ 1, 42 ]    // true
[ 1, 2, 3 ]  ANY ==  2            // true
[ 1, 2, 3 ]  ANY ==  4            // false
[ 1, 2, 3 ]  ANY >  0             // true
[ 1, 2, 3 ]  ANY <=  1            // true
[ 1, 2, 3 ]  NONE <  99           // false
[ 1, 2, 3 ]  NONE >  10           // true
[ 1, 2, 3 ]  ALL >  2             // false
[ 1, 2, 3 ]  ALL >  0             // true
[ 1, 2, 3 ]  ALL >=  3            // false

["foo", "bar"]  ALL !=  "moo"        // true
["foo", "bar"]  NONE ==  "bar"       // false
["foo", "bar"]  ANY ==  "foo"        // true
["foo", "bar"]  ALL LIKE  "%o%"      // false
["foo", "bar"]  ANY LIKE  "b%"       // true
["foo", "bar"]  NONE LIKE  "_a_"     // false
["foo", "bar"]  ANY NOT LIKE  "f__"  // true

[ 1, 2, 3 ]  AT LEAST (2) IN  [ 2, 3, 4 ]  // true
["foo", "bar"]  AT LEAST (1+1) ==  "foo"   // false
["foo", "bar"]  AT LEAST (3) LIKE  "_oo"   // false

["foo", "bar"]  ALL =~  "[a-fro]{3}"  // true
["foo", "bar"]  ANY !~  "^mo+$"       // true
```

The `LIKE`, `NOT LIKE`, `=~`, and `!~` operators work on strings including in
the array variants. Non-string elements in the left-hand array operand as well
as non-string values as the right-hand operand are implicitly cast to their
string representation before matching, so an element like the object `{ "a": 1 }`
is matched as the string `{"a":1}` and the number `34` as `"34"`.

The pattern matching follows the same rules as the scalar
[`LIKE` operator](#comparison-operators), using the same wildcards. As with the
scalar operator, the matching is always case-sensitive; the case-insensitivity
option of the [`LIKE()` function](functions/string.md#like) is not available here.

The regular expression matching follows the same rules as the scalar
[`REGEX_TEST()`](functions/string.md#regex_test) AQL function, using the same
regular expression syntax.

Array comparison operators do not utilize indexes in regular queries, except `ANY ==`
from v3.12.10 onward because it gets transformed into an equivalent `IN` operator.
The operators are also supported in [`SEARCH` expressions](high-level-operations/search.md),
where ArangoSearch's indexes can be utilized. The semantics differ however, see
[AQL `SEARCH` operation](high-level-operations/search.md#array-comparison-operators).

## Logical operators

The following logical operators are supported in AQL:

- `&&` logical and operator
- `||` logical or operator
- `!` logical not/negation operator

AQL also supports the following alternative forms for the logical operators:

- `AND` logical and operator
- `OR` logical or operator
- `NOT` logical not/negation operator

The alternative forms are aliases and functionally equivalent to the regular 
operators.

The two-operand logical operators in AQL are executed with short-circuit 
evaluation (except if one of the operands is or includes a subquery. In this
case the subquery is pulled out an evaluated before the logical operator).

The result of the logical operators in AQL is defined as follows:

- `lhs && rhs` returns `lhs` if it is `false` or would be `false` when converted
  to a boolean. If `lhs` is `true` or would be `true` when converted to a boolean,
  `rhs` is returned.
- `lhs || rhs` returns `lhs` if it is `true` or would be `true` when converted
  to a boolean. If `lhs` is `false` or would be `false` when converted to a boolean,
  `rhs` is returned.
- `! value` returns the negated value of `value` converted to a boolean

```aql
u.age > 15 && u.address.city != ""
true || false
NOT u.isInvalid
1 || ! 0
```

Passing non-boolean values to a logical operator is allowed. Any non-boolean operands 
are casted to boolean implicitly by the operator, without making the query abort.

The *conversion to a boolean value* works as follows:
- `null` is converted to `false`
- boolean values remain unchanged
- all numbers unequal to zero are `true`, zero is `false`
- an empty string is `false`, all other strings are `true`
- arrays (`[ ]`) and objects / documents (`{ }`) are `true`, regardless of their contents

The result of *logical and* and *logical or* operations can now have any data 
type and is not necessarily a boolean value.

For example, the following logical operations return boolean values:

```aql
25 > 1  &&  42 != 7                        // true
22 IN [ 23, 42 ]  ||  23 NOT IN [ 22, 7 ]  // true
25 != 25                                   // false
```

… whereas the following logical operations do not return boolean values:

```aql
   1 || 7                                  // 1
null || "foo"                              // "foo"
null && true                               // null
true && 23                                 // 23
```
   
## Arithmetic operators

Arithmetic operators perform an arithmetic operation on two numeric
operands. The result of an arithmetic operation is again a numeric value.

AQL supports the following arithmetic operators:

- `+` addition
- `-` subtraction
- `*` multiplication
- `/` division
- `%` modulus

Unary plus and unary minus are supported as well:

```aql
LET x = -5
LET y = 1
RETURN [-x, +y]
// [5, 1]
```

For exponentiation, there is a [numeric function](functions/numeric.md#pow) `POW()`.
The syntax `base ** exp` is not supported.

The `+` operator is overloaded. It only performs arithmetic addition if both of
its operands are non-string values. If at least one of the operands is a string,
it concatenates the operands as strings instead, see
[String operators](#string-operators). You can also use the
[`CONCAT()` string function](functions/string.md#concat) to concatenate values.
Also see [Common Errors](common-errors.md).

```aql
1 + 1
33 - 99
12.4 * 4.5
13.0 / 0.1
23 % 7
-15
+9.99
```

The arithmetic operators accept operands of any type. Passing non-numeric values to an 
arithmetic operator casts the operands to numbers using the type casting rules 
applied by the [`TO_NUMBER()`](functions/type-check-and-cast.md#to_number) function.
These casting rules apply to the `-`, `*`, `/`, and `%` operators in all cases, but
to the `+` operator only if **neither** operand is a string. If an operand of `+`
is a string, the operation concatenates strings instead, see
[String operators](#string-operators).

- `null` is converted to `0`
- `false` is converted to `0`, `true` is converted to `1`
- a valid numeric value remains unchanged, but NaN and Infinity are converted to `0`
- string values are converted to a number if they contain a valid string representation
  of a number. Any whitespace at the start or the end of the string is ignored. Strings
  with any other contents are converted to the number `0`
- an empty array is converted to `0`, an array with one member is converted to the numeric
  representation of its sole member. Arrays with more members are converted to the number 
  `0`.
- objects / documents are converted to the number `0`.

An arithmetic operation that produces an invalid value, such as `1 / 0`
(division by zero), produces a result value of `null`. The query is not
aborted, but you may see a warning.

```aql
   1 + null      // 1
null + 1         // 1
   3 + [ ]       // 3
  24 + [ 2 ]     // 26
  24 + [ 2, 4 ]  // 24
  25 - null      // 25
  17 - true      // 16
  23 * { }       // 0
   5 * [ 7 ]     // 35
  24 / "12"      // 2
   1 / 0         // null (with a 'division by zero' warning)
```

Note that none of the operands in the `+` examples above is a string. If an
operand of `+` is a string, the operands are concatenated instead of being added
up, for example, `1 + "99"` returns `"199"` and not `100`, see
[String operators](#string-operators).

## String operators

The `+` operator is overloaded. In addition to performing
[arithmetic addition](#arithmetic-operators), it concatenates values as strings
if at least one of its two operands is a string. The other operand is implicitly
cast to a string using the type casting rules applied by the
[`TO_STRING()`](functions/type-check-and-cast.md#to_string) function before the
two strings are joined together.

This is similar to how the `+` operator behaves in JavaScript. Whether `+` adds
numbers or concatenates strings is decided for each operation individually. The
operator is left-associative, so a chain of `+` operations is evaluated from left
to right, and as soon as one side of a `+` is a string, the result is a string.

The following examples show the different cases where `+` concatenates strings:

```aql
"foo" + "bar"      // "foobar"  (both operands are string literals)

LET name = "Luna"
"Hello, " + name   // "Hello, Luna"  (one string literal, one string variable)

42 + " apples"     // "42 apples"  (the left-hand operand is cast to a string)
"answer: " + 42    // "answer: 42"  (the right-hand operand is cast to a string)

"value: " + true   // "value: true"  (true is cast to the string "true")
"empty: " + null   // "empty: "  (null is cast to an empty string)
"obj: " + { a: 1 } // "obj: {\"a\":1}"  (the object is cast to its JSON representation)
```

If **both** operands are non-string values, the `+` operator performs
[arithmetic addition](#arithmetic-operators) instead:

```aql
6 + 7              // 13  (numeric addition)
```

Because the operator is evaluated from left to right, you can force string
concatenation of non-string values by prepending an empty string. The first `+`
then has a string operand and produces a string, which makes every subsequent
`+` concatenate as well:

```aql
"" + 6 + 7         // "67"  ("" + 6 yields "6", then "6" + 7 yields "67")
6 + 7 + ""         // "13"  (6 + 7 is added up first, then "13" + "" yields "13")
```

To concatenate values as strings regardless of their types, you can also use the
[`CONCAT()` string function](functions/string.md#concat).

## Ternary operator

AQL also supports a ternary operator that can be used for conditional
evaluation. The ternary operator expects a boolean condition as its first
operand, and it returns the result of the second operand if the condition
evaluates to true, and the third operand otherwise.
You may use [subqueries](fundamentals/subqueries.md) as operands.

In the following example, the expression returns `u.userId` if `u.age` is
greater than 15 or if `u.active` is `true`. Otherwise it returns `null`:

```aql
u.age > 15 || u.active == true ? u.userId : null
```

There is also a shortcut variant of the ternary operator with just two
operands. This variant can be used if the expression for the boolean
condition and the return value should be the same.

In the following example, the expression evaluates to `u.value` if `u.value` is
truthy. Otherwise, a fixed string is given back:

```aql
u.value ? : 'value is null, 0 or not present'
```

The condition (here just `u.value`) is only evaluated once if the second
operand between `?` and `:` is omitted, whereas it would be evaluated twice
in case of `u.value ? u.value : 'value is null'`.

{{< info >}}
Up to v3.12.0, subqueries used inside expressions are pulled out of these
expressions and executed beforehand. That means that subqueries do not
participate in lazy evaluation of operands.

From v3.12.1 onward, short-circuiting is applied.

Also see [evaluation of subqueries](fundamentals/subqueries.md#evaluation-of-subqueries).
{{< /info >}}

## Range operator

AQL supports expressing simple numeric ranges with the `..` operator.
This operator can be used to easily iterate over a sequence of numeric
values.

The `..` operator produces an array of the integer values in the 
defined range, with both bounding values included.

```aql
2010..2013
```

The above example produces the following result:

```json
[ 2010, 2011, 2012, 2013 ]
```

Using the range operator is equivalent to writing an array with the integer
values in the range specified by the bounds of the range. If the bounds of
the range operator are non-integers, they are converted to integer values first.

There is also a [`RANGE()` function](functions/numeric.md#range).

## Array operators

AQL provides different array operators:

- `[n]` to [access the array element](#indexed-value-access) at index `n`
- `[*]` for [expanding array variables](#array-expansion)
- `[**]`, `[***]` etc. for [flattening arrays](#array-contraction)
- `[* ...]`, `[** ...]` etc. for filtering, limiting, and projecting arrays using
  [inline expressions](#inline-expressions)
- `[? ...]` for nested search, known as the [question mark operator](#question-mark-operator)
- `...` for [spreading arrays](#array-spread-syntax) into array literals
- `LET [ ] = [ ]` and `FOR [ ] IN [[ ], [ ]]` for [array destructuring](#array-destructuring)

### Indexed value access

You can access individual array elements by their position using the `[]` accessor.
The position is called the *index* and starts at `0`.

When specifying an index, use a numeric integer value. You can use negative
index values to access array elements starting from the end of the array.
This is convenient if the length of the array is unknown and you want to access
elements at the end of the array.

You can also use an expression and calculate the index of an element.

{{< info >}}
If you try to access an array element with an out-of-bounds index (after the last
element or before the first element), the result is a `null` value without
raising an error or warning.
{{< /info >}}

```aql
LET friends = [ "tina", "helga", "alfred" ]

friends[0] // access 1st array element (elements start at index 0)
friends[2] // access 3rd array element

friends[-1] // access last array element
friends[-2] // access second to last array element

friends[LENGTH(friends) / 2] // access array element in the middle (floored)
```

### Array expansion

In order to access a named attribute from all elements in an array easily, AQL
offers the shortcut operator `[*]` for array variable expansion.

Using the `[*]` operator with an array variable will iterate over all elements 
in the array, thus allowing to access a particular attribute of each element.  It is
required that the expanded variable is an array.  The result of the `[*]`
operator is again an array.

To demonstrate the array expansion operator, let's go on with the following three 
example *users* documents:

```json
[
  {
    "name": "john",
    "age": 35,
    "friends": [
      { "name": "tina", "age": 43 },
      { "name": "helga", "age": 52 },
      { "name": "alfred", "age": 34 }
    ]
  },
  {
    "name": "yves",
    "age": 24,
    "friends": [
      { "name": "sergei", "age": 27 },
      { "name": "tiffany", "age": 25 }
    ]
  },
  {
    "name": "sandra",
    "age": 40,
    "friends": [
      { "name": "bob", "age": 32 },
      { "name": "elena", "age": 48 }
    ]
  }
]
```

With the `[*]` operator it becomes easy to query just the names of the
friends for each user:

```aql
FOR u IN users
  RETURN { name: u.name, friends: u.friends[*].name }
```

This will produce:

```json
[
  { "name" : "john", "friends" : [ "tina", "helga", "alfred" ] },
  { "name" : "yves", "friends" : [ "sergei", "tiffany" ] },
  { "name" : "sandra", "friends" : [ "bob", "elena" ] }
]
```

This is a shortcut for the longer, semantically equivalent query:

```aql
FOR u IN users
  RETURN { name: u.name, friends: (FOR f IN u.friends RETURN f.name) }
```

### Array contraction

In order to collapse (or flatten) results in nested arrays, AQL provides the `[**]` 
operator. It works similar to the `[*]` operator, but additionally collapses nested
arrays.

How many levels are collapsed is determined by the amount of asterisk characters used.
`[**]` collapses one level of nesting - just like `FLATTEN(array)` or `FLATTEN(array, 1)`
would do -, `[***]` collapses two levels - the equivalent to `FLATTEN(array, 2)` - and
so on.

Let's compare the array expansion operator with an array contraction operator.
For example, the following query produces an array of friend names per user:

```aql
FOR u IN users
  RETURN u.friends[*].name
```

As we have multiple users, the overall result is a nested array:

```json
[
  [
    "tina",
    "helga",
    "alfred"
  ],
  [
    "sergei",
    "tiffany"
  ],
  [
    "bob",
    "elena"
  ]
]
```

If the goal is to get rid of the nested array, we can apply the `[**]` operator on the 
result. But simply appending `[**]` to the query won't help, because *u.friends*
is not a nested (multi-dimensional) array, but a simple (one-dimensional) array. Still, 
the `[**]` can be used if it has access to a multi-dimensional nested result.

We can extend above query as follows and still create the same nested result:

```aql
RETURN (
  FOR u IN users RETURN u.friends[*].name
)
```

By now appending the `[**]` operator at the end of the query...

```aql
RETURN (
  FOR u IN users RETURN u.friends[*].name
)[**]
```

... the query result becomes:

```json
[
  [
    "tina",
    "helga",
    "alfred",
    "sergei",
    "tiffany",
    "bob",
    "elena"
  ]
]
```

Note that the elements are not de-duplicated. For a flat array with only unique
elements, a combination of [`UNIQUE()`](functions/array.md#unique) and
[`FLATTEN()`](functions/array.md#flatten) is advisable.

### Inline expressions

It is possible to filter elements while iterating over an array, to limit the amount
of returned elements and to create a projection using the current array element.
Sorting is not supported by this shorthand form.

These inline expressions can follow array expansion and contraction operators
`[* ...]`, `[** ...]` etc. The keywords `FILTER`, `LIMIT` and `RETURN`
must occur in this order if they are used in combination, and can only occur once:

<code><em>anyArray</em>[* FILTER <em>conditions</em> LIMIT <em>skip</em>,<em>limit</em> RETURN <em>projection</em>]</code>

Example with nested numbers and array contraction:

```aql
LET arr = [ [ 1, 2 ], 3, [ 4, 5 ], 6 ]
RETURN arr[** FILTER CURRENT % 2 == 0]
```

All even numbers are returned in a flat array:

```json
[
  [ 2, 4, 6 ]
]
```

Complex example with multiple conditions, limit and projection:

```aql
FOR u IN users
    RETURN {
        name: u.name,
        friends: u.friends[* FILTER CONTAINS(CURRENT.name, "a") AND CURRENT.age > 40
            LIMIT 2
            RETURN CONCAT(CURRENT.name, " is ", CURRENT.age)
        ]
    }
```

No more than two computed strings based on *friends* with an `a` in their name and
older than 40 years are returned per user:

```json
[
  {
    "name": "john",
    "friends": [
      "tina is 43",
      "helga is 52"
    ]
  },
  {
    "name": "sandra",
    "friends": [
      "elena is 48"
    ]
  },
  {
    "name": "yves",
    "friends": []
  }
]
```

#### Inline filter

To return only the names of friends that have an *age* value
higher than the user herself, an inline `FILTER` can be used:

```aql
FOR u IN users
  RETURN { name: u.name, friends: u.friends[* FILTER CURRENT.age > u.age].name }
```

The pseudo-variable *CURRENT* can be used to access the current array element.
The `FILTER` condition can refer to *CURRENT* or any variables valid in the
outer scope.

#### Inline limit

The number of elements returned can be restricted with `LIMIT`. It works the same
as the [limit operation](high-level-operations/limit.md). `LIMIT` must come after `FILTER`
and before `RETURN`, if they are present.

```aql
FOR u IN users
  RETURN { name: u.name, friends: u.friends[* LIMIT 1].name }
```

Above example returns one friend each:

```json
[
  { "name": "john", "friends": [ "tina" ] },
  { "name": "sandra", "friends": [ "bob" ] },
  { "name": "yves", "friends": [ "sergei" ] }
]
```

A number of elements can also be skipped and up to *n* returned:

```aql
FOR u IN users
  RETURN { name: u.name, friends: u.friends[* LIMIT 1,2].name }
```

The example query skips the first friend and returns two friends at most
per user:

```json
[
  { "name": "john", "friends": [ "helga", "alfred" ] },
  { "name": "sandra", "friends": [ "elena" ] },
  { "name": "yves", "friends": [ "tiffany" ] }
]
```

#### Inline projection

To return a projection of the current element, use `RETURN`. If a `FILTER` is
also present, `RETURN` must come later.

```aql
FOR u IN users
  RETURN u.friends[* RETURN CONCAT(CURRENT.name, " is a friend of ", u.name)]
```

The above will return:

```json
[
  [
    "tina is a friend of john",
    "helga is a friend of john",
    "alfred is a friend of john"
  ],
  [
    "sergei is a friend of yves",
    "tiffany is a friend of yves"
  ],
  [
    "bob is a friend of sandra",
    "elena is a friend of sandra"
  ]
]
```

### Question mark operator

You can use the `[? ... ]` operator on arrays to check whether the elements
fulfill certain criteria, and you can specify how often they should be satisfied.
The operator is similar to an inline filter but with an additional length check
and it evaluates to `true` or `false`.

The following example shows how to check whether two of numbers in the array
are even:

```aql
LET arr = [ 1, 2, 3, 4 ]
RETURN arr[? 2 FILTER CURRENT % 2 == 0] // true
```

The number `2` after the `?` is the quantifier. It is optional and defaults to
`ANY`. The following quantifiers are supported:

- Integer numbers for exact quantities (e.g. `2`)
- Number ranges for a quantity between the two values (e.g. `2..3`)
- `NONE` (equivalent to `0`)
- `ANY`
- `ALL`
- `AT LEAST`

The quantifier needs to be followed by a `FILTER` operation if you want to specify
conditions. You can refer to the current array element via the `CURRENT`
pseudo-variable in the filter expression. If you leave out the quantifier and
`FILTER` operation (only `arr[?]`), then `arr` is checked whether it is an array
and if it has at least one element.

The question mark operator is a shorthand for an inline filter with a
surrounding length check. The following table compares both variants:

| Question mark operator | Inline filter with length check |
|:-----------------------|:--------------------------------|
| `arr[? <number> FILTER <conditions>]` | `LENGTH(arr[* FILTER <conditions>]) == <number>`
| `arr[? <min>..<max> FILTER <conditions>]` | `IN_RANGE(LENGTH(arr[* FILTER <conditions>]), <min>, <max>, true, true)`
| `arr[? NONE FILTER <conditions>]` | `LENGTH(arr[* FILTER <conditions>]) == 0`
| `arr[? ANY FILTER <conditions>]`  | `LENGTH(arr[* FILTER <conditions>]) > 0`
| `arr[? ALL FILTER <conditions>]`  | `LENGTH(arr[* FILTER <conditions>]) == LENGTH(arr)`
| `arr[? AT LEAST (<number>) FILTER <conditions>]` | `LENGTH(arr[* FILTER <conditions>]) >= <number>`
| `arr[?]` | `LENGTH(arr[*]) > 0`

The question mark operator can be used for nested search:
- [Nested search with ArangoSearch](../indexes-and-search/arangosearch/nested-search.md) using Views
- Nested search using [Inverted indexes](../indexes-and-search/indexing/working-with-indexes/inverted-indexes.md#nested-search)

### Array spread syntax

The spread syntax `...` lets you insert the elements of an array into an
array literal you are constructing. Prefix an expression that evaluates to an
array with three dots (`...`), and each of its elements is added individually to
the surrounding array, preserving their order. You can use it multiple times and
freely mix it with regular elements.

```aql
---
name: aqlArraySpread_2
description: |
  Spread two arrays and mix their elements with regular elements:
---
LET arr1 = [2, 3]
LET arr2 = [5, 6]
RETURN [1, ...arr1, 4, ...arr2, 7]
```

The array spread offers a concise alternative to combining arrays with the
[`PUSH()`](functions/array.md#push) and [`APPEND()`](functions/array.md#append)
functions. The following query is equivalent to the previous one but harder to
read and to extend:

```aql
LET arr1 = [2, 3]
LET arr2 = [5, 6]
RETURN PUSH(APPEND(PUSH(APPEND([1], arr1), 4), arr2), 7) // hard to get right
```

```aql
---
name: aqlArraySpreadRange_1
description: |
  Spread the result of the [range operator](#range-operator):
---
RETURN [0, ...(1..3), 4]
```

If the operand of an array spread is something other than an array, such as a
boolean, number, string, or object, then it is skipped and the query raises a
warning:

```aql
RETURN [1, ...null, ...42, 2]  // [1, 2] (with 'array expected' warnings)
```

### Array destructuring

<small>Introduced in: v3.12.2</small>

Array destructuring lets you assign array values to one or multiple variables
with a single `LET` operation. You can also destructure nested arrays you loop
over with a `FOR` operation.

Wrap the target assignment variables on the left-hand side of a `LET` operation
in square brackets and separate them with commas, like an array. This assigns
the first array element to the first variable, the second element to the second
variable, and so on:

```aql
LET [x, y] = [1, 2, 3]
```

The above example assigns the value `1` to variable `x` and the value `2` to
variable `y`. The value `3` is not assigned to a variable and thus ignored.

You can skip the assignment of unneeded array values by leaving out variable
names but keeping the commas:

```aql
LET [, y, z] = [1, 2, 3]
```

The above example assigns the value `2` to variable `y` and the value `3` to
variable `z`. The first array element with value `1` is not assigned to any
variable and thus ignored.

If there are more variables assigned than there are array elements, the target
variables that are mapped to non-existing array elements are populated with a
value of `null`. The assigned target variables also receive a value of `null`
if the array destructuring is used on anything other than an array:

```aql
LET [x, y] = ["one"]
LET [z] = { obj: true }
```

The above example assigns the value `"one"` to variable `x` and the value `null`
to both variables `y` and `z`.

You can also destructure nested arrays as follows:

```aql
LET [[first1], [second1, second2]] = [["foo", "bar"], [1, 2, 3]]
```

The above example assigns the value `"foo"` to variable `first1`, the value
`"bar"` is ignored, the value `1` is assigned to variable `second1`, the value
`2` to variable `second2`, and the value `3` is ignored.

You can mix array and [object destructuring](#object-destructuring):

```aql
LET [ { obj: [x, y] } ] = [ { obj: [1, 2] } ]
```

The above example assigns the value `1` to variable `x` and the value `2` to
variable `y`. It does not create a variable `obj`, however.

To use array destructing in a `FOR` operation, the value you iterate over must
be a nested array to assign values other than `null`. This is because the `FOR`
loop iterates over an outer array and the destructuring is carried out on the
elements.

```aql
FOR [x, y] IN [["foo", 1], ["bar", 2]]
   RETURN {x, y}
```

The above example assigns the value `"foo"` to variable `key` and the value `1`
to variable `val` in the first iteration of the loop. In the second iteration,
it assigns `"bar"` to `key` and `2` to `val`. The `RETURN` operation constructs
the objects `{"x": "foo", "y": 1}` and `{"x": "bar", "y": 2}`.

## Object operators

- `.` and `[expr]` for [accessing an object attribute](#attribute-access)
- `...` for [spreading objects](#object-spread-syntax) into object literals
- `LET { } = { }` and `FOR { } IN [{ }, { }]` for [object destructuring](#object-destructuring)

### Attribute access

You can access individual object attributes by their names using the
dot accessor `.` and the square bracket accessor `[]`.

The dot accessor lets you specify the attribute name as an unquoted string.
This is only possible if the attribute name would be valid as a
[variable name](fundamentals/syntax.md#variable-names). Otherwise, you need to
quote the name with backticks or forward ticks, or use the square bracket accessor.

You can also use the dot accessor together with a [bind parameter](fundamentals/bind-parameters.md)
to select an attribute or sub-attribute.

```aql
LET ob = { name: "sandra", "with space": true }

LET unquoted = ob.name

LET quoted_1 = ob.`with space`
LET quoted_2 = ob.´with space´

LET bindvar  = ob.@attr
```

The square bracket accessor lets you specify an expression to select an attribute.
This is usually a quoted string literal but you can also calculate the name
dynamically using an arbitrary expression.

You can also use the square bracket accessor together with a
[bind parameter](fundamentals/bind-parameters.md) to select an attribute.

```aql
LET ob = { name: "sandra", "with 2 spaces": true }

LET literal_1  = ob["name"]
LET literal_2  = ob["with 2 spaces"]

LET attribute  = "name"
LET variable   = ob[attribute]

LET expression = ob[CONCAT_SEPARATOR(" ", "with", 1+1, "spaces")]

LET bindvar  = ob[@attr]
```

{{< info >}}
If you try to access a non-existing attribute in one way or another, the result
is a `null` value without raising an error or warning.
{{< /info >}}

### Object spread syntax

The spread syntax `...` lets you copy the attributes of an object into an
object literal you are constructing. Prefix an expression that evaluates to an
object with three dots (`...`), and all of its top-level attributes are added to
the surrounding object. The value of each attribute is copied as-is, including
any nested sub-objects. You can use it multiple times and freely mix it with
regular attributes.

```aql
---
name: aqlObjectSpread_2
description: |
  Spread two objects and mix their attributes with regular attributes. Both
  objects have a `size` attribute:
---
LET defaults = { color: "red", size: "M" }
LET overrides = { size: "L", price: 9.99 }
RETURN { ...defaults, type: "shirt", ...overrides, currency: "USD" }
```

The object spread offers a concise alternative to the
[`MERGE()`](functions/document-object.md#merge) function. The following query is
equivalent to the previous one:

```aql
RETURN MERGE(defaults, { type: "shirt" }, overrides, { currency: "USD" })
```

If an attribute name occurs more than once, whether it comes from a spread or is
written directly, the **last occurrence** wins and determines the value of the
attribute. In the example above, the `size` attribute of `defaults` (`"M"`) is
overwritten by the one of `overrides` (`"L"`).

Colliding attributes are replaced as a whole and not merged recursively, even if
their values are objects. In this regard, the object spread behaves like
[`MERGE()`](functions/document-object.md#merge) and not like
[`MERGE_RECURSIVE()`](functions/document-object.md#merge_recursive).

```aql
---
name: aqlObjectSpreadShallow_1
description: |
  The nested object is replaced as a whole, so the `height` attribute is not
  preserved:
---
LET base = { size: { width: 2, height: 3 } }
RETURN { ...base, size: { width: 5 } }
```

If the operand of an object spread is something other than an object, such as a
boolean, number, string, or array, then it is skipped and the query raises a
warning:

```aql
RETURN { a: 1, ...null, ...42 }     // { "a": 1 } (with 'object expected' warnings)
```

### Object destructuring

<small>Introduced in: v3.12.2</small>

Object destructuring lets you assign object attributes to one or multiple
variables with a single `LET` operation. You can also destructure objects as
part of regular `FOR` loops.

Wrap the target assignment variables on the left-hand side of a `LET` operation
in curly braces and separate them with commas, similar to an object. The attributes
of the source object on the right-hand side are mapped to the target variables
by name:

```aql
LET { name, age } = { vip: true, age: 39, name: "Luna Miller" }
```

The above example assigns the value `"Luna Miller"` of the `name` attribute to
the `name` variable. The value `39` of the `age` attribute is assigned to the
`age` variable. The `vip` attribute of the source object is ignored.

If you specify target variables with no matching attributes in the source object,
or if you try the object destructuring on anything other than an object, then
the variables receive a value of `null`.

```aql
LET { vip, status } = { vip: true }
LET { email } = [1, 2]
```

The above example assigns the value `true` to the `vip` variable and the other
variables `status` and `email` get a value of `null`.

You can also destructure objects with sub-attributes as follows:

```aql
LET { name: {first, last} } = { name: { first: "Luna", middle: "R", last: "Miller" } }
```

The above example assigns the value `"Luna"` to the variable `first` and the
value `"Miller"` to the variable `last`. The `middle` attribute of the source
object is ignored. Note that no variable called `name` is created here. You
could additional assign the sub-object to a variable called `name` as follows:

```aql
LET { name: {first, last}, name } = { name: { first: "Luna", middle: "R", last: "Miller" } }
```

You may give the target variables a different name than in the source object.
Specify the attribute name you want to map, followed by a colon and the desired
variable name:

```aql
LET { name: {first: firstName, last: lastName} } = { name: { first: "Luna", middle: "R", last: "Miller" } }
```

The above example assigns the value `"Luna"` to the variable `firstName` and the
value `"Miller"` to the variable `lastName`. Neither of these attributes exist
in the source object.

You can mix object and [array destructuring](#array-destructuring):

```aql
LET { obj: [x, y] } = { obj: [1, 2] }
```

The above example assigns the value `1` to variable `x` and the value `2` to
variable `y`. It does not create a variable `obj`, however.

You can use object destructing in a `FOR` operation that iterates over an array
of objects, a collection, or a View. For anything other than documents/objects
emitted in each iteration, the assigned values are `null`.

```aql
LET names = [
  { name: "Luna Miller"},
  { name: "Sam Miller" },
]
FOR { name } IN names
   RETURN name
```

The above example assigns the value `"Luna Miller"` to variable `name` in the
first iteration of the loop. In the second iteration, it assigns `"Sam Miller"`
to `name`.

{{< info >}}
Object destructuring is not supported as part of `FOR` operations that are used
for graph traversals and path searches.
{{< /info >}}

## Operator precedence

The operator precedence in AQL is similar as in other familiar languages
(highest precedence first):

| Operator(s)          | Description
|:---------------------|:-----------
| `::`                 | function scope (unused)
| `[*]`                | array expansion
| `[]`                 | indexed value access (arrays), attribute access (objects)
| `.`                  | attribute access (objects)
| `()`                 | function call
| `!`, `NOT`, `+`, `-` | unary not (logical negation), unary plus, unary minus
| `*`, `/`, `%`        | multiplication, division, modulus
| `+`, `-`             | addition or string concatenation, subtraction
| `..`                 | range operator
| `<`, `<=`, `>=`, `>` | less than, less equal, greater equal, greater than
| `IN`, `NOT IN`       | in operator, not in operator
| `==`, `!=`, `LIKE`, `NOT LIKE`, `=~`, `!~`  | equality, inequality, wildcard match, wildcard non-match, regex match, regex non-match
| `AT LEAST`           | at least modifier (array comparison operator, question mark operator)
| `OUTBOUND`, `INBOUND`, `ANY`, `ALL`, `NONE` | graph traversal directions, array comparison operators, question mark operator
| `&&`, `AND`          | logical and
| `\|\|`, `OR`         | logical or
| `INTO`               | into operator (INSERT / UPDATE / REPLACE / REMOVE / COLLECT operations)
| `WITH`               | with operator (WITH / UPDATE / REPLACE / COLLECT operations)
| `=`                  | variable assignment (LET / COLLECT operations, AGGREGATE / PRUNE clauses)
| `?`, `:`             | ternary operator, object literals
| `DISTINCT`           | distinct modifier (RETURN operations)
| `,`                  | comma separator

The parentheses `(` and `)` can be used to enforce a different operator
evaluation order.
