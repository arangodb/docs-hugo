---
title: SatelliteGraph Management
menuTitle: Management
weight: 5
description: >-
  How to manage named graphs of the type SatelliteGraph
---
This chapter describes the `satellite-graph` module, the JavaScript API to
create and modify your SatelliteGraphs in ArangoDB.

To generally understand the concept of the graph modules please see
[General Graph Management](../general-graphs/management.md) first.
In the following only the overloaded functionality is described.
Everything else works alike in both modules.

## Create a Graph

In contrast to General Graphs and SmartGraphs, you do not need to take care of
the sharding and replication properties. The properties `distributeShardsLike`,
`replicationFactor` and `numberOfShards` will be set automatically (also see
[prototype collection](details.md#the-prototype-collection)).

The format of the relations is identical.

```js
var graph_module = require("@arangodb/satellite-graph");
graph_module._create(graphName, edgeDefinitions, orphanCollections);
```

- `graphName` (string):
  Unique identifier of the graph
- `edgeDefinitions` (array):
  List of relation definition objects, may be empty
- `orphanCollections` (array):
  List of additional node collection names, may be empty

Both `edgeDefinitions` and `orphanCollections` are optional.
You can also add collections later, after the SatelliteGraph creation took place.

The `edgeDefinitions` can be created using the convenience method `_relation()`
known from the `general-graph` module, which is also available here.

`orphanCollections` again is just a list of additional node collections which
are not yet connected via edges but should follow the same sharding to be
connected later on.

All collections used within the creation process are newly created or, if already
available, checked against the collection properties. The process will fail if one
of them already exists, unless they have the correct sharding already. All newly
created collections will immediately be dropped again in the failure case.

```js
---
name: satelliteGraphManagementCreate1
description: |
  Create a graph without relations. You can add edge definitions later:
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var graph = graph_module._create("satelliteGraph");
graph_module._graph("satelliteGraph");
~graph_module._drop("satelliteGraph", true);
```

```js
---
name: satelliteGraphManagementCreate2
description: |
  Create a graph using an edge collection `edges` and a single node collection
  `nodes`:
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var edge_definitions = [ graph_module._relation("edges", "nodes", "nodes") ];
var graph = graph_module._create("myGraph", edge_definitions);
graph = graph_module._graph("myGraph");
~graph_module._drop("myGraph", true);
```

```js
---
name: satelliteGraphManagementCreate3
description: |
  Create a graph with an edge definition and an orphan collection:
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var edge_definitions = [ graph_module._relation("myRelation", ["male", "female"], ["male", "female"]) ];
var graph = graph_module._create("myGraph", edge_definitions, ["sessions"]);
graph = graph_module._graph("myGraph");
~graph_module._drop("myGraph", true);
```

## Modify a SatelliteGraph definition at runtime

After you have created a SatelliteGraph its definition is not immutable. You can
still add or remove relations. This is again identical to General Graphs.

However there is one important difference: You can only add collections that
either *do not exist*, or that have been created with the correct collection
properties (either through the graph module or manually).

### Remove a node collection

Remove a node collection from the graph:

`graph._removeVertexCollection(nodeCollectionName, dropCollection)`

- `nodeCollectionName` (string):
  Name of node collection.
- `dropCollection` (bool, _optional_):
  If true the collection will be dropped if it is not used in any other graph.
  Default: false.

In most cases this function works identically to the General Graph one.
But there is one special case: The first node collection added to the graph
(either orphan or a node collection within a relation) defines the sharding
for all collections within the graph. They have their `distributeShardsLike`
attribute set to the name of the
[prototype collection](details.md#the-prototype-collection)
This collection cannot be dropped as long as other collections follow its sharding
(i.e. they need to be dropped first).

```js
---
name: satelliteGraphManagementModify1
description: |
  Create a SatelliteGraph but add an orphan collection later on, so that it
  cannot become the prototype collection, then list the orphan collections:
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var relation = graph_module._relation("edges", "nodes", "nodes");
// The orphan collection "other" could end up as initial collection with this:
//var graph = graph_module._create("myGraph", [relation], ["other"]);
var graph = graph_module._create("myGraph", [relation], []);
graph._addVertexCollection("other");
graph._orphanCollections();
~graph_module._drop("myGraph", true);
```

```js
---
name: satelliteGraphManagementModify2
description: |
  Remove the orphan collection from the graph and drop the collection:
type: cluster
---
~var graph_module = require("@arangodb/satellite-graph");
~var relation = graph_module._relation("edges", "nodes", "nodes");
~var graph = graph_module._create("myGraph", [relation], []);
~graph._addVertexCollection("other");
graph._removeVertexCollection("other", true);
graph = graph_module._graph("myGraph");
~graph_module._drop("myGraph", true);
```

```js
---
name: satelliteGraphManagementModify3
description: |
  Trying to remove a node collection that is not an orphan collection raises an
  error:
type: cluster
---
~var graph_module = require("@arangodb/satellite-graph");
~var relation = graph_module._relation("edges", "nodes", "nodes");
~var graph = graph_module._create("myGraph", [relation], []);
graph._removeVertexCollection("nodes"); // expectedError(ERROR_GRAPH_NOT_IN_ORPHAN_COLLECTION)
~graph_module._drop("myGraph", true);
```

```js
---
name: satelliteGraphManagementModify4
description: |
  Trying to drop the prototype collection (`nodes`) raises an error as long as
  it defines the sharding for other collections (`edges`):
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var relation = graph_module._relation("edges", "nodes", "nodes");
var graph = graph_module._create("myGraph", [relation], []);
graph._deleteEdgeDefinition("edges");
graph._removeVertexCollection("nodes");
db._drop("nodes"); // expectedError(ERROR_CLUSTER_MUST_NOT_DROP_COLL_OTHER_DISTRIBUTESHARDSLIKE)
~graph_module._drop("myGraph", true);
~db._drop("edges");
~db._drop("nodes");
```

You may drop the complete graph including the underlying collections by setting
the second argument in the call to `_drop()` to `true`. This will only drop
collections that are in the graph definition at that point. Remember to manually
drop collections that you might have removed from the graph beforehand.

```js
---
name: satelliteGraphManagementModify5
description: |
  Remove the collections from the graph definition before dropping the graph,
  then drop the collections manually:
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var relation = graph_module._relation("edges", "nodes", "nodes");
var graph = graph_module._create("myGraph", [relation], []);
graph._deleteEdgeDefinition("edges");   // Remove edge collection from graph definition
graph._removeVertexCollection("nodes"); // Remove node collection from graph definition
graph_module._drop("myGraph", true);    // Does not drop any collections because none are left in the graph definition
db._drop("edges"); // Manually clean up the collections that were left behind, drop 'edges' before sharding-defining 'nodes' collection
db._drop("nodes");
```

Alternatively, you can `truncate()` all collections of the graph if you just
want to get rid of the data but keep the collections and graph definition.

### Remove an edge definition

Delete an edge definition from the graph:

`graph._deleteEdgeDefinition(edgeCollectionName, dropCollection)`

- `edgeCollectionName` (string):
  Name of edge collection.
- `dropCollection` (bool, _optional_):
  If true the collection will be dropped if it is not used in any other graph.
  Default: false.

```js
---
name: satelliteGraphManagementModify6
description: |
  Create a SatelliteGraph, then delete the edge definition and drop the edge
  collection:
type: cluster
---
var graph_module = require("@arangodb/satellite-graph");
var relation = graph_module._relation("edges", "nodes", "nodes");
var graph = graph_module._create("myGraph", [relation], []);
graph._deleteEdgeDefinition("edges", true);
graph = graph_module._graph("myGraph");
~graph_module._drop("myGraph", true);
```

```js
---
name: satelliteGraphManagementModify7
description: |
  Remove the node collection `nodes` after deleting the edge definition that
  uses it:
type: cluster
---
~var graph_module = require("@arangodb/satellite-graph");
~var relation = graph_module._relation("edges", "nodes", "nodes");
~var graph = graph_module._create("myGraph", [relation], []);
graph._deleteEdgeDefinition("edges");
graph._removeVertexCollection("nodes");
~graph_module._drop("myGraph", true);
~db._drop("edges");
~db._drop("nodes");
```

Keep in mind that you cannot drop the `nodes` collection until no other
collection references it anymore (`distributeShardsLike` collection property).

## Remove a Graph

Remove a SatelliteGraph:

`graph_module._drop(graphName, dropCollections)`

- `graphName` (string):
  Name of the Graph.
- `dropCollections` (bool, _optional_):
  Define if collections should be dropped. Default: false.

```js
---
name: satelliteGraphManagementRemove1
description: |
  Delete a SatelliteGraph and drop its collections:
type: cluster
---
~var graph_module = require("@arangodb/satellite-graph");
~var relation = graph_module._relation("edges", "nodes", "nodes");
~var graph = graph_module._create("myGraph", [relation], []);
~graph._addVertexCollection("other");
graph_module._drop("myGraph", true);
```

Note that removing a graph with the option to drop the collections fails if
you removed collections from the graph but did not drop these collections.
This is because their `distributeShardsLike` attribute still references
collections that are part of the graph. Dropping collections while others
point to them in this way is not allowed. Make sure to drop the referencing
collections first.

```js
---
name: satelliteGraphManagementRemove2
description: |
  Trying to drop the graph with its collections raises an error, because the
  `other` collection that was removed from the graph still exists:
type: cluster
---
~var graph_module = require("@arangodb/satellite-graph");
~var relation = graph_module._relation("edges", "nodes", "nodes");
~var graph = graph_module._create("myGraph", [relation], []);
~graph._addVertexCollection("other");
graph._removeVertexCollection("other");
graph_module._drop("myGraph", true); // expectedError(ERROR_CLUSTER_MUST_NOT_DROP_COLL_OTHER_DISTRIBUTESHARDSLIKE)
~db._drop("other");
~db._drop("nodes");
```
