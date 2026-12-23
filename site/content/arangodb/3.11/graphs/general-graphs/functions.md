---
title: Graph Functions
menuTitle: Functions
weight: 10
description: >-
  Utility functions available for named graphs
# Undocumented because they lack tests: _edges(), _vertices(),
# _getEdgeCollectionByName(), _getVertexCollectionByName()
---
This chapter describes [various functions on a graph](../_index.md).
A lot of these accept a vertex (or edge) example as parameter as defined in the next section.

Examples explain the API using the [City Graph](../example-graphs.md#city-graph):

{{< embed-svg "city-graph" >}}

## Definition of examples

For many of the following functions *examples* can be passed in as a parameter.
*Examples* are used to filter the result set for objects that match the conditions.
These *examples* can have the following values:

- `null`, there is no matching executed all found results are valid.
- A *string*, only results are returned, which `_id` equal the value of the string
- An example *object*, defining a set of attributes.
  Only results having these attributes are matched.
- A *list* containing example *objects* and/or *strings*.
  All results matching at least one of the elements in the list are returned.

## Get the collections of a graph

### Get the edge collections

`graph._edgeCollections()`

Returns an array with the collection objects of all edge collections of the graph.

### Get the vertex collections

`graph._vertexCollections()`

Returns an array with the collection objects of all vertex collections of the graph,
including the orphan collections.

## Get vertices from edges

### Get the source vertex of an edge

`graph._fromVertex(edgeId)`

Returns the vertex defined with the attribute `_from` of the edge with `edgeId` as its `_id`.

- `edgeId` (required): `_id` attribute of the edge

```js
---
name: generalGraphGetFromVertex
description: |
  Get the source vertex of an arbitrary edge:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("social");
var random_edge = require("@arangodb").db.relation.any();
graph._fromVertex("relation/" + random_edge._key);
~examples.dropGraph("social");
```

### Get the target vertex of an edge

`graph._toVertex(edgeId)`

Returns the vertex defined with the attribute `_to` of the edge with `edgeId` as its `_id`.

- `edgeId` (required): `_id` attribute of the edge

```js
---
name: generalGraphGetToVertex
description: |
  Get the target vertex of an arbitrary edge:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("social");
var random_edge = require("@arangodb").db.relation.any();
graph._toVertex("relation/" + random_edge._key);
~examples.dropGraph("social");
```

## _neighbors

Get all neighbors of the vertices defined by the example.

`graph._neighbors(vertexExample, options)`

The function accepts an id, an example, a list of examples or even an empty
example as parameter for vertexExample.
The complexity of this method is `O(n * m^x)` with `n` being the vertices defined by the
`vertexExample` parameter, the average amount of neighbors `m`, and the maximal depths `x`.
Hence, the default call has a complexity of `O(n * m)`;

- `vertexExample` (optional): See [Definition of examples](#definition-of-examples)
- `options` (optional): An object defining further options. Can have the following values:
  - `direction`: The direction of the edges. Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `edgeExamples`: Filter the edges, see [Definition of examples](#definition-of-examples)
  - `neighborExamples`: Filter the neighbor vertices, see [Definition of examples](#definition-of-examples)
  - `edgeCollectionRestriction`: One or a list of edge-collection names that should be
    considered to be on the path.
  - `vertexCollectionRestriction`: One or a list of vertex-collection names that should be
    considered on the intermediate vertex steps.
  - `minDepth`: Defines the minimal number of intermediate steps to neighbors (default is 1).
  - `maxDepth`: Defines the maximal number of intermediate steps to neighbors (default is 1).

```js
---
name: generalGraphModuleNeighbors1
description: |
  Get all neighbors of the capitals:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._neighbors({isCapital : true});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleNeighbors2
description: |
  Get all outbound neighbors of Hamburg up to a depth of `2`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._neighbors('germanCity/Hamburg', {direction : 'outbound', maxDepth : 2});
~examples.dropGraph("routeplanner");
```

## _commonNeighbors

Get all common neighbors of the vertices defined by the examples.

`graph._commonNeighbors(vertex1Example, vertex2Examples, optionsVertex1, optionsVertex2)`

This function returns the intersection of `graph_module._neighbors(vertex1Example, optionsVertex1)`
and `graph_module._neighbors(vertex2Example, optionsVertex2)`.
For parameter documentation see [_neighbors](#_neighbors).

The complexity of this method is **O(n\*m^x)** with *n* being the maximal amount of vertices
defined by the parameters vertexExamples, *m* the average amount of neighbors and *x* the
maximal depths.
Hence the default call would have a complexity of **O(n\*m)**;

```js
---
name: generalGraphModuleCommonNeighbors1
description: |
  Get all common neighbors of the capitals:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._commonNeighbors({isCapital : true}, {isCapital : true});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleCommonNeighbors2
description: |
  Get all common outbound neighbors of Hamburg and any other location, up to a
  depth of `2`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._commonNeighbors(
  'germanCity/Hamburg',
  {},
  {direction : 'outbound', maxDepth : 2},
  {direction : 'outbound', maxDepth : 2});
~examples.dropGraph("routeplanner");
```

## _countCommonNeighbors

Get the amount of common neighbors of the vertices defined by the examples.

`graph._countCommonNeighbors(vertex1Example, vertex2Examples, optionsVertex1, optionsVertex2)`

Similar to [_commonNeighbors](#_commonneighbors) but returns count instead of the elements.

```js
---
name: generalGraphModuleCommonNeighborsAmount1
description: |
  Get the number of common neighbors of the capitals:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
var example = { isCapital: true };
var options = { includeData: true };
graph._countCommonNeighbors(example, example, options, options);
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleCommonNeighborsAmount2
description: |
  Get the number of common outbound neighbors of Hamburg and any other location,
  up to a depth of `2`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
var options = { direction: 'outbound', maxDepth: 2, includeData: true };
graph._countCommonNeighbors('germanCity/Hamburg', {}, options, options);
~examples.dropGraph("routeplanner");
```

## _commonProperties

Get the vertices of the graph that share common properties.

`graph._commonProperties(vertex1Example, vertex2Examples, options)`

The function accepts an id, an example, a list of examples or even an empty
example as parameter for vertex1Example and vertex2Example.

The complexity of this method is **O(n)** with *n* being the maximal amount of vertices
defined by the parameters vertexExamples.

- `vertex1Examples` (optional): Filter the set of source vertices, see [Definition of examples](#definition-of-examples)

- `vertex2Examples` (optional): Filter the set of vertices compared to, see [Definition of examples](#definition-of-examples)
- options (optional) An object defining further options. Can have the following values:
  - `ignoreProperties` : One or a list of attribute names of a document that should be ignored.

```js
---
name: generalGraphModuleProperties1
description: |
  Get all locations that have properties in common with other locations:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._commonProperties({}, {});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleProperties2
description: |
  Get all locations that have properties in common, ignoring the `population`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._commonProperties({}, {}, { ignoreProperties: 'population' });
~examples.dropGraph("routeplanner");
```

## _countCommonProperties

Get the amount of vertices of the graph that share common properties.

`graph._countCommonProperties(vertex1Example, vertex2Examples, options)`

Similar to [_commonProperties](#_commonproperties) but returns count instead of
the objects.

```js
---
name: generalGraphModuleAmountProperties1
description: |
  Get the number of locations each location has properties in common with:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._countCommonProperties({}, {});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAmountProperties2
description: |
  Get the number of German cities each German city has properties in common
  with, ignoring the `population`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
var german_cities = ['germanCity/Berlin', 'germanCity/Cologne', 'germanCity/Hamburg'];
graph._countCommonProperties(german_cities, german_cities, { ignoreProperties: 'population' });
~examples.dropGraph("routeplanner");
```

## _paths

The _paths function returns all paths of a graph.

`graph._paths(options)`

This function determines all available paths in a graph.

The complexity of this method is **O(n\*n\*m)** with *n* being the amount of vertices in
the graph and *m* the average amount of connected edges;

- `options` (optional): An object containing options, see below:
  - `direction`: The direction of the edges. Possible values are `"any"`,
    `"inbound"`, and `"outbound"` (default).
  - `followCycles` (optional): If set to `true` the query follows cycles in the graph,
    default is false.
  - `minLength` (optional): Defines the minimal length a path must
    have to be returned (default is 0).
  - `maxLength` (optional): Defines the maximal length a path must
     have to be returned (default is 10).

```js
---
name: generalGraphModulePaths1
description: |
  Get all paths of the `social` graph:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("social");
graph._paths();
~examples.dropGraph("social");
```

```js
---
name: generalGraphModulePaths2
description: |
  Get all inbound paths of the `social` graph with a minimal length of `1` and a
  maximal length of `2`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("social");
graph._paths({ direction: 'inbound', minLength: 1, maxLength: 2 });
~examples.dropGraph("social");
```

## _shortestPath

The _shortestPath function returns all shortest paths of a graph.

`graph._shortestPath(startVertexExample, endVertexExample, options)`

This function determines all shortest paths in a graph.
The function accepts an id, an example, a list of examples
or even an empty example as parameter for
start and end vertex.
The length of a path is by default the amount of edges from one start vertex to
an end vertex. The option weight allows the user to define an edge attribute
representing the length.

- `startVertexExample` (optional): An example for the desired start Vertices (see [Definition of examples](#definition-of-examples)).
- `endVertexExample` (optional): An example for the desired end Vertices (see [Definition of examples](#definition-of-examples)).
- `options` (optional): An object containing options, see below:
  - `direction`: The direction of the edges as a string.
    Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `weight`: The name of the attribute of
    the edges containing the length as a string.
  - `defaultWeight`: Only used with the option `weight`.
    If an edge does not have the attribute named as defined in option `weight` this default
    is used as length.
    You need to set this option for `weight` to have an effect. Otherwise, every edge
    counts as `1`.

```js
---
name: generalGraphModuleShortestPaths1
description: |
  Get the shortest paths from all German to all French cities, using the
  `distance` attribute as the weight:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
var german_cities = ['germanCity/Berlin', 'germanCity/Cologne', 'germanCity/Hamburg'];
var french_cities = ['frenchCity/Lyon', 'frenchCity/Paris'];
graph._shortestPath(german_cities, french_cities, { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleShortestPaths2
description: |
  Get the shortest paths from Hamburg and Cologne to Lyon:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._shortestPath([
  {_id: 'germanCity/Cologne'},
  {_id: 'germanCity/Hamburg'}
], 'frenchCity/Lyon', { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _distanceTo

The _distanceTo function returns all paths and there distance within a graph.

`graph._distanceTo(startVertexExample, endVertexExample, options)`

This function is a wrapper of [graph._shortestPath](#_shortestpath).
It does not return the actual path but only the distance between two vertices.

```js
---
name: generalGraphModuleDistanceTo1
description: |
  Get the shortest distances from all German to all French cities:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
var german_cities = ['germanCity/Berlin', 'germanCity/Cologne', 'germanCity/Hamburg'];
var french_cities = ['frenchCity/Lyon', 'frenchCity/Paris'];
graph._distanceTo(german_cities, french_cities, { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleDistanceTo2
description: |
  Get the shortest distances from Hamburg and Cologne to Lyon:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._distanceTo([
  {_id: 'germanCity/Cologne'},
  {_id: 'germanCity/Hamburg'}
], 'frenchCity/Lyon', { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _absoluteEccentricity

Get the
[eccentricity](http://en.wikipedia.org/wiki/Distance_%28graph_theory%29)
of the vertices defined by the examples.

`graph._absoluteEccentricity(vertexExample, options)`

The function accepts an id, an example, a list of examples or even an empty
example as parameter for vertexExample.

- `vertexExample` (optional): Filter the vertices, see [Definition of examples](#definition-of-examples)
- `options` (optional): An object defining further options. Can have the following values:
  - `direction`: The direction of the edges. Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `weight`: The name of the attribute of the edges containing the weight.
  - `defaultWeight`: Only used with the option `weight`.
    If an edge does not have the attribute named as defined in option `weight` this default
    is used as weight.
    You need to set this option for `weight` to have an effect. Otherwise, every edge
    counts as `1`.

```js
---
name: generalGraphModuleAbsEccentricity1
description: |
  Get the absolute eccentricity of all locations. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteEccentricity({});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAbsEccentricity2
description: |
  Get the absolute eccentricity of all locations based on the actual distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteEccentricity({}, { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAbsEccentricity3
description: |
  Get the absolute eccentricity of all locations based on the actual distances,
  only considering outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteEccentricity({}, { direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _eccentricity

Get the normalized
[eccentricity](http://en.wikipedia.org/wiki/Distance_%28graph_theory%29)
of the vertices defined by the examples.

`graph._eccentricity(options)`

Similar to [_absoluteEccentricity](#_absoluteeccentricity) but returns a normalized result.

```js
---
name: generalGraphModuleEccentricity2
description: |
  Get the normalized eccentricity of all locations. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._eccentricity();
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleEccentricity3
description: |
  Get the normalized eccentricity of all locations based on the actual
  distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._eccentricity({ weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _absoluteCloseness

Get the
[closeness](http://en.wikipedia.org/wiki/Centrality#Closeness_centrality)
of the vertices defined by the examples.

`graph._absoluteCloseness(vertexExample, options)`

You can also call this function as `graph._farness(vertexExample, options)`.

The function accepts an id, an example, a list of examples or even an empty
example as parameter for `vertexExample`.

- `vertexExample` (optional): Filter the vertices, see [Definition of examples](#definition-of-examples)
- options (optional) An object defining further options. Can have the following values:
  - `direction`: The direction of the edges. Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `weight`: The name of the attribute of the edges containing the weight.
  - `defaultWeight`: Only used with the option `weight`.
    If an edge does not have the attribute named as defined in option `weight` this default
    is used as weight.
    You need to set this option for `weight` to have an effect. Otherwise, every edge
    counts as `1`.

```js
---
name: generalGraphModuleAbsCloseness1
description: |
  Get the absolute closeness of all locations. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteCloseness({});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAbsCloseness2
description: |
  Get the absolute closeness of all locations based on the actual distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteCloseness({}, { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAbsCloseness3
description: |
  Get the absolute closeness of all German cities based on the actual distances,
  only considering outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
var german_cities = ['germanCity/Berlin', 'germanCity/Cologne', 'germanCity/Hamburg'];
graph._absoluteCloseness(german_cities, { direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _closeness

Get the normalized
[closeness](http://en.wikipedia.org/wiki/Centrality#Closeness_centrality)
of graphs vertices.

`graph._closeness(options)`

Similar to [_absoluteCloseness](#_absolutecloseness) but returns a normalized value.

```js
---
name: generalGraphModuleCloseness1
description: |
  Get the normalized closeness of all locations. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._closeness();
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleCloseness2
description: |
  Get the normalized closeness of all locations based on the actual distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._closeness({ weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleCloseness3
description: |
  Get the normalized closeness of all locations based on the actual distances,
  only considering outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._closeness({ direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _absoluteBetweenness

Get the
[betweenness](http://en.wikipedia.org/wiki/Betweenness_centrality)
of all vertices in the graph.

`graph._absoluteBetweenness(vertexExample, options)`

- `vertexExample` (optional): Filter the vertices, see [Definition of examples](#definition-of-examples)
- `options` (optional): An object defining further options. Can have the following values:
  - `direction`: The direction of the edges. Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `weight`: The name of the attribute of the edges containing the weight.
  - `defaultWeight`: Only used with the option `weight`.
    If an edge does not have the attribute named as defined in option `weight` this default
    is used as weight.
    You need to set this option for `weight` to have an effect. Otherwise, every edge
    counts as `1`.

```js
---
name: generalGraphModuleAbsBetweenness1
description: |
  Get the absolute betweenness of all locations. It is always `0` because every
  edge counts as `1` and all locations are directly connected:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteBetweenness({});
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAbsBetweenness2
description: |
  Get the absolute betweenness of all locations based on the actual distances.
  The shortest path between Hamburg and Lyon goes through Cologne:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteBetweenness({}, { weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleAbsBetweenness3
description: |
  Get the absolute betweenness of all locations based on the actual distances,
  only considering outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._absoluteBetweenness({}, { direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _betweenness

Get the normalized
[betweenness](http://en.wikipedia.org/wiki/Betweenness_centrality)
of graphs vertices.

`graph_module._betweenness(options)`

Similar to [_absoluteBetweenness](#_absolutebetweenness) but returns normalized values.

```js
---
name: generalGraphModuleBetweenness1
description: |
  Get the normalized betweenness of all locations. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._betweenness();
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleBetweenness2
description: |
  Get the normalized betweenness of all locations based on the actual distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._betweenness({ weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleBetweenness3
description: |
  Get the normalized betweenness of all locations based on the actual distances,
  only considering outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._betweenness({ direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _radius

Get the
[radius](http://en.wikipedia.org/wiki/Eccentricity_%28graph_theory%29)
of a graph.

- `options` (optional): An object defining further options. Can have the following values:
  - `direction`: The direction of the edges. Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `weight`: The name of the attribute of the edges containing the weight.
  - `defaultWeight`: Only used with the option `weight`.
    If an edge does not have the attribute named as defined in option `weight` this default
    is used as weight.
    You need to set this option for `weight` to have an effect. Otherwise, every edge
    counts as `1`.

```js
---
name: generalGraphModuleRadius1
description: |
  Get the radius of the graph. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._radius();
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleRadius2
description: |
  Get the radius of the graph based on the actual distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._radius({ weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleRadius3
description: |
  Get the radius of the graph based on the actual distances, only considering
  outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._radius({ direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

## _diameter

Get the
[diameter](http://en.wikipedia.org/wiki/Eccentricity_%28graph_theory%29)
of a graph.

`graph._diameter(options)`

- `options` (optional): An object defining further options. Can have the following values:
  - `direction`: The direction of the edges. Possible values are `"outbound"`, `"inbound"`, and `"any"` (default).
  - `weight`: The name of the attribute of the edges containing the weight.
  - `defaultWeight`: Only used with the option `weight`.
    If an edge does not have the attribute named as defined in option `weight` this default
    is used as weight.
    You need to set this option for `weight` to have an effect. Otherwise, every edge
    counts as `1`.

```js
---
name: generalGraphModuleDiameter1
description: |
  Get the diameter of the graph. Every edge counts as `1`:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._diameter();
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleDiameter2
description: |
  Get the diameter of the graph based on the actual distances:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._diameter({ weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```

```js
---
name: generalGraphModuleDiameter3
description: |
  Get the diameter of the graph based on the actual distances, only considering
  outbound paths:
---
var examples = require("@arangodb/graph-examples/example-graph");
var graph = examples.loadGraph("routeplanner");
graph._diameter({ direction: 'outbound', weight: 'distance', defaultWeight: 1 });
~examples.dropGraph("routeplanner");
```
