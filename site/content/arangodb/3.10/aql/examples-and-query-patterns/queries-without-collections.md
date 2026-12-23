---
title: AQL queries without collections
menuTitle: Queries without collections
weight: 50
description: >-
  You can use AQL with only expressions and no document access for some
  calculation and testing purposes
---
AQL queries typically access one or more collections to read from documents
or to modify them. Queries don't necessarily have to involve collections
however. Below are a few examples of that.

```aql
---
name: aqlWithoutCollections_1
description: |
  Return a string value. It is contained in an array because the result of every
  valid query is an array:
---
RETURN "this will be returned"
```

```aql
---
name: aqlWithoutCollections_2
description: |
  Use variables, call functions, and return arbitrarily structured results:
---
LET array = [1, 2, 3, 4]
RETURN { array, sum: SUM(array) }
```

```aql
---
name: aqlWithoutCollections_3
description: |
  Use language constructs such as the `FOR` loop, in this case to create the
  Cartesian product of two arrays and concatenate the value pairs:
---
FOR year IN [ 2011, 2012, 2013 ]
  FOR quarter IN [ 1, 2, 3, 4 ]
    RETURN {
      year,
      quarter,
      formatted: CONCAT(quarter, " / ", year)
    }
```
