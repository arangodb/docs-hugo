---
title: API Changes in ArangoDB 4.x
menuTitle: API changes in 4.x
weight: 20
description: >-
  A summary of the changes to the HTTP API and other interfaces that are relevant
  for developers, like maintainers of drivers and integrations for ArangoDB
---
## HTTP API

### API versioning

The HTTP API has a version of its own that is independent of the ArangoDB
version. Breaking changes are only made in a new major API version, so that
you can upgrade the server without breaking your client code as long as the
server serves the API version you use. See
[HTTP API versioning](../../develop/http-api/api-versioning.md) for details.

ArangoDB 4.x serves the major API version `v1`. It is the default API version,
so you can call the endpoints with or without the `/_arango/v1` prefix,
like `/_arango/v1/_db/mydb/_api/collection` or `/_db/mydb/_api/collection`.
The `v1` API is the same as the `v0` API of ArangoDB 3.12 (and earlier versions),
except for the changes described in this section.

The following API version features are new or changed compared to ArangoDB 3.12:

- The legacy API version `v0` is not supported anymore. Requests with the
  `/_arango/v0` prefix fail with an HTTP `404 Not Found` error. Requests without
  a prefix now use `v1` instead of `v0`.

- API versions are identified by strings of the form `vMAJOR.MINOR-BRANCH`,
  like `v1.0-4`. `MINOR` is the minor API version that increases with
  compatible additions, and `BRANCH` is the major version of the ArangoDB
  release line (`4` for ArangoDB 4.x).

  The `apiVersions` and `deprecatedApiVersions` attributes returned by the
  `GET /_api/version` endpoint use this format, like `["v1.0-4"]`.
  The `requestedApiVersion` attribute still only contains the major API
  version, like `"v1"`.

- You can set the new `x-arango-api-version` HTTP header in requests to the
  API version your client code is written for, like `v1.0-4`. The server
  rejects the request with an HTTP `400 Bad Request` error and the new error
  number `602` (`ERROR_HTTP_API_VERSION_MISMATCH`) if it cannot serve this
  API version, for example, because the requested minor version is higher
  than the one the server supports.

  Responses include the `x-arango-api-version` header with the API version
  that the server used for the request, like `v1.0-4`, or `experimental` for
  the experimental API.

- The experimental endpoints are available via the `/_arango/experimental`
  prefix and the OpenAPI description of each API version via
  `/_arango/{api-version}/openapi.json`, as in ArangoDB 3.12.

### Behavior changes

#### `fulltext` indexes removed

You can no longer create indexes of type `fulltext` via the `POST /_api/index`
endpoint.

Existing `fulltext` indexes are automatically dropped when upgrading to v4.0.0
or later. Therefore, endpoints like `GET /_api/index` and `GET /_api/index/{index-id}`
can no longer include respectively return information about `fulltext` indexes.

The `replace-function-with-index` AQL optimizer rule has been removed as well,
because it was only needed for the `fulltext` index usage.

Furthermore, the error code `ERROR_QUERY_FULLTEXT_INDEX_MISSING` with number
`1571` has been removed.

#### `hash` and `skiplist` index type aliases removed

ArangoDB supported `hash` and `skiplist` as aliases for the `persistent`
index type. These aliases have now been removed. Affected endpoints:

- `POST /_api/index`: Attempting to create a `hash` or `skiplist` index now
  raises an error.
- `GET /_api/engine`: The aliases are no longer listed in the `supports.indexes`
  and `supports.aliases.indexes` arrays.

#### `geo1` and `geo2` index types rejected

Attempting to create an index of the legacy `geo1` or `geo2` type via the
`POST /_api/index` endpoint now fails with an HTTP `400 Bad Request` error and
the error number `10` (`ERROR_BAD_PARAMETER`). Use the `geo` index type instead.

#### Unsupported HTTP methods disallowed

The following endpoints could previously be called using any HTTP method of
`HEAD`, `GET`, `POST`, `PATCH`, `PUT`, `DELETE`:

 - `/_api/version`
 - `/_admin/time`
 - `/_admin/status`
 - `/_admin/support-info`
 
The HTTP method is now checked and only `GET` requests are allowed for these
endpoints. Only the `GET` variants were documented.

