---
title: Projections and Filters in AQL
menuTitle: Projections and filters
weight: 20
description: >-
  Examples of returning documents unaltered and subsets of their attributes,
  as well as filtering
---
## Returning unaltered documents

```aql
---
name: projectionsUnaltered
description: |
  Return three complete documents from the `users` collection:
dataset: usersOrdersDataset
---
FOR u IN users
  LIMIT 0, 3
  RETURN u
```

Note that there is a `LIMIT` clause but no `SORT` clause. In this case it is not guaranteed
which of the user documents are returned. Effectively the document return order is unspecified
if no `SORT` clause is used, and you should not rely on the order in such queries.

## Projections

```aql
---
name: projectionsObject
description: |
  Return a projection of the user documents by constructing a new object in the
  `RETURN` operation:
dataset: usersOrdersDataset
---
FOR u IN users
  LIMIT 0, 3
  RETURN {
    "user" : {
      "isActive" : u.active ? "yes" : "no",
      "name" : u.firstName
    }
  }
```

## Filters

```aql
---
name: projectionsFiltered
description: |
  Use the `FILTER` operation to return a projection of the matching users only.
  The `SORT` operation ensures that the result is returned in a specific order:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true && u.age >= 30
  SORT u.age DESC, u.firstName
  LIMIT 0, 5
  RETURN {
    "age" : u.age,
    "name" : u.firstName
  }
```
