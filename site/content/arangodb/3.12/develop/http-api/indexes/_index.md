---
title: Index HTTP API
menuTitle: Indexes
weight: 55
description: >-
  The HTTP interface for indexes lets you create, delete, and list indexes
# Undocumented on purpose:
#   POST /_api/index/sync-caches  (internal)
---
## Addresses of indexes

All indexes in ArangoDB have a unique identifier. It identifies an
index within a collection and is managed by ArangoDB. The full identifier
is prefixed with a collection name and a forward slash (`/`) to identify an
index within a database.

```
http://server:port/_db/<database-name>/_api/index/<collection-name>/<index-identifier>
```

For example, assume ArangoDB runs locally, the full index identifier is
`demo/63563528`, and it is in the `mydb` database. The URL of that index is the
following:

```
http://localhost:8529/_db/mydb/_api/index/demo/63563528
```

{{< info >}}
In a cluster, API version 1 checks whether the user account you authenticate
with has at least `ro` access to the collection before it looks the collection up. If it
doesn't, all index endpoints report the collection as not found (HTTP `404`,
error code `1203`) instead of revealing that it exists. API version 0 performs
no such check, and lets any authenticated user with database access list and
read the indexes of the collection.

This only applies to Coordinators. On single servers, both API versions reject
the request with HTTP `403` in this case.
{{< /info >}}

## List all indexes of a collection

```openapi
paths:
  /_db/{database-name}/_api/index:
    get:
      operationId: listIndexes
      description: |
        Returns an object with an `indexes` attribute containing an array of all
        index descriptions for the given collection. The same information is also
        available in the `identifiers` attribute as an object with the index identifiers
        as object keys.

        The user account you authenticate with needs at least `ro` access to
        the collection. In cluster deployments, Coordinators didn't check
        this access level for all requests up to v3.12.12.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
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
        - name: collection
          in: query
          required: true
          description: |
            The collection name.
          schema:
            type: string
        - name: withStats
          in: query
          required: false
          description: |
            Whether to include figures and estimates in the result.
          schema:
            type: boolean
            default: false
        - name: withHidden
          in: query
          required: false
          description: |
            Whether to include hidden indexes in the result. Internal indexes
            (such as `arangosearch`) and ones that are currently built in the
            background are hidden.

            From v3.12.10 onward, this option additionally makes vector indexes
            report a `shards` attribute with the per-shard `trainingState`,
            `error`, and `resolvedNLists`. See
            [Check the number of centroids of a trained index](../../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#check-the-number-of-centroids-of-a-trained-index).
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            returns a JSON object containing a list of indexes on that collection.
        '403':
          description: |
            The user account you authenticate with has the `none` access level
            for the collection.
      tags:
        - Indexes
```

**Examples**

```curl
---
description: |-
  Return information about all indexes
name: RestIndexAllIndexes
---
var cn = "products";
db._drop(cn);
db._create(cn);
db[cn].ensureIndex({ type: "persistent", fields: ["name"] });
db[cn].ensureIndex({ type: "persistent", fields: ["price"], sparse: true });

var url = "/_api/index?collection=" + cn;

var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

## Get an index

```openapi
paths:
  /_db/{database-name}/_api/index/{index-id}:
    get:
      operationId: getIndex
      description: |
        The result is an object describing the index. It has at least the following
        attributes:

        - `id`: the identifier of the index

        - `type`: the index type

        All other attributes are type-dependent. For example, some indexes provide
        `unique` or `sparse` flags, whereas others don't. Some indexes also provide
        a selectivity estimate in the `selectivityEstimate` attribute of the result.

        The user account you authenticate with needs at least `ro` access to
        the collection. In cluster deployments, Coordinators didn't check
        this access level for all requests up to v3.12.12.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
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
        - name: index-id
          in: path
          required: true
          description: |
            The index identifier.
          schema:
            type: string
      responses:
        '200':
          description: |
            If the index exists, then a *HTTP 200* is returned.
        '403':
          description: |
            The user account you authenticate with has the `none` access level
            for the collection.
        '404':
          description: |
            If the index does not exist, then a *HTTP 404*
            is returned.
      tags:
        - Indexes
```

**Examples**

```curl
---
description: ''
name: RestIndexPrimaryIndex
---
var cn = "products";
db._drop(cn);
db._create(cn);

var url = "/_api/index/" + cn + "/0";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

## Create an index