#### `overwrite` option removed from document API

The `POST /_api/document/{collection}` endpoint for creating a single document
or multiple documents no longer supports the `overwrite` query parameter.
If you want to replace existing documents that have the same document keys,
specify how to resolve collisions with the `overwriteMode` query parameter.
You can set `overwriteMode` to `"replace"` to achieve the same as formerly
setting `overwrite` to `true`.

#### `minReplicationFactor` removed from collections

The deprecated alias for `writeConcern` has been removed. You can no longer set
the write concern using `minReplicationFactor` for collections and collections
also don't report this attribute anymore. Use `writeConcern` instead.

#### Stricter validation when creating collections

The `POST /_api/collection` endpoint now validates the request body strictly.
Unknown attributes and attributes with a wrong data type are rejected with
an HTTP `400 Bad Request` error and the error number `10`
(`ERROR_BAD_PARAMETER`), for example:

```json
{
  "code": 400,
  "error": true,
  "errorMessage": "Found unexpected attribute 'foo'",
  "errorNum": 10
}
```

The following is also rejected with an HTTP `400 Bad Request` error:

- `null` as the value of attributes like `waitForSync`, `numberOfShards`,
  `distributeShardsLike`, `replicationFactor`, and `keyOptions`
- A `type` given as a string or as an unknown number
- A `replicationFactor` of `0` (use `"satellite"` instead)
- Cluster attributes that were ignored before, such as a `numberOfShards` that
  differs from the collection referenced by `distributeShardsLike`, or a
  `writeConcern` higher than the `replicationFactor` on a single server

Previously, such requests were accepted.

#### Collection statuses removed

Collections used to have different states like being loaded or unloaded.
This was relevant for the MMFiles storage engine that held the data in memory.
RocksDB doesn't have or need such statuses and the endpoints to load or unload
collections have no effect on it.

The `status` and `statusString` attributes have now been removed from responses
of the collections API (`/_api/collection*` endpoints).

#### Version API

The `GET /_api/version` endpoint no longer includes the `mode` sub-attribute
under `details` when requesting the detailed version information. This is
due to the removal of the emergency console (`arangod --console`) and the
V8 JavaScript engine in general from the server-side.

The `version` attribute is now always included in the response. Previously, it
was omitted for user accounts without administrative access if the
`--server.harden` startup option was enabled.

The `details` object has two new attributes about the vector search library:

- `faiss-simd-level` (string): The level of SIMD instructions that FAISS uses,
  like `AVX2`, `AVX512`, or `ARM_NEON`.
- `faiss-simd-dynamic-dispatch` (string): Whether FAISS selects the SIMD level
  at runtime based on the CPU capabilities (`"true"`) or uses the level it was
  compiled for (`"false"`).

#### Status API

The `GET /_admin/status` endpoint no longer includes the following attributes
due to the removal of Foxx microservices, the emergency console
(`arangod --console`), and the V8 JavaScript engine in general from the
server-side:

- `mode`
- `operationMode`
- `foxxApi`

Moreover, the following deprecated sub-attribute has been removed from the endpoint:
- `serverInfo.writeOpsEnabled`

#### Metrics API

The following metrics have been removed from the `GET /_admin/metrics` endpoint
due to feature removals:

- `arangodb_request_statistics_memory_usage`
- `arangodb_connection_statistics_memory_usage`
- `arangodb_v8_context_alive`
- `arangodb_v8_context_busy`
- `arangodb_v8_context_created_total`
- `arangodb_v8_context_creation_time_msec_total`
- `arangodb_v8_context_destroyed_total`
- `arangodb_v8_context_dirty`
- `arangodb_v8_context_enter_failures_total`
- `arangodb_v8_context_entered_total`
- `arangodb_v8_context_exited_total`
- `arangodb_v8_context_free`
- `arangodb_v8_context_max`
- `arangodb_v8_context_min`

#### Log API

The `bench`, `security`, and `statistics` log topics have been removed.

The `/_admin/log/level` endpoints no longer include these log topics in
responses and attempts to set the log levels for these topics are ignored.

#### Optimizer rule changes

An `upgrade-scatter-to-distribute` rule has been added.

