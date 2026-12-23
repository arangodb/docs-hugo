---
title: Combining AQL Graph Traversals
menuTitle: Traversals
weight: 40
description: >-
  You can combine graph queries with other AQL features like geo-spatial search
---
## Finding the start vertex via a geo query

Our first example will locate the start vertex for a graph traversal via [a geo index](../../indexes-and-search/indexing/working-with-indexes/geo-spatial-indexes.md).
We use the [City Graph](../../graphs/example-graphs.md#city-graph) and its geo indexes:

{{< embed-svg "city-graph" >}}

```js
---
name: COMBINING_GRAPH_01_create_graph
description: |
  Load the example graph:
---
var examples = require("@arangodb/graph-examples/example-graph");
examples.loadGraph("routeplanner");
~examples.dropGraph("routeplanner");
```

We search all german cities in a range of 400 km around the ex-capital **Bonn**: **Hamburg** and **Cologne**.
We won't find **Paris** since its in the `frenchCity` collection.

```aql
---
name: COMBINING_GRAPH_02_show_geo
description: |
  Find the German cities within 400 km of **Bonn**:
dataset: routeplanner
bindVars: 
  {
    "bonn": [7.0998, 50.7340],
    "radius": 400000
  }
---
FOR startCity IN germanCity
  FILTER GEO_DISTANCE(@bonn, startCity.geometry) < @radius
    RETURN startCity._key
```

```aql
---
name: COMBINING_GRAPH_03_explain_geo
description: |
  Explain the query to verify that the geo index is actually used:
dataset: routeplanner
explain: true
bindVars: 
  {
    "bonn": [7.0998, 50.7340],
    "radius": 400000
  }
---
FOR startCity IN germanCity
  FILTER GEO_DISTANCE(@bonn, startCity.geometry) < @radius
    RETURN startCity._key
```

```aql
---
name: COMBINING_GRAPH_04_combine
description: |
  Combine the geo query with a graph traversal, using the matching cities as
  start vertices:
dataset: routeplanner
bindVars: 
  {
    "bonn": [7.0998, 50.7340],
    "radius": 400000
  }
---
FOR startCity IN germanCity
  FILTER GEO_DISTANCE(@bonn, startCity.geometry) < @radius
    FOR v, e, p IN 1..1 OUTBOUND startCity
      GRAPH 'routeplanner'
    RETURN {startcity: startCity._key, traversedCity: v._key}
```

The geo index query returns us `startCity` (**Cologne** and **Hamburg**) which we then use as starting point for our graph traversal.
For simplicity we only return their direct neighbours. We format the return result so we can see from which `startCity` the traversal came.

```aql
---
name: COMBINING_GRAPH_05_combine_let
description: |
  Use a `LET` statement with a subquery to group the traversals by their
  `startCity` efficiently:
dataset: routeplanner
bindVars: 
  {
    "bonn": [7.0998, 50.7340],
    "radius": 400000
  }
---
FOR startCity IN germanCity
  FILTER GEO_DISTANCE(@bonn, startCity.geometry) < @radius
    LET oneCity = (
      FOR v, e, p IN 1..1 OUTBOUND startCity
        GRAPH 'routeplanner' RETURN v._key
    )
      RETURN {startCity: startCity._key, connectedCities: oneCity}
```

```js
---
name: COMBINING_GRAPH_06_cleanup
description: |
  Clean up by removing the example graph:
---
~var examples = require("@arangodb/graph-examples/example-graph");
~var g = examples.loadGraph("routeplanner");
examples.dropGraph("routeplanner");
```