```openapi
paths:
  /_db/{database-name}/_api/index:
    post:
      operationId: createIndex
      description: |
        Creates a new index in the collection `collection`. Expects
        an object containing the index details.

        The type of the index to be created must specified in the **type**
        attribute of the index details. Depending on the index type, additional
        other attributes may need to specified in the request in order to create
        the index.

        Indexes require the to be indexed attribute(s) in the **fields** attribute
        of the index details. Depending on the index type, a single attribute or
        multiple attributes can be indexed. In the latter case, an array of
        strings is expected.

        The `.` character denotes sub-attributes in attribute paths. Attributes with
        literal `.` in their name cannot be indexed. Attributes with the name `_id`
        cannot be indexed either, neither as a top-level attribute nor as a sub-attribute.

        Optionally, an index name may be specified as a string in the **name** attribute.
        Index names have the same restrictions as collection names. If no value is
        specified, one will be auto-generated.

        Persistent indexes (including vertex-centric indexes) can be created as unique
        or non-unique variants. Uniqueness can be controlled by specifying the
        **unique** option for the index definition. Setting it to `true` creates a
        unique index. Setting it to `false` or omitting the `unique` attribute creates a
        non-unique index.

        {{</* info */>}}
        Unique indexes on non-shard keys are not supported in cluster deployments.
        {{</* /info */>}}

        Persistent indexes can optionally be created in a sparse
        variant. A sparse index will be created if the **sparse** attribute in
        the index details is set to `true`. Sparse indexes do not index documents
        for which any of the index attributes is either not set or is `null`.

        The optional **deduplicate** attribute is supported by persistent array indexes.
        It controls whether inserting duplicate index values
        from the same document into a unique array index will lead to a unique constraint
        error or not. The default value is `true`, so only a single instance of each
        non-unique index value will be inserted into the index per document. Trying to
        insert a value into the index that already exists in the index always fails,
        regardless of the value of this attribute.

        The optional **estimates** attribute is supported by `persistent`, `mdi`, and
        `mdi-prefixed` indexes. This attribute controls whether index selectivity estimates are
        maintained for the index. Not maintaining index selectivity estimates can have
        a slightly positive impact on write performance.
        The downside of turning off index selectivity estimates will be that
        the query optimizer will not be able to determine the usefulness of different
        competing indexes in AQL queries when there are multiple candidate indexes to
        choose from.
        The `estimates` attribute is optional and defaults to `true` if not set. It will
        have no effect on indexes other than persistent indexes.

        The optional attribute **cacheEnabled** is supported by indexes of type
        `persistent`. This attribute controls whether an extra in-memory hash cache is
        created for the index. The hash cache can be used to speed up index lookups.
        The cache can only be used for queries that look up all index attributes via
        an equality lookup (`==`). The hash cache cannot be used for range scans,
        partial lookups or sorting.
        The cache will be populated lazily upon reading data from the index. Writing data
        into the collection or updating existing data will invalidate entries in the
        cache. The cache may have a negative effect on performance in case index values
        are updated more often than they are read.
        The maximum size of cache entries that can be stored is currently 4 MB, i.e.
        the cumulated size of all index entries for any index lookup value must be
        less than 4 MB. This limitation is there to avoid storing the index entries
        of "super nodes" in the cache.
        `cacheEnabled` defaults to `false` and should only be used for indexes that
        are known to benefit from an extra layer of caching.

        The optional attribute **inBackground** can be set to `true` to keep the
        collection/shards available for write operations by not using an exclusive
        write lock for the duration of the index creation.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteMeta
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:<collection>"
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
        - name: collection
          in: query
          required: true
          description: |
            The collection name.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The options for the index. The available attributes depend on the index type.
              type: object
      responses:
        '200':
          description: |
            If the index already exists, then an *HTTP 200* is returned.
        '201':
          description: |
            If the index does not already exist and could be created, then an *HTTP 201*
            is returned.
        '400':
          description: |
            If an invalid index description is posted or attributes are used that the
            target index will not support, then an *HTTP 400* is returned.
        '404':
          description: |
            If `collection` is unknown, then an *HTTP 404* is returned.
      tags:
        - Indexes
```

## Delete an index

```openapi
paths:
  /_db/{database-name}/_api/index/{index-id}:
    delete:
      operationId: deleteIndex
      description: |
        Deletes an index with `index-id`.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Read
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteMeta
          resource: "db:database:{database-name}"
        - action: db:WriteMeta
          resource: "db:collection:{database-name}:<collection>"
        - action: db:WriteData
          resource: "db:collection:{database-name}:<collection>"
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
        - name: index-id
          in: path
          required: true
          description: |
            The index id.
          schema:
            type: string
      responses:
        '200':
          description: |
            If the index could be deleted, then an *HTTP 200* is
            returned.
        '404':
          description: |
            If the `index-id` is unknown, then an *HTTP 404* is returned.
      tags:
        - Indexes
```

**Examples**

```curl
---
description: ''
name: RestIndexDeleteUniquePersistent
---
var cn = "products";
db._drop(cn);
db._create(cn);

var url = "/_api/index/" + db.products.ensureIndex({ type: "persistent", fields: ["a", "b"] }).id;

var response = logCurlRequest('DELETE', url);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```