A `smart-join-smart-edge` rule has been added.

The affected endpoints are `POST /_api/cursor`, `POST /_api/explain`, and
`GET /_api/query/rules`.

#### Collections and Views cannot be referenced by ID

Referencing a collection by its internal `id` instead of its name is no longer
supported:

- In endpoint paths like `/_api/collection/357` or `/_api/document/357/docKey`,
  requests fail with an HTTP `400 Bad Request` error and the error number
  `400` (`ERROR_HTTP_BAD_PARAMETER`).
- In the `collection` query parameter of the `/_api/index` endpoints, like
  `/_api/index?collection=357`, requests fail with an HTTP `400 Bad Request`
  error and the error number `10` (`ERROR_BAD_PARAMETER`).

Modifying, renaming, or dropping a View by its internal `id`, like
`DELETE /_api/view/468`, is no longer supported either. Such requests fail
with an HTTP `403 Forbidden` error and the error number `11`
(`ERROR_FORBIDDEN`).

Reference the data sources by their names instead, like
`/_api/collection/coll` or `/_api/view/myView`.

#### New error codes

The following error codes have been added:

- `1564` (`ERROR_QUERY_OBJECT_EXPECTED`): Raised as a warning if the operand of
  the [object spread syntax](../../aql/operators.md#object-spread-syntax) in AQL
  is not an object, like `{ ...42 }`.
- `1596` (`ERROR_QUERY_MATCH_EXCLUDED_ATTRIBUTE`): Raised as a warning if a
  query accesses an attribute that a projection of the experimental
  [`MATCH` operation](../../aql/high-level-operations/match.md) excludes.

#### Collection name required in document API paths

The document API endpoints for creating, replacing, and updating documents
no longer accept the collection name in a `collection` query parameter, which
was an undocumented legacy form. Specify the collection name in the path
instead, like `POST /_api/document/{collection}`:

- `POST /_api/document?collection={collection}` fails with an HTTP
  `400 Bad Request` error and the error number `1204`
  (`ERROR_ARANGO_COLLECTION_PARAMETER_MISSING`).
- `PUT /_api/document?collection={collection}` and
  `PATCH /_api/document?collection={collection}` fail with an HTTP
  `400 Bad Request` error and the error number `400`
  (`ERROR_HTTP_BAD_PARAMETER`).

#### SmartGraph edge collections require `distributeShardsLike`

Creating an edge collection with `isSmart` set to `true` via the
`POST /_api/collection` endpoint now requires the `distributeShardsLike`
attribute to be set to the name of a SmartGraph node collection. Otherwise,
the request fails with an HTTP `400 Bad Request` error and the error number
`10` (`ERROR_BAD_PARAMETER`).

This doesn't affect the creation of SmartGraphs and their collections via the
[Graph API](../../develop/http-api/graphs/named-graphs.md) (`/_api/gharial`).

### Privilege changes

#### Error responses for denied access

The HTTP status codes and error numbers of some error responses for
insufficient permissions have changed. This applies to both the classic
authorization system and Role-Based Access Control (RBAC).

- If the user account you authenticate with has no access to the database you
  specify in the URL (`/_db/{database-name}/...`), requests now fail with an
  HTTP `403 Forbidden` error instead of an HTTP `401 Unauthorized` error.
  The error number remains `ERROR_FORBIDDEN` (`11`) but the error message
  is different and more detailed. For example:

  ```json
  {
    "code": 403,
    "error": true,
    "errorMessage": "Failed to use database 'db2' with access level 'read'. Request requires database authentication level 'ro' but it has only level 'none'.",
    "errorNum": 11
  }
  ```

  An HTTP `401 Unauthorized` error now only indicates a problem with the
  authentication, for example, wrong credentials, an inactive user account,
  or a database that doesn't exist if the user account has no default access
  to it (so that it isn't revealed whether the database exists).

  Endpoints that don't require access to the specified database are not
  affected, like the [User Management API](../../develop/http-api/users.md)
  for your own user account and the
  [`GET /_api/database/user` endpoint](../../develop/http-api/databases.md#list-the-accessible-databases).

- If a request requires administrative permissions or you try to read the
  data of another user account but you lack the permission, the request still
  fails with an HTTP `403 Forbidden` error, but the error number is now
  `ERROR_FORBIDDEN` (`11`) instead of `ERROR_HTTP_FORBIDDEN` (`403`).
  With the classic authorization system, these operations require `rw` access
  to the `_system` database. Examples are listing all users with
  `GET /_api/user` and fetching another user's data or access levels with
  `GET /_api/user/{user}` and `GET /_api/user/{user}/database`.

  Requests to endpoints that require a superuser JWT still report the error
  number `ERROR_HTTP_FORBIDDEN` (`403`) if you authenticate with user credentials.

- Creating a graph with insufficient permissions via `POST /_api/gharial`
  now reports the error number `ERROR_FORBIDDEN` (`11`) instead of
  `ERROR_ARANGO_READ_ONLY` (`1004`).

- Dropping a collection that you only have `ro` access to now reports the
  error number `ERROR_ARANGO_READ_ONLY` (`1004`) instead of
  `ERROR_FORBIDDEN` (`11`).

#### Query results cache permissions

Clearing the AQL query results cache with `DELETE /_api/query-cache` and
changing its configuration with `PUT /_api/query-cache/properties` now requires
`rw` access to the `_system` database instead of `ro` access. Lacking this
permission results in an HTTP `403 Forbidden` error.

Moreover, you can only change the configuration from within the `_system`
database, like `PUT /_db/_system/_api/query-cache/properties`. In other
databases, the request fails with an HTTP `403 Forbidden` error and the error
number `1230` (`ERROR_ARANGO_USE_SYSTEM_DATABASE`).

#### Collection compaction permissions

Compacting a collection with `PUT /_api/collection/{collection-name}/compact`
now requires `rw` access to the collection. With `ro` access, the request
fails with an HTTP `403 Forbidden` error and the error number `1004`
(`ERROR_ARANGO_READ_ONLY`).

### Endpoint return value changes

#### `replicationFactor` reported by single servers

The endpoints of the collections API that return the collection properties,
like `GET /_api/collection/{collection-name}/properties`, now include the
`replicationFactor` attribute in single server deployments, too. Previously,
it was only reported in cluster deployments, or for SatelliteCollections and
the collections of SmartGraphs and EnterpriseGraphs on single servers.
The attribute has no effect on single servers.

#### Foxx master removed from server status

The `GET /_admin/status` endpoint no longer includes the sub-attributes
`foxxmaster` and `isFoxxmaster` under `coordinator` due to the removal of Foxx.
As the `coordinator` object doesn't have any other attributes, it is removed
as well.

#### Timestamp removed from cluster health API

The `GET /_admin/cluster/health` endpoint no longer includes the previously
deprecated `Timestamp` sub-attribute of the last heartbeat received under
`Health.<nodeID>` for Coordinators.

### Endpoints added

#### Collection sample API

<small>Introduced in: v4.1.0</small>

The new `POST /_db/{database-name}/_api/collection/{collection-name}/sample`
endpoint returns the keys of a uniform random sample of the documents in a
collection.

The request body is a JSON object with the following attributes:

- `format` (string, required): Must be `"keys"`.
- `count` (integer, required): The number of keys to return. It must not be
  greater than the value of the `--collection-sample.max-count` startup option
  (default: `100000`).
- `seed` (string, optional): The seed for the random selection, as an unsigned
  64-bit integer in decimal notation, like `"4711"`. If you omit it or set it to
  `null`, the server picks a random seed.

The response contains the sampled keys in `result`, the number of keys in
`count`, and the seed that was used in `seed`. With the same seed and unchanged
data, the endpoint returns the same keys in the same order.

If the memory that all sample requests use together would exceed the
`--collection-sample.max-memory-usage` startup option, the endpoint responds
with HTTP `503` and error `32` (resource limit exceeded).

See [Get a random sample of document keys](../../develop/http-api/collections.md#get-a-random-sample-of-document-keys)
for details.

### Endpoints augmented

#### Cursor API

The `POST /_api/cursor` and `POST /_api/explain` endpoints support a new
`matchStatement` query option. Set it to `"experimental"` to enable the
experimental [`MATCH` operation](../../aql/high-level-operations/match.md)
in AQL. Queries that use `MATCH` fail with error `9` (*not implemented*)
unless you set this option.

The cursor API returns the following additional statistics under `extra.stats`
if a query uses a vector index:

- `vectorSearches` (integer): The number of searches in vector indexes, one
  for each query vector and shard.
- `vectorListsScanned` (integer): The number of non-empty lists (Voronoi cells)
  scanned across all searches.
- `vectorDistancesComputed` (integer): The number of distance calculations
  between query vectors and indexed vectors.
- `vectorHeapUpdates` (integer): The number of times an indexed vector entered
  the set of the closest vectors found so far (top-k heap).
- `vectorCoarseSearchTime` (number): The time in seconds spent on comparing
  query vectors against the centroids to select the lists to scan.
- `vectorListScanTime` (number): The time in seconds spent on scanning the
  selected lists.

The times are summed up over all searches and shards. See
[Analyze vector search performance](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#analyze-vector-search-performance)
for details.



### Endpoints moved



### Endpoints deprecated



### Endpoints removed

#### Simple Queries endpoints removed

The following endpoints that were deprecated since v3.4.0 have now been removed:

- `PUT /_api/simple/lookup-by-keys`: Find documents by their keys
- `PUT /_api/simple/remove-by-keys`: Remove documents by their keys
- `PUT /_api/simple/all`: Return all documents
- `PUT /_api/simple/all-keys`: Read all document keys
- `PUT /_api/simple/any`: Return a random document
- `PUT /_api/simple/by-example`: Simple query by-example
- `PUT /_api/simple/first-example`: Find documents matching an example
- `PUT /_api/simple/fulltext`: Fulltext index query
- `PUT /_api/simple/near`: Return documents near coordinates
- `PUT /_api/simple/range`: Simple range query
- `PUT /_api/simple/remove-by-example`: Remove documents by example
- `PUT /_api/simple/replace-by-example`: Replace documents by example
- `PUT /_api/simple/update-by-example`: Update documents by example
- `PUT /_api/simple/within`: Find documents within a radius around coordinates
- `PUT /_api/simple/within-rectangle`: Find documents within a rectangular area

You can use AQL queries instead.

#### JavaScript Transactions API

The `POST /_api/transaction` endpoint for executing a JavaScript Transaction
has been removed. It was deprecated since v3.12.0.

You may use [AQL queries](../../develop/http-api/queries/aql-queries.md#create-a-cursor) or
[Stream Transactions](../../develop/http-api/transactions/stream-transactions.md) instead.

#### Metrics API v2

Since ArangoDB v3.10.0, the `/_admin/metrics` and `/_admin/metrics/v2` endpoints
returned the same metrics. The redundant `/_admin/metrics/v2` endpoint has now
been removed.

#### Legacy log API

The long-deprecated `GET /_admin/log` endpoint and the associated
`DELETE /_admin/log` endpoint have been removed.

The structure of this legacy log was parallel lists that required you to pick
the elements with the same index from each array of the returned object to
determine what belongs together for a given log entry.

A more intuitive log format where each log entry is an object is available
with the `GET /_admin/log/entries` endpoint. See
[HTTP interface for server logs](../../develop/http-api/monitoring/logs.md#get-the-global-server-logs)
for details.

#### Database target version API

The `GET /_admin/database/target-version` endpoint has been removed in favor of
the more general version API with the endpoint `GET /_api/version`.
The endpoint was deprecated since v3.11.3.

#### Obsolete replication APIs

The following endpoints related to replication functionality that is no longer
used have been removed:

- `GET /_api/replication/applier-config`
- `PUT /_api/replication/applier-config`
- `PUT /_api/replication/applier-start`
- `PUT /_api/replication/applier-stop`
- `GET /_api/replication/applier-state`
- `GET /_api/replication/applier-state-all`
- `PUT /_api/replication/make-follower`
- `GET /_api/replication/logger-follow`
- `GET /_api/replication/logger-first-tick`
- `GET /_api/replication/logger-tick-ranges`
- `GET /_api/replication/logger-last`
- `GET /_api/replication/server-id`
- `PUT /_api/replication/server-id`
- `PUT /_api/replication/sync`
- `GET /_api/wal/open-transactions`
- `GET /_admin/wal/transactions`
- `GET /_admin/wal/properties`
- `PUT /_admin/wal/properties`

#### Endpoint API

The long-deprecated `GET /_api/endpoint` for retrieving all configured endpoints
the server is listening on has been removed. For cluster deployments, you can
use `GET /_api/cluster/endpoints` to find all current Coordinator endpoints.
See [HTTP interface for clusters](../../develop/http-api/cluster.md#endpoints).

#### Job and version admin APIs

The `/_admin/job*` endpoints as well as the `/_admin/version` endpoint have
been removed. The identical functionality is now only available using the
corresponding `/_api/job*` and `/_api/version` endpoints.

#### Batch request API

<small>Removed in: v3.12.3</small>

The `/_api/batch` endpoints that let you send multiple operations in a single
HTTP request was deprecated in v3.8.0 and has now been removed.

To send multiple documents at once to an ArangoDB instance, please use the
[HTTP interface for documents](../../develop/http-api/documents.md#multiple-document-operations)
that can insert, update, replace, or remove arrays of documents.

#### Foxx API removed

The following `/_api/foxx` endpoints have been removed due to the removal of Foxx:

- `GET /_db/{database-name}/_api/foxx`
- `POST /_db/{database-name}/_api/foxx`
- `GET /_db/{database-name}/_api/foxx/service`
- `PATCH /_db/{database-name}/_api/foxx/service`
- `PUT /_db/{database-name}/_api/foxx/service`
- `DELETE /_db/{database-name}/_api/foxx/service`
- `GET /_db/{database-name}/_api/foxx/configuration`
- `PATCH /_db/{database-name}/_api/foxx/configuration`
- `PUT /_db/{database-name}/_api/foxx/configuration`
- `GET /_db/{database-name}/_api/foxx/dependencies`
- `PATCH /_db/{database-name}/_api/foxx/dependencies`
- `PUT /_db/{database-name}/_api/foxx/dependencies`
- `GET /_db/{database-name}/_api/foxx/scripts`
- `POST /_db/{database-name}/_api/foxx/scripts/{name}`
- `POST /_db/{database-name}/_api/foxx/tests`
- `POST /_db/{database-name}/_api/foxx/development`
- `DELETE /_db/{database-name}/_api/foxx/development`
- `GET /_db/{database-name}/_api/foxx/readme`
- `GET /_db/{database-name}/_api/foxx/swagger`
- `POST /_db/{database-name}/_api/foxx/download`
- `POST /_db/{database-name}/_api/foxx/commit`

#### Upload API removed

The `POST /_api/upload` endpoint has been removed due to the removal of Foxx.
It was used for service bundle and file uploads.

#### Routing reload API removed

The `POST /_admin/routing/reload` endpoint has been removed due to the removal
of the Action and Foxx features. It was used to reload the routing information
from the `_routing` system collection and make Foxx rebuild its local routing
table on the next request.

#### User-defined AQL functions API removed

The following endpoints for managing UDFs have been removed:

- `GET /_api/aqlfunction`
- `POST /_api/aqlfunction`
- `DELETE /_api/aqlfunction/{name}`

#### Statistics endpoints

The following endpoints have been removed:

- `/_admin/statistics`
- `/_admin/statistics-description`
- `/_admin/cluster/nodeStatistics`
- `/_admin/cluster/statistics`

You can get more detailed information for monitoring ArangoDB via the
[`/_admin/metrics` endpoint](../../develop/http-api/monitoring/metrics.md)
in Prometheus format.

#### Deprecated `PUT` cursor endpoint removed

The deprecated `PUT /_api/cursor/{cursor-identifier}` endpoint to
read the next batch from a cursor has been removed.

Use `POST /_api/cursor/{cursor-identifier}` instead.

#### Endpoints to load and unload collections removed

The deprecated `PUT /_api/collection/{collection-name}/load` and
`PUT /_api/collection/{collection-name}/unload` endpoints to load and unload
collections have been removed. There is no concept of loading status anymore and
the endpoints didn't have any effect for a while.

#### Echo API removed

The `/_admin/echo` endpoints supporting the `HEAD`, `GET`, `POST`, `PATCH`,
`PUT`, `DELETE`, and `OPTIONS` HTTP methods have been removed. They returned
an object with the servers request information, the HTTP request headers, or
both and were used for debugging purposes.

#### Code execution API removed

The `/_admin/execute` endpoints supporting the `HEAD`, `GET`, `POST`, `PATCH`,
`PUT`, and `DELETE` HTTP methods have been removed. They allowed to executes
JavaScript code for administrative purposes on the server.

#### Database `path` removed

The `GET /_api/database/current` endpoint no longer includes a `path` attribute
in responses. It always returned `"none"`.

The `GET /_api/replication/clusterInventory` endpoint no longer includes a
`path` attribute in the `properties` of the database either.

## JavaScript API

### `db._executeTransaction()` removed

The `_executeTransaction` function has been removed from the `db` object due to
the removal of JavaScript Transactions.

### `db._path()` removed

The `db` object no longer has a `_path` method. It always returned `"none"`.

### Removed collection methods

The following methods have been removed from
[_collection_ objects](../../develop/javascript-api/@arangodb/collection-object.md)
as they are either obsolete or didn't provide much value and better alternatives exist:

- `closedRange(name, left, right)`:

  Use an AQL query like this:

  ```js
  db._query(`FOR doc IN @@collection
    FILTER doc.@attribute >= @left && doc.@attribute <= @right
    RETURN doc`, { "@collection": "coll", attribute: "name", left: "bert", right: "emily" });
  ```

- `documents(keys)`:

  Use `document(keys)`, which also returns a list of documents but without
  wrapping it with `{ "documents": ... }`.

- `ensureFulltextIndex(field, minLength)`:

  The full-text index type has been removed. Use `inverted` indexes or
  ArangoSearch Views instead.

- `ensureGeoConstraint(lat, lon)`:

  Use `ensureIndex(description)` with a `geo` index type.

- `ensureGeoIndex(lat, lon)`:

  Use `ensureIndex(description)` with a `geo` index type.

- `ensureHashIndex(description)`:

  Use `ensureIndex(description)` with a `persistent` index type.

- `ensureSkiplist(description)`:

  Use `ensureIndex(description)` with a `persistent` index type.

- `ensureUniqueConstraint(description)`:

  Use `ensureIndex(description)` with a `persistent` index type and `unique`
  set to `true`.

- `ensureUniqueSkiplist(description)`:

  Use `ensureIndex(description)` with a `persistent` index type and `unique`
  set to `true`.

- `ensureVertexCentricIndex(...fields, options)`:

  Use `ensureIndex(description)` with a `persistent` index type over `_from` or
  `_to` and at least one more edge attribute.

  Before:
  - `ensureVertexCentricIndex("type", { direction: "outbound" });`
  - `ensureVertexCentricIndex("type", "subtype", { direction: "inbound" });`

  After:
  - `ensureIndex({ type: "persistent", fields: [ "_from", "type" ] });`
  - `ensureIndex({ type: "persistent", fields: [ "_to", "type", "subtype" ] });`

  You can also use an `mdi-prefixed` index type if you have multi-dimensional data
  and one or more prefix attributes:

  - `ensureIndex({ type: "mdi-prefixed", prefixFields: ["_from", "type"], fields: [ "x", "y" ], fieldValueTypes: "double" });`
  - `ensureIndex({ type: "mdi-prefixed", prefixFields: ["_to", "type", "subtype"], fields: [ "x", "y" ], fieldValueTypes: "double" });`

- `fulltext(attribute, query)`:

  The full-text index type has been removed. Use `inverted` indexes or
  ArangoSearch Views instead. You can query them with AQL.

- `geo(loc, order)`:

  You can list the geo-spatial indexes of a collection with
  `indexes().filter(idx => idx.type === "geo")` and run geo-spatial
  queries with AQL.

- `iterate(iterator [, options])`:

  You can iterate over the documents of a collection in _arangosh_
  (on the client-side) like this if necessary:

  ```js
  var it = db.<coll>.all();
  while (it.hasNext()) {
    var doc = it.next();
    // ...
  }
  ```

  The original method also supported sampling a subset of documents, which you
  can do with AQL:

  ```aql
  FOR doc IN @@collection
    FILTER RAND() <= @probability
    LIMIT @limit
    RETURN doc
  ```

- `load()`:

  Obsolete, collections are always loaded.

- `lookupByKeys(keys)`:

  Use `document(keys)`, which also returns a list of documents but without
  wrapping it with `{ "documents": ... }`.

- `near(lat, lon)`:

  Use an AQL query like this:

  ```js
  db._query(`FOR doc IN @@collection
    SORT DISTANCE(doc.latitude, doc.longitude, @latitude, @longitude) ASC
    RETURN doc`, { "@collection": "coll", latitude: 50.93, longitude: 6.93 });
  ```

- `range(name, left, right)`:

  Use an AQL query like this:

  ```js
  db._query(`FOR doc IN @@collection
    FILTER doc.@attribute >= @left && doc.@attribute < @right
    RETURN doc`, { "@collection": "coll", attribute: "name", left: "bert", right: "emily" });
  ```

- `removeByKeys(keys)`:

  Use `remove(keys)`, which can also remove multiple documents, but it returns
  either the document metadata or an error object. To get an object like
  `{ "removed": 3, "ignored": 1 }` as was returned by `removeByKeys(keys)`,
  you can do the following:

  ```js
  var removed = 0;
  var ignored = 0;
  db.<coll>.remove(<keys>).forEach( doc => {
    doc.error ? ignored++ : removed++;
  });
  ({ removed, ignored })
  ```

- `status()`:

  Obsolete, the server no longer reports a collection state (loaded, unloaded, etc.)
  and collection statuses have no meaning with the RocksDB storage engine anyway.

- `unload()`:

  Obsolete, collections are always loaded.

- `within(lat, lon, radius)`:

  Use an AQL query like this:

  ```js
  db._query(`FOR doc IN @@collection
    LET dist = DISTANCE(doc.latitude, doc.longitude, @latitude, @longitude)
    FILTER dist <= @radius
    SORT dist ASC
    RETURN doc`, { "@collection": "coll", latitude: 50.93, longitude: 6.93, radius: 250 });
  ```

- `withinRectangle(lat1, lon1, lat2, lon2)`:

  Use an AQL query like this, but note that a GeoJSON polygon uses geodesic lines
  from version 3.10.0 onward (see [GeoJSON interpretation](../../aql/functions/geo.md#geojson-interpretation)):

  ```js
  db._query(`LET rect = GEO_POLYGON([ [
      [lon1, lat1], // bottom-left
      [lon2, lat1], // bottom-right
      [lon2, lat2], // top-right
      [lon1, lat2], // top-left
      [lon1, lat1], // bottom-left
    ] ])
    FOR doc IN @@collection
      FILTER GEO_CONTAINS(rect, [doc.longitude, doc.latitude])
      RETURN doc`, { "@collection": "coll", lat1: 50.93, lon1: 6.93, lat2: 50.94, lon2: 6.94 });
  ```

### Reimplemented collection methods

Some collection methods of the JavaScript API relied on the server-side
Simple Queries interface. The methods of a
[_collection_ object](../../develop/javascript-api/@arangodb/collection-object.md)
that are still available in version 4.0 have been re-implemented to use AQL on
the client-side.

Some of the methods now return a
[_cursor_ object](../../develop/javascript-api/@arangodb/cursor-object.md)
and therefore the methods you can call on it differ. If you need the
functionality that was previously provided using the `limit()` and `skip()`
methods, use AQL queries with the [`LIMIT` operation](../../aql/high-level-operations/limit.md).
To set a batch size, use the `batchSize` query option instead of `execute(<batchSize>)`.

- `all()` (returns a _cursor_ object)
- `any()`
- `byExample()` (returns a _cursor_ object)
- `firstExample()`
- `removeByExample()`
- `replaceByExample()`
- `updateByExample()`

### Foxx-related removals

The `@arangodb/foxx` module and the related `@arangodb/locals` module have been
removed from the JavaScript API.

Furthermore, the `global.fm` object has been removed. It provided various
methods for managing Foxx services.

### User-defined AQL functions module removed

The `@arangodb/aql/functions` module has been removed from the JavaScript API.
