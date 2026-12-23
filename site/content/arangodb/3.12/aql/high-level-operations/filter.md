---
title: '`FILTER` operation in AQL'
menuTitle: FILTER
weight: 15
description: >-
  The `FILTER` operation lets you restrict the results to elements that match
  arbitrary logical conditions
---
## Syntax

<pre><code>FILTER <em>expression</em></code></pre>

*expression* must be a condition that evaluates to either `false` or `true`.

## Usage

If the condition result is false, the current element is skipped, so it will
not be processed further and not be part of the result. If the condition is
true, the current element is not skipped and can be further processed.

See [Operators](../operators.md) for a list of comparison operators, logical
operators etc. that you can use in conditions.

```aql
---
name: filterLogicalAnd
description: |
  Get the users who are active and younger than 30:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true && u.age < 30
  RETURN u
```

It is allowed to specify multiple `FILTER` statements in a query, even in
the same block. If multiple `FILTER` statements are used, their results will be
combined with a logical `AND`, meaning all filter conditions must be true to
include an element.

```aql
---
name: filterMultiple
description: |
  Express the same conditions using two `FILTER` operations:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  FILTER u.age < 30
  RETURN u
```

In the above example, all array elements of `users` that have an attribute
`active` with value `true` and that have an attribute `age` with a value less
than `30` (including `null` ones) will be included in the result. All other
elements of `users` will be skipped and not be included in the result produced
by `RETURN`.

{{< info >}}
See [Accessing Data from Collections](../fundamentals/accessing-data-from-collections.md)
for a description of the impact of non-existent or null attributes.
{{< /info >}}

While `FILTER` typically occurs in combination with `FOR`, it can also be used
at the top level or in subqueries without a surrounding `FOR` loop.

```aql
FILTER false
RETURN ASSERT(false, "never reached")
```

## Order of operations

Note that the positions of `FILTER` statements can influence the result of a query.
There are 16 active users in the
[Users and Orders](../examples-and-query-patterns/example-datasets.md#users-and-orders)
dataset for instance.

```aql
---
name: filterActiveUsers
description: |
  Get all active users:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  RETURN u
```

```aql
---
name: filterLimit
description: |
  Limit the result to five active users at most:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  LIMIT 5
  RETURN u
```

This may return the user documents of John, Sophia, Wei, Emma, and Madison for
instance. Which ones are returned is undefined, since there is no `SORT` statement
to ensure a particular order.

```aql
---
name: filterLimitFilter
description: |
  Add a second `FILTER` operation after the `LIMIT` operation to only return
  women:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  LIMIT 5
  FILTER u.gender == "f"
  RETURN u
```

This might just return the documents of Sophia and Emma, because the `LIMIT` is applied before
the second `FILTER`. No more than 5 documents arrive at the second `FILTER` block,
and not all of them fulfill the gender criterion, even though there are more than
5 active female users in the collection. A more deterministic result can be achieved
by adding a `SORT` block.

```aql
---
name: filterSortLimitFilter
description: |
  Sort the active users by age before the `LIMIT` operation:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  SORT u.age ASC
  LIMIT 5
  FILTER u.gender == "f"
  RETURN u
```

This will return the users *Maria*, *Priya*, and *Mary*. If sorted by age in
`DESC` order, then the *Sophia* and *Emma* documents are returned. A `FILTER` after a
`LIMIT` is not very common however, and you probably want to apply all filter
conditions first instead.

```aql
---
name: filterCombined
description: |
  Get the five youngest active women by filtering before sorting and limiting:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true AND u.gender == "f"
  SORT u.age ASC
  LIMIT 5
  RETURN u
```

The significance of where `FILTER` blocks are placed allows that this single
keyword can assume the roles of two SQL keywords, `WHERE` as well as `HAVING`.
AQL's `FILTER` thus works with `COLLECT` aggregates the same as with any other
intermediate result, document attribute etc.
