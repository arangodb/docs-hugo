---
title: Named graphs HTTP API (Gharial)
menuTitle: Named graphs
weight: 5
description: >-
  The HTTP interface for named graphs lets you manage General Graphs, SmartGraphs,
  EnterpriseGraphs, and SatelliteGraphs
---
The HTTP API for [named graphs](../../../graphs/_index.md#named-graphs) is called _Gharial_.

You can manage all types of ArangoDB's named graphs with Gharial:
- [General Graphs](../../../graphs/general-graphs/_index.md)
- [SmartGraphs](../../../graphs/smartgraphs/_index.md)
- [EnterpriseGraphs](../../../graphs/enterprisegraphs/_index.md)
- [SatelliteGraphs](../../../graphs/satellitegraphs/_index.md)

The examples use the following example graphs:

[_Social Graph_](../../../graphs/example-graphs.md#social-graph):

{{< embed-svg "social-graph" >}}

[_Knows Graph_](../../../graphs/example-graphs.md#knows-graph):

{{< embed-svg "knows-graph" >}}

## Management

### List all graphs

```openapi
paths:
  /_db/{database-name}/_api/gharial:
    get:
      operationId: listGraphs
      description: |
        Lists all graphs stored in this database.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:graph:{database-name}:<graph>"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
      responses:
        '200':
          description: |
            Is returned if the module is available and the graphs can be listed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graphs
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  graphs:
                    description: |
                      A list with all named graphs.
                    type: array
                    items:
                      description: |
                        Each object holds the properties of a named graph.
                      type: object
                      required:
                        - name
                        - edgeDefinitions
                        - orphanCollections
                        - _key
                        - _id
                        - _rev
                      properties:
                        name:
                          description: |
                            The name of the graph.
                          type: string
                        edgeDefinitions:
                          description: |
                            An array of definitions for the relations of the graph.
                          type: array
                          items:
                            description: |
                              Each relation defines the permitted source and target node collections
                              for the edges of one edge collection. An edge is only accepted if its
                              `_from` collection is listed under `from` and, at the same time, its
                              `_to` collection is listed under `to`.
                              This is only enforced if you use the interface for named graphs.
                            type: object
                            required:
                              - collection
                              - from
                              - to
                            properties:
                              collection:
                                description: |
                                  The name of the edge collection the edges of this relation are stored in.
                                type: string
                              from:
                                description: |
                                  The node collections that edges of this relation may start from.

                                  The collection name in an edge's `_from` attribute
                                  (`<collection-name>/<document-key>`) needs to be one of these.
                                type: array
                                items:
                                  type: string
                              to:
                                description: |
                                  The node collections that edges of this relation may point to.

                                  The collection name in an edge's `_to` attribute
                                  (`<collection-name>/<document-key>`) needs to be one of these.
                                type: array
                                items:
                                  type: string
                        orphanCollections:
                          description: |
                            An array of additional node collections.
                            Documents in these collections do not have edges within this graph.
                          type: array
                          items:
                            type: string
                        numberOfShards:
                          description: |
                            Number of shards created for every new collection in the graph.
                          type: integer
                        _key:
                          description: |
                            The internal document key of this graph.
                          type: string
                        _id:
                          description: |
                            The internal document identifier of this graph.
                          type: string
                        _rev:
                          description: |
                            The revision of this graph. Can be used to make sure to not override
                            concurrent modifications to this graph.
                          type: string
                        replicationFactor:
                          description: |
                            The replication factor used for every new collection in the graph.
                            For SatelliteGraphs, it is the string `"satellite"`.

                            Default: The `replicationFactor` defined by the database.
                          type: integer
                        writeConcern:
                          description: |
                            The default write concern for new collections in the graph.
                            It determines how many copies of each shard are required to be
                            in sync on the different DB-Servers. If there are less than these many copies
                            in the cluster, a shard refuses to write. Writes to shards with enough
                            up-to-date copies succeed at the same time, however. The value of
                            `writeConcern` cannot be greater than `replicationFactor`.
                            For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                            number of DB-Servers and the attribute is not available. _(cluster only)_
                          type: integer
                        isSmart:
                          description: |
                            Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                            or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                          type: boolean
                        isDisjoint:
                          description: |
                            Whether the graph is a Disjoint SmartGraph.
                          type: boolean
                        smartGraphAttribute:
                          description: |
                            Name of the sharding attribute in the SmartGraph case.
                          type: string
                        isSatellite:
                          description: |
                            Whether the graph is a SatelliteGraph.
                          type: boolean
      tags:
        - Graphs
```

```curl
---
description: |
  List all named graphs of the current database:
name: HttpGharialList
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
examples.loadGraph("routeplanner");
var url = "/_api/gharial";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
examples.dropGraph("social");
examples.dropGraph("routeplanner");
```

### Create a graph

```openapi
paths:
  /_db/{database-name}/_api/gharial:
    post:
      operationId: createGraph
      description: |
        The creation of a graph requires the name of the graph and a
        definition of its edges.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Create
          resource: "db:graph:{database-name}:<graph>"
        - action: db:Create
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:graph:{database-name}:<graph>"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until everything is synced to disk.
            Changes the success HTTP response status code.
          schema:
            type: boolean
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - name
              properties:
                name:
                  description: |
                    Name of the graph.
                  type: string
                edgeDefinitions:
                  description: |
                    An array of definitions for the relations of the graph.
                  type: array
                  items:
                    description: |
                      Each relation defines the permitted source and target node collections
                      for the edges of one edge collection. An edge is only accepted if its
                      `_from` collection is listed under `from` and, at the same time, its
                      `_to` collection is listed under `to`.
                      This is only enforced if you use the interface for named graphs.
                    type: object
                    required:
                      - collection
                      - from
                      - to
                    properties:
                      collection:
                        description: |
                          The name of the edge collection the edges of this relation are stored in.
                        type: string
                      from:
                        description: |
                          The node collections that edges of this relation may start from.

                          The collection name in an edge's `_from` attribute
                          (`<collection-name>/<document-key>`) needs to be one of these.
                        type: array
                        items:
                          type: string
                      to:
                        description: |
                          The node collections that edges of this relation may point to.

                          The collection name in an edge's `_to` attribute
                          (`<collection-name>/<document-key>`) needs to be one of these.
                        type: array
                        items:
                          type: string
                orphanCollections:
                  description: |
                    An array of additional node collections.
                    Documents in these collections do not have edges within this graph.
                  type: array
                  items:
                    type: string
                options:
                  description: |
                    Options for creating collections within this graph.
                    It can contain the following attributes:
                  type: object
                  properties:
                    isSmart:
                      description: |
                        Define if the created graph should be smart.
                        - Setting `smartGraphAttribute` creates a SmartGraph (`isSmart` is automatically `true`).
                        - Setting `isSmart` to `true` but no `smartGraphAttribute` creates an EnterpriseGraph.

                        Ignored if `replicationFactor` is set to `"satellite"`
                        (a SatelliteGraph is created in that case).
                      type: boolean
                      default: false
                    smartGraphAttribute:
                      description: |
                        Setting this option creates a SmartGraph.

                        The attribute name that is used to smartly shard the nodes of a graph.
                        Every node in this SmartGraph has to have this attribute.
                        Cannot be modified later.
                      type: string
                    isDisjoint:
                      description: |
                        Whether to create a Disjoint SmartGraph instead of a regular SmartGraph.
                        Only has an effect in combination with `smartGraphAttribute` or `isSmart`.
                      type: boolean
                      default: false
                    satellites:
                      description: |
                        An array of collection names that is used to create SatelliteCollections
                        for a (Disjoint) SmartGraph using SatelliteCollections.
                        Each array element must be a string and a valid collection name.
                        The collection type cannot be modified later.
                      type: array
                      items:
                        type: string
                    numberOfShards:
                      description: |
                        The number of shards that is used for every collection within this graph.
                        Cannot be modified later.
                      type: integer
                      default: 1
                    replicationFactor:
                      description: |
                        The replication factor used when initially creating collections for this graph.
                        Can be set to `"satellite"` to create a SatelliteGraph, which then ignores
                        `numberOfShards`, `minReplicationFactor`, and `writeConcern`.

                        Default: The `replicationFactor` defined by the database.
                      type: integer
                    writeConcern:
                      description: |
                        Write concern for new collections in the graph.
                        It determines how many copies of each shard are required to be
                        in sync on the different DB-Servers. If there are less than these many copies
                        in the cluster, a shard refuses to write. Writes to shards with enough
                        up-to-date copies succeed at the same time, however. The value of
                        `writeConcern` cannot be greater than `replicationFactor`.
                        For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                        number of DB-Servers and the attribute is not available. _(cluster only)_
                      type: integer
      responses:
        '201':
          description: |
            Is returned if the graph can be created and `waitForSync` is enabled
            for the `_graphs` collection, or given in the request.
            The response body contains the graph configuration that has been stored.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  graph:
                    description: |
                      The information about the newly created graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '202':
          description: |
            Is returned if the graph can be created and `waitForSync` is disabled
            for the `_graphs` collection and not given in the request.
            The response body contains the graph configuration that has been stored.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  graph:
                    description: |
                      The information about the newly created graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '400':
          description: |
            Returned if the request is in a wrong format.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 400
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to create a graph, you need to have at least the following privileges:
            - `rw` access on the database.
            - `ro` access on every collection used within this graph.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '409':
          description: |
            Returned if there is a conflict storing the graph. This can occur
            either if a graph with this name already exists, or if there is an
            edge definition with the same edge collection but different `from`
            and `to` node collections in any other graph.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 409
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |-
  Create a General Graph. This graph type does not make use of any sharding
  strategy and is useful on the single server.
name: HttpGharialCreate
---
var graph = require("@arangodb/general-graph");
if (graph._exists("myGraph")) {
  graph._drop("myGraph", true);
}
var url = "/_api/gharial";
body = {
  name: "myGraph",
  edgeDefinitions: [{
    collection: "edges",
    from: [ "startNodes" ],
    to: [ "endNodes" ]
  }]
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);

graph._drop("myGraph", true);
```

```curl
---
description: |-
  Create a SmartGraph. This graph uses 9 shards and
  is sharded by the "region" attribute.
name: HttpGharialCreateSmart
---
var graph = require("@arangodb/general-graph");
if (graph._exists("smartGraph")) {
  graph._drop("smartGraph", true);
}
var url = "/_api/gharial";
body = {
  name: "smartGraph",
  edgeDefinitions: [{
    collection: "edges",
    from: [ "startNodes" ],
    to: [ "endNodes" ]
  }],
  orphanCollections: [ "orphanNodes" ],
  options: {
    isSmart: true,
    replicationFactor: 2,
    numberOfShards: 9,
    smartGraphAttribute: "region"
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);

graph._drop("smartGraph", true);
```

```curl
---
description: |-
  Create a disjoint SmartGraph. This graph uses 9 shards and
  is sharded by the "region" attribute.
  Note that as you are using a disjoint version, you can only
  create edges between nodes sharing the same region.
name: HttpGharialCreateDisjointSmart
---
var graph = require("@arangodb/general-graph");
 if (graph._exists("disjointSmartGraph")) {
    graph._drop("disjointSmartGraph", true);
}
var url = "/_api/gharial";
body = {
  name: "disjointSmartGraph",
  edgeDefinitions: [{
    collection: "edges",
    from: [ "startNodes" ],
    to: [ "endNodes" ]
  }],
  orphanCollections: [ "orphanNodes" ],
  options: {
    isSmart: true,
    isDisjoint: true,
    replicationFactor: 2,
    numberOfShards: 9,
    smartGraphAttribute: "region"
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);

graph._drop("disjointSmartGraph", true);
```

```curl
---
description: |-
  Create a SmartGraph with a satellite node collection.
  It uses the collection "endNodes" as a satellite collection.
  This collection is cloned to all servers, all other node
  collections are split into 9 shards
  and are sharded by the "region" attribute.
name: HttpGharialCreateSmartWithSatellites
---
var graph = require("@arangodb/general-graph");
 if (graph._exists("smartGraph")) {
    graph._drop("smartGraph", true);
}
var url = "/_api/gharial";
body = {
  name: "smartGraph",
  edgeDefinitions: [{
    collection: "edges",
    from: [ "startNodes" ],
    to: [ "endNodes" ]
  }],
  orphanCollections: [ "orphanNodes" ],
  options: {
    isSmart: true,
    replicationFactor: 2,
    numberOfShards: 9,
    smartGraphAttribute: "region",
    satellites: [ "endNodes" ]
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);

graph._drop("smartGraph", true);
```

```curl
---
description: |-
  Create an EnterpriseGraph. This graph uses 9 shards,
  it does not make use of specific sharding attributes.
name: HttpGharialCreateEnterprise
---
var graph = require("@arangodb/general-graph");
 if (graph._exists("enterpriseGraph")) {
    graph._drop("enterpriseGraph", true);
}
var url = "/_api/gharial";
body = {
  name: "enterpriseGraph",
  edgeDefinitions: [{
    collection: "edges",
    from: [ "startNodes" ],
    to: [ "endNodes" ]
  }],
  orphanCollections: [ ],
  options: {
    isSmart: true,
    replicationFactor: 2,
    numberOfShards: 9,
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);

graph._drop("enterpriseGraph", true);
```

```curl
---
description: |-
  Create a SatelliteGraph. A SatelliteGraph does not use
  shards, but uses "satellite" as replicationFactor.
  Make sure to keep this graph small as it is cloned
  to every server.
name: HttpGharialCreateSatellite
---
var graph = require("@arangodb/general-graph");
 if (graph._exists("satelliteGraph")) {
    graph._drop("satelliteGraph", true);
}
var url = "/_api/gharial";
body = {
  name: "satelliteGraph",
  edgeDefinitions: [{
    collection: "edges",
    from: [ "startNodes" ],
    to: [ "endNodes" ]
  }],
  orphanCollections: [ ],
  options: {
    replicationFactor: "satellite"
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);

graph._drop("satelliteGraph", true);
```

### Get a graph

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}:
    get:
      operationId: getGraph
      description: |
        Selects information for a given graph.
        Returns the edge definitions as well as the orphan collections,
        or returns an error if the graph does not exist.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returns the graph if it can be found.
            The result has the following format:
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  graph:
                    description: |
                      The information about the newly created graph
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Get the definition of a graph called `myGraph`:
name: HttpGharialGetGraph
---
var graph = require("@arangodb/general-graph");
if (graph._exists("myGraph")) {
  graph._drop("myGraph", true);
}
graph._create("myGraph", [{
  collection: "edges",
  from: [ "startNodes" ],
  to: [ "endNodes" ]
}]);
var url = "/_api/gharial/myGraph";

var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);

graph._drop("myGraph", true);
```

### Drop a graph

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}:
    delete:
      operationId: deleteGraph
      description: |
        Drops an existing graph object by name.
        Optionally all collections not used by other graphs
        can be dropped as well.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:graph:{database-name}:<graph>"
        - action: db:Drop
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Drop
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: dropCollections
          in: query
          required: false
          description: |
            Drop the collections of this graph as well. Collections are only
            dropped if they are not used in other graphs.
          schema:
            type: boolean
            default: false
      responses:
        '202':
          description: |
            Is returned if the graph can be dropped.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - removed
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  removed:
                    description: ''
                    type: boolean
                    const: true
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to drop a graph, you need to have at least the following privileges:
            - `rw` access on the database.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Delete the `social` graph including its collections:
name: HttpGharialDrop
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social?dropCollections=true";
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### List node collections

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex:
    get:
      operationId: listVertexCollections
      description: |
        Lists all node collections within this graph, including orphan collections.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
      responses:
        '200':
          description: |
            Is returned if the collections can be listed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - collections
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  collections:
                    description: |
                      The list of all node collections within this graph.
                      Includes the node collections used in edge definitions
                      as well as orphan collections.
                    type: array
                    items:
                      type: string
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  List the node collections of the `social` graph:
name: HttpGharialListVertex
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/vertex";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
examples.dropGraph("social");
```

### Add a node collection

Adding a node collection on its own to a graph adds it as an orphan collection.
If you want to use an additional node collection for graph relations, add it
by [adding a new edge definition](#add-an-edge-definition) or
[modifying an existing edge definition](#replace-an-edge-definition) instead.

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex:
    post:
      operationId: addVertexCollection
      description: |
        Adds a node collection to the set of orphan collections of the graph.
        If the collection does not exist, it is created.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteMeta
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Create
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - collection
              properties:
                collection:
                  description: |
                    The name of the node collection to add to the graph definition.
                  type: string
                options:
                  description: |
                    A JSON object to set options for creating node collections.
                  type: object
                  properties:
                    satellites:
                      description: |
                        An array of collection names that is used to create SatelliteCollections
                        for a (Disjoint) SmartGraph using SatelliteCollections.
                        Each array element must be a string and a valid collection name.
                        The collection type cannot be modified later.
                      type: array
                      items:
                        type: string
      responses:
        '201':
          description: |
            Is returned if the collection can be created and `waitForSync` is enabled
            for the `_graphs` collection, or given in the request.
            The response body contains the graph configuration that has been stored.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '202':
          description: |
            Is returned if the collection can be created and `waitForSync` is disabled
            for the `_graphs` collection, or given in the request.
            The response body contains the graph configuration that has been stored.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  graph:
                    description: |
                      The information about the newly created graph
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '400':
          description: |
            Returned if the request is in an invalid format.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 400
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to modify a graph, you need to have at least the following privileges:
            - `rw` access on the database.
            - `ro` access on every collection used within this graph.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Add a node collection called `otherNodes` to the `social` graph. It becomes an
  orphan collection because no edge definition uses it:
name: HttpGharialAddVertexCol
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/vertex";
body = {
  collection: "otherNodes"
};
var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Remove a node collection

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex/{collection}:
    delete:
      operationId: deleteVertexCollection
      description: |
        Removes a node collection from the list of the graph's
        orphan collections. It can optionally delete the collection if it is
        not used in any other graph.

        You cannot remove node collections that are used in one of the
        edge definitions of the graph. You need to modify or remove the
        edge definition first in order to fully remove a node collection from
        the graph.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the node collection.
          schema:
            type: string
        - name: dropCollection
          in: query
          required: false
          description: |
            Drop the collection in addition to removing it from the graph.
            The collection is only dropped if it is not used in other graphs.
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            Returned if the node collection was removed from the graph successfully
            and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  graph:
                    description: |
                      The information about the newly created graph
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  graph:
                    description: |
                      The information about the newly created graph
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '400':
          description: |
            Returned if the node collection is still used in an edge definition.
            In this case it cannot be removed from the graph yet, it has to be
            removed from the edge definition first.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 400
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to drop a node, you need to have at least the following privileges:
            - `rw` access on the database.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |-
  You can remove node collections that are not used in any edge definition:
name: HttpGharialRemoveVertexCollection
---
var examples = require("@arangodb/graph-examples/example-graph.js");
var g = examples.loadGraph("social");
g._addVertexCollection("otherNodes");
var url = "/_api/gharial/social/vertex/otherNodes";
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
db._drop("otherNodes");
```

```curl
---
description: |-
  You cannot remove node collections that are used in edge definitions:
name: HttpGharialRemoveVertexCollectionFailed
---
var examples = require("@arangodb/graph-examples/example-graph.js");
var g = examples.loadGraph("social");
var url = "/_api/gharial/social/vertex/male";
var response = logCurlRequest('DELETE', url);

assert(response.code === 400);

logJsonResponse(response);
examples.dropGraph("social");
```

### List edge collections

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge:
    get:
      operationId: listEdgeCollections
      description: |
        Lists all edge collections within this graph.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
      responses:
        '200':
          description: |
            Is returned if the edge definitions can be listed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - collections
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  collections:
                    description: |
                      A list of all edge collections used in the edge definitions
                      of this graph.
                    type: array
                    items:
                      type: string
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  List the edge collections of the `social` graph:
name: HttpGharialListEdge
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/edge";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
examples.dropGraph("social");
```

### Add an edge definition

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge:
    post:
      operationId: createEdgeDefinition
      description: |
        Adds an additional edge definition to the graph.

        This edge definition has to contain a `collection` and an array of
        each `from` and `to` node collections. An edge definition can only
        be added if this definition is either not used in any other graph, or
        it is used with exactly the same definition. For example, it is not
        possible to store a definition "e" from "v1" to "v2" in one graph, and
        "e" from "v2" to "v1" in another graph, but both can have "e" from
        "v1" to "v2".

        Additionally, collection creation options can be set.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteMeta
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Create
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - collection
                - from
                - to
              properties:
                collection:
                  description: |
                    The name of the edge collection to be used.
                  type: string
                from:
                  description: |
                    The node collections that edges of this relation may start from.

                    The collection name in an edge's `_from` attribute
                    (`<collection-name>/<document-key>`) needs to be one of these.
                  type: array
                  items:
                    type: string
                to:
                  description: |
                    The node collections that edges of this relation may point to.

                    The collection name in an edge's `_to` attribute
                    (`<collection-name>/<document-key>`) needs to be one of these.
                  type: array
                  items:
                    type: string
                options:
                  description: |
                    A JSON object to set options for creating collections within this
                    edge definition.
                  type: object
                  properties:
                    satellites:
                      description: |
                        An array of collection names that is used to create SatelliteCollections
                        for a (Disjoint) SmartGraph using SatelliteCollections.
                        Each array element must be a string and a valid collection name.
                        The collection type cannot be modified later.
                      type: array
                      items:
                        type: string
      responses:
        '201':
          description: |
            Returned if the definition can be added successfully and
            `waitForSync` is enabled for the `_graphs` collection.
            The response body contains the graph configuration that has been stored.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '202':
          description: |
            Returned if the definition can be added successfully and
            `waitForSync` is disabled for the `_graphs` collection.
            The response body contains the graph configuration that has been stored.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '400':
          description: |
            Returned if the edge definition can not be added.
            This can be because it is ill-formed, or if there is an
            edge definition with the same edge collection but different `from`
            and `to` node collections in any other graph.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 400
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to modify a graph, you need to have at least the following privileges:
            - `rw` access on the database.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned if no graph with this name can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Add an edge definition to the `social` graph for edges from the `female` and
  `male` collections to the `city` collection, with the edges stored in the
  `works_in` collection:
name: HttpGharialAddEdgeCol
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/edge";
body = {
  collection: "works_in",
  from: ["female", "male"],
  to: ["city"]
};
var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Replace an edge definition

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}:
    put:
      operationId: replaceEdgeDefinition
      description: |
        Change the node collections of one specific edge definition.
        This modifies all occurrences of this definition in all graphs known to your database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteMeta
          resource: "db:graph:{database-name}:{graph}"
        - action: db:WriteMeta
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Create
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Read
          resource: "db:graph:{database-name}:<graph>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:_graphs"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection used in the edge definition.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: dropCollections
          in: query
          required: false
          description: |
            Drop the edge collection in addition to removing it from the graph.
            The collection is only dropped if it is not used in other graphs.
          schema:
            type: boolean
            default: false
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - collection
                - from
                - to
              properties:
                collection:
                  description: |
                    The name of the edge collection to modify.
                  type: string
                from:
                  description: |
                    The node collections that edges of this relation may start from.

                    The collection name in an edge's `_from` attribute
                    (`<collection-name>/<document-key>`) needs to be one of these.
                  type: array
                  items:
                    type: string
                to:
                  description: |
                    The node collections that edges of this relation may point to.

                    The collection name in an edge's `_to` attribute
                    (`<collection-name>/<document-key>`) needs to be one of these.
                  type: array
                  items:
                    type: string
                options:
                  description: |
                    A JSON object to set options for modifying collections within this
                    edge definition.
                  type: object
                  properties:
                    satellites:
                      description: |
                        An array of collection names that is used to create SatelliteCollections
                        for a (Disjoint) SmartGraph using SatelliteCollections.
                        Each array element must be a string and a valid collection name.
                        The collection type cannot be modified later.
                      type: array
                      items:
                        type: string
      responses:
        '201':
          description: |
            Returned if the request was successful and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '400':
          description: |
            Returned if the new edge definition is ill-formed and cannot be used.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 400
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to drop a node, you need to have at least the following privileges:
            - `rw` access on the database.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned if no graph with this name can be found, or if no edge definition
            with this name is found in the graph.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Replace the edge definition of the `relation` edge collection to additionally
  allow nodes from the `animal` collection:
name: HttpGharialReplaceEdgeCol
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/edge/relation";
body = {
  collection: "relation",
  from: ["female", "male", "animal"],
  to: ["female", "male", "animal"]
};
var response = logCurlRequest('PUT', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Remove an edge definition

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}:
    delete:
      operationId: deleteEdgeDefinition
      description: |
        Remove one edge definition from the graph. This only removes the
        edge collection from the graph definition. The node collections of the
        edge definition become orphan collections but otherwise remain untouched
        and can still be used in your queries.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteMeta
          resource: "db:graph:{database-name}:{graph}"
        - action: db:WriteMeta
          resource: "db:collection:{database-name}:{collection}"
        - action: db:WriteData
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:graph:{database-name}:<graph>"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Drop
          resource: "db:collection:{database-name}:{collection}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection used in the edge definition.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: dropCollections
          in: query
          required: false
          description: |
            Drop the edge collection in addition to removing it from the graph.
            The collection is only dropped if it is not used in other graphs.
          schema:
            type: boolean
            default: false
      responses:
        '201':
          description: |
            Returned if the edge definition can be removed from the graph
            and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '202':
          description: |
            Returned if the edge definition can be removed from the graph and
            `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - graph
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  graph:
                    description: |
                      The information about the modified graph.
                    type: object
                    required:
                      - name
                      - edgeDefinitions
                      - orphanCollections
                      - _key
                      - _id
                      - _rev
                    properties:
                      name:
                        description: |
                          The name of the graph.
                        type: string
                      edgeDefinitions:
                        description: |
                          An array of definitions for the relations of the graph.
                        type: array
                        items:
                          description: |
                            Each relation defines the permitted source and target node collections
                            for the edges of one edge collection. An edge is only accepted if its
                            `_from` collection is listed under `from` and, at the same time, its
                            `_to` collection is listed under `to`.
                            This is only enforced if you use the interface for named graphs.
                          type: object
                          required:
                            - collection
                            - from
                            - to
                          properties:
                            collection:
                              description: |
                                The name of the edge collection the edges of this relation are stored in.
                              type: string
                            from:
                              description: |
                                The node collections that edges of this relation may start from.

                                The collection name in an edge's `_from` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                            to:
                              description: |
                                The node collections that edges of this relation may point to.

                                The collection name in an edge's `_to` attribute
                                (`<collection-name>/<document-key>`) needs to be one of these.
                              type: array
                              items:
                                type: string
                      orphanCollections:
                        description: |
                          An array of additional node collections.
                          Documents in these collections do not have edges within this graph.
                        type: array
                        items:
                          type: string
                      numberOfShards:
                        description: |
                          Number of shards created for every new collection in the graph.
                        type: integer
                      _key:
                        description: |
                          The internal document key of this graph.
                        type: string
                      _id:
                        description: |
                          The internal document identifier of this graph.
                        type: string
                      _rev:
                        description: |
                          The revision of this graph. Can be used to make sure to not override
                          concurrent modifications to this graph.
                        type: string
                      replicationFactor:
                        description: |
                          The replication factor used for every new collection in the graph.
                          For SatelliteGraphs, it is the string `"satellite"`.
                        type: integer
                      writeConcern:
                        description: |
                          The default write concern for new collections in the graph.
                          It determines how many copies of each shard are required to be
                          in sync on the different DB-Servers. If there are less than these many copies
                          in the cluster, a shard refuses to write. Writes to shards with enough
                          up-to-date copies succeed at the same time, however. The value of
                          `writeConcern` cannot be greater than `replicationFactor`.
                          For SatelliteGraphs, the `writeConcern` is automatically controlled to equal the
                          number of DB-Servers and the attribute is not available. _(cluster only)_
                        type: integer
                      isSmart:
                        description: |
                          Whether the graph is a SmartGraph (`smartGraphAttribute` is set)
                          or EnterpriseGraph (`isSmart` is `true` but `smartGraphAttribute` is not set).
                        type: boolean
                      isDisjoint:
                        description: |
                          Whether the graph is a Disjoint SmartGraph.
                        type: boolean
                      smartGraphAttribute:
                        description: |
                          Name of the sharding attribute in the SmartGraph case.
                        type: string
                      isSatellite:
                        description: |
                          Whether the graph is a SatelliteGraph.
                        type: boolean
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to drop a node, you need to have at least the following privileges:
            - `rw` access on the database.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned if no graph with this name can be found,
            or if no edge definition with this name is found in the graph.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Remove the edge definition of the `relation` edge collection, which is the
  only one of the `social` graph. The node collections remain in the graph as
  orphan collections:
name: HttpGharialEdgeDefinitionRemove
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/edge/relation";
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);

logJsonResponse(response);
db._drop("relation");
examples.dropGraph("social");
```

## Nodes

### Create a node

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex/{collection}:
    post:
      operationId: createVertex
      description: |
        Adds a node to the given collection.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the node collection the node should be inserted into.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: returnNew
          in: query
          required: false
          description: |
            Whether to additionally include the complete new document under the
            `new` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The body has to be a JSON object you want to store as a node document.
              type: object
      responses:
        '201':
          description: |
            Returned if the node can be added and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  vertex:
                    description: |
                      The internal attributes for the node.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written node document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  vertex:
                    description: |
                      The internal attributes generated while storing the node.
                      Does not include any attribute given in request body.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written node document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to insert nodes into the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            The graph cannot be found or the collection is not part of the graph.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Create a node in the `male` collection of the `social` graph:
name: HttpGharialAddVertex
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/vertex/male";
body = {
  name: "Francis"
}
var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Get a node

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex/{collection}/{vertex}:
    get:
      operationId: getVertex
      description: |
        Gets a node from the given collection.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the node collection the node belongs to.
          schema:
            type: string
        - name: vertex
          in: path
          required: true
          description: |
            The `_key` attribute of the node.
          schema:
            type: string
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is returned if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: If-None-Match
          in: header
          required: false
          description: |
            If you provide an `If-None-Match` header, it must contain exactly one ETag.
            The document is returned if it has a different revision as the given ETag.
            Otherwise, an error with HTTP status code 304 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the node can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  vertex:
                    description: |
                      The complete node.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '304':
          description: |
            The `If-None-Match` header has been specified and the currently
            stored node still has this revision value. There was no update since
            the last time the node was fetched by the caller.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 304
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to update nodes in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `ro` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The node does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Get a node from the `female` collection of the `social` graph:
name: HttpGharialGetVertex
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/vertex/female/alice";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
examples.dropGraph("social");
```

### Update a node

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex/{collection}/{vertex}:
    patch:
      operationId: updateVertex
      description: |
        Updates the data of the specific node in the collection.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the node collection the node belongs to.
          schema:
            type: string
        - name: vertex
          in: path
          required: true
          description: |
            The `_key` attribute of the node.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: keepNull
          in: query
          required: false
          description: |
            Define if values set to `null` should be stored.
            By default (`true`), the given documents attribute(s) are set to `null`.
            If this parameter is set to `false`, top-level attribute and sub-attributes with
            a `null` value in the request are removed from the document (but not attributes
            of objects that are nested inside of arrays).
          schema:
            type: boolean
            default: true
        - name: returnOld
          in: query
          required: false
          description: |
            Whether to additionally include the complete previous document under the
            `old` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: returnNew
          in: query
          required: false
          description: |
            Whether to additionally include the complete new document under the
            `new` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is updated if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The body has to be a JSON object containing exactly the attributes
                that should be overwritten. All other attributes remain unchanged.
              type: object
      responses:
        '200':
          description: |
            Returned if the node can be updated, and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  vertex:
                    description: |
                      The internal attributes for the node.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written node document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten node document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful, and `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  vertex:
                    description: |
                      The internal attributes for the node.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written node document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten node document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to update nodes in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The node to update does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Add an `age` attribute to a node in the `female` collection and keep the
  existing attributes:
name: HttpGharialModifyVertex
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
body = {
  age: 26
}
var url = "/_api/gharial/social/vertex/female/alice";
var response = logCurlRequest('PATCH', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Replace a node

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex/{collection}/{vertex}:
    put:
      operationId: replaceVertex
      description: |
        Replaces the data of a node in the collection.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the node collection the node belongs to.
          schema:
            type: string
        - name: vertex
          in: path
          required: true
          description: |
            The `_key` attribute of the node.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: keepNull
          in: query
          required: false
          description: |
            Define if values set to `null` should be stored.
            By default (`true`), the given documents attribute(s) are set to `null`.
            If this parameter is set to `false`, top-level attribute and sub-attributes with
            a `null` value in the request are removed from the document (but not attributes
            of objects that are nested inside of arrays).
          schema:
            type: boolean
            default: true
        - name: returnOld
          in: query
          required: false
          description: |
            Whether to additionally include the complete previous document under the
            `old` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: returnNew
          in: query
          required: false
          description: |
            Whether to additionally include the complete new document under the
            `new` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is replaced if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The body has to be a JSON object you want to replace the existing
                node document with.
              type: object
      responses:
        '200':
          description: |
            Returned if the node can be replaced, and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  vertex:
                    description: |
                      The internal attributes for the node.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written node document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten node document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the node can be replaced, and `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - vertex
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  vertex:
                    description: |
                      The internal attributes for the node.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written node document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten node document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to replace nodes in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The node to replace does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Replace all attributes of a node in the `female` collection:
name: HttpGharialReplaceVertex
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
body = {
  name: "Alice Cooper",
  age: 26
}
var url = "/_api/gharial/social/vertex/female/alice";
var response = logCurlRequest('PUT', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Remove a node

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/vertex/{collection}/{vertex}:
    delete:
      operationId: deleteVertex
      description: |
        Removes a node from a collection of the named graph. Additionally removes all
        incoming and outgoing edges of the node.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:WriteData
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
          if: on a single server
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the node collection the node belongs to.
          schema:
            type: string
        - name: vertex
          in: path
          required: true
          description: |
            The `_key` attribute of the node.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: returnOld
          in: query
          required: false
          description: |
            Whether to additionally include the complete previous document under the
            `old` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is deleted if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the node can be removed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - removed
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  removed:
                    description: |
                      Is set to true if the remove was successful.
                    type: boolean
                  old:
                    description: |
                      The complete deleted node document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - removed
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  removed:
                    description: |
                      Is set to true if the remove was successful.
                    type: boolean
                  old:
                    description: |
                      The complete deleted node document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to delete nodes in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The node to remove does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Remove a node from the `female` collection of the `social` graph:
name: HttpGharialDeleteVertex
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/vertex/female/alice";
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

## Edges

### Create an edge

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}:
    post:
      operationId: createEdge
      description: |
        Creates a new edge in the specified collection.
        Within the body the edge has to contain a `_from` and `_to` value referencing to valid nodes in the graph.
        Furthermore, the edge has to be valid according to the edge definitions.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection the edge belongs to.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: returnNew
          in: query
          required: false
          description: |
            Whether to additionally include the complete new document under the
            `new` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The body has to be a JSON object you want to store as an edge document.
              type: object
              required:
                - _from
                - _to
              properties:
                _from:
                  description: |
                    The source node of this edge. Has to be valid within
                    the used edge definition.
                  type: string
                _to:
                  description: |
                    The target node of this edge. Has to be valid within
                    the used edge definition.
                  type: string
      responses:
        '201':
          description: |
            Returned if the edge can be created and `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  edge:
                    description: |
                      The internal attributes for the edge.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written edge document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  edge:
                    description: |
                      The internal attributes for the edge.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written edge document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '400':
          description: |
            Returned if the input document is invalid.
            This can for instance be the case if the `_from` or `_to` attribute is missing
            or malformed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 400
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to insert edges into the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in any of the following cases:
            - The graph cannot be found.
            - The edge collection is not part of the graph.
            - The node collection referenced in the `_from` or `_to` attribute is not part of the graph.
            - The node collection is part of the graph, but does not exist.
            - `_from` or `_to` node does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Create an edge between two nodes in the `relation` collection of the `social`
  graph:
name: HttpGharialAddEdge
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var url = "/_api/gharial/social/edge/relation";
body = {
  type: "friend",
  _from: "female/alice",
  _to: "female/diana"
};
var response = logCurlRequest('POST', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Get an edge

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}/{edge}:
    get:
      operationId: getEdge
      description: |
        Gets an edge from the given collection.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection the edge belongs to.
          schema:
            type: string
        - name: edge
          in: path
          required: true
          description: |
            The `_key` attribute of the edge.
          schema:
            type: string
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is returned if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: If-None-Match
          in: header
          required: false
          description: |
            If you provide an `If-None-Match` header, it must contain exactly one ETag.
            The document is returned if it has a different revision as the given ETag.
            Otherwise, an error with HTTP status code 304 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the edge can be found.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  edge:
                    description: |
                      The complete edge.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '304':
          description: |
            The `If-None-Match` header has been specified and the currently
            stored edge still has this revision value. There was no update since
            the last time the edge was fetched by the caller.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 304
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to update nodes in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `ro` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The edge does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Get an edge from the `relation` collection of the `social` graph:
name: HttpGharialGetEdge
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var any = require("@arangodb").db.relation.any();
var url = "/_api/gharial/social/edge/relation/" + any._key;
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
examples.dropGraph("social");
```

### Update an edge

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}/{edge}:
    patch:
      operationId: updateEdge
      description: |
        Partially modify the data of the specific edge in the collection.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection the edge belongs to.
          schema:
            type: string
        - name: edge
          in: path
          required: true
          description: |
            The `_key` attribute of the node.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: keepNull
          in: query
          required: false
          description: |
            Define if values set to `null` should be stored.
            By default (`true`), the given documents attribute(s) are set to `null`.
            If this parameter is set to `false`, top-level attribute and sub-attributes with
            a `null` value in the request are removed from the document (but not attributes
            of objects that are nested inside of arrays).
          schema:
            type: boolean
            default: true
        - name: returnOld
          in: query
          required: false
          description: |
            Whether to additionally include the complete previous document under the
            `old` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: returnNew
          in: query
          required: false
          description: |
            Whether to additionally include the complete new document under the
            `new` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is updated if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The body has to be a JSON object containing exactly the attributes
                that should be overwritten. All other attributes remain unchanged.
              type: object
      responses:
        '200':
          description: |
            Returned if the edge can be updated, and `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  edge:
                    description: |
                      The internal attributes for the edge.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written edge document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten edge document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  edge:
                    description: |
                      The internal attributes for the edge.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written edge document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten edge document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to update edges in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The edge to update does not exist.
            - Either `_from` or `_to` node does not exist (if updated).

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Add a `since` attribute to an edge in the `relation` collection and keep the
  existing attributes:
name: HttpGharialPatchEdge
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var any = require("@arangodb").db.relation.any();
var url = "/_api/gharial/social/edge/relation/" + any._key;
body = {
  since: "01.01.2001"
}
var response = logCurlRequest('PATCH', url, body);
assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Replace an edge

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}/{edge}:
    put:
      operationId: replaceEdge
      description: |
        Replaces the data of an edge in the collection.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection the edge belongs to.
          schema:
            type: string
        - name: edge
          in: path
          required: true
          description: |
            The `_key` attribute of the node.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: keepNull
          in: query
          required: false
          description: |
            Define if values set to `null` should be stored.
            By default (`true`), the given documents attribute(s) are set to `null`.
            If this parameter is set to `false`, top-level attribute and sub-attributes with
            a `null` value in the request are removed from the document (but not attributes
            of objects that are nested inside of arrays).
          schema:
            type: boolean
            default: true
        - name: returnOld
          in: query
          required: false
          description: |
            Whether to additionally include the complete previous document under the
            `old` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: returnNew
          in: query
          required: false
          description: |
            Whether to additionally include the complete new document under the
            `new` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is replaced if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The body has to be a JSON object you want to replace an existing
                edge document with.
              type: object
              required:
                - _from
                - _to
              properties:
                _from:
                  description: |
                    The source node of this edge. Has to be valid within
                    the used edge definition.
                  type: string
                _to:
                  description: |
                    The target node of this edge. Has to be valid within
                    the used edge definition.
                  type: string
      responses:
        '201':
          description: |
            Returned if the request was successful but `waitForSync` is `true`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 201
                  edge:
                    description: |
                      The internal attributes for the edge
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written edge document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten edge document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - edge
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  edge:
                    description: |
                      The internal attributes for the edge
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  new:
                    description: |
                      The complete newly written edge document.
                      Includes all written attributes in the request body
                      and all internal attributes generated by ArangoDB.
                      Only present if `returnNew` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
                  old:
                    description: |
                      The complete overwritten edge document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to replace edges in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The edge to replace does not exist.
            - Either `_from` or `_to` node does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Replace all attributes of an edge in the `relation` collection, including the
  nodes it connects:
name: HttpGharialPutEdge
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var any = require("@arangodb").db.relation.any();
var url = "/_api/gharial/social/edge/relation/" + any._key;
body = {
  type: "divorced",
  _from: "female/alice",
  _to: "male/bob"
}
var response = logCurlRequest('PUT', url, body);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```

### Remove an edge

```openapi
paths:
  /_db/{database-name}/_api/gharial/{graph}/edge/{collection}/{edge}:
    delete:
      operationId: deleteEdge
      description: |
        Removes an edge from an edge collection of the named graph. Any other edges
        that directly reference this edge like a node are removed, too.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:graph:{database-name}:{graph}"
        - action: db:Read
          resource: "db:collection:{database-name}:_graphs"
        - action: db:WriteData
          resource: "db:collection:{database-name}:{collection}"
        - action: db:Read
          resource: "db:collection:{database-name}:{collection}"
          if: on a single server
      parameters:
        # Purposefully undocumented:
        #   rev (use If-Match header)
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: graph
          in: path
          required: true
          description: |
            The name of the graph.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the edge collection the edge belongs to.
          schema:
            type: string
        - name: edge
          in: path
          required: true
          description: |
            The `_key` attribute of the edge.
          schema:
            type: string
        - name: waitForSync
          in: query
          required: false
          description: |
            Define if the request should wait until synced to disk.
          schema:
            type: boolean
        - name: returnOld
          in: query
          required: false
          description: |
            Whether to additionally include the complete previous document under the
            `old` attribute in the result.
          schema:
            type: boolean
            default: false
        - name: If-Match
          in: header
          required: false
          description: |
            If you provide an `If-Match` header, it must contain exactly one ETag.
            The document is deleted if it has the same revision as the given ETag.
            Otherwise, an error with HTTP status code 412 is returned.
          schema:
            type: string
        - name: x-arango-trx-id
          in: header
          required: false
          description: |
            To make this operation a part of a Stream Transaction, set this header to the
            transaction ID returned by the `POST /_api/transaction/begin` call.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the edge can be removed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - removed
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  removed:
                    description: |
                      Is set to true if the remove was successful.
                    type: boolean
                  old:
                    description: |
                      The complete deleted edge document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '202':
          description: |
            Returned if the request was successful but `waitForSync` is `false`.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - removed
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred.
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 202
                  removed:
                    description: |
                      Is set to true if the remove was successful.
                    type: boolean
                  old:
                    description: |
                      The complete deleted edge document.
                      Includes all attributes stored before this operation.
                      Only present if `returnOld` is `true`.
                    type: object
                    required:
                      - _id
                      - _key
                      - _rev
                      - _from
                      - _to
                    properties:
                      _id:
                        description: |
                          The _id value of the stored data.
                        type: string
                      _key:
                        description: |
                          The _key value of the stored data.
                        type: string
                      _rev:
                        description: |
                          The _rev value of the stored data.
                        type: string
                      _from:
                        description: |
                          The _from value of the stored data.
                        type: string
                      _to:
                        description: |
                          The _to value of the stored data.
                        type: string
        '403':
          description: |
            Returned if your user has insufficient rights.
            In order to delete nodes in the graph, you need to have at least the following privileges:
            - `ro` access on the database.
            - `rw` access on the given collection.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 403
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '404':
          description: |
            Returned in the following cases:
            - The graph cannot be found.
            - The collection is not part of the graph.
            - The edge to remove does not exist.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '410':
          description: |
            This error occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 410
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '412':
          description: |
            The `If-Match` header has been specified but the stored document's
            revision is different.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - errorNum
                  - errorMessage
                properties:
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 412
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Graphs
```

```curl
---
description: |
  Remove an edge from the `relation` collection of the `social` graph:
name: HttpGharialDeleteEdge
---
var examples = require("@arangodb/graph-examples/example-graph.js");
examples.loadGraph("social");
var any = require("@arangodb").db.relation.any();
var url = "/_api/gharial/social/edge/relation/" + any._key;
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);

logJsonResponse(response);
examples.dropGraph("social");
```
