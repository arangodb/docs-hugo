---
title: Features and Improvements in ArangoDB 4.x
menuTitle: What's New in 4.x
weight: 5
description: >-
  HTTP API versioning, faster joins in sharded clusters and SmartGraphs, spread
  syntax and easier string concatenation in AQL, and experimental graph pattern
  matching
---
ArangoDB 4.x streamlines the database core. The server (_arangod_) no longer
executes JavaScript: [Foxx microservices](incompatible-changes-in-4-x.md#foxx-removed),
[JavaScript Transactions](incompatible-changes-in-4-x.md#javascript-transactions-removed),
and [user-defined AQL functions](incompatible-changes-in-4-x.md#user-defined-aql-functions-removed)
have been removed, and the [web interface](incompatible-changes-in-4-x.md#built-in-web-interface-removed)
now runs separately from the server. Without server-side code execution, the
attack surface of the database is considerably smaller, and there are fewer
components to configure, secure, and maintain. Legacy index types, deprecated
APIs, and obsolete startup options have been removed as well. See
[Incompatible changes in ArangoDB 4.x](incompatible-changes-in-4-x.md) for the
full list and how to migrate.

The following list shows in detail which features have been added or improved in
ArangoDB 4.x. ArangoDB 4.x also contains several bug fixes that are not listed
here.

## AQL

### Spread operator for arrays and objects

You can use the spread syntax `...`, inspired by JavaScript, to insert the
elements of an array into an array literal and to copy the attributes of an
object into an object literal:

```aql
LET arr = [2, 3]
LET obj = { b: 2, c: 9 }
RETURN {
  array: [1, ...arr, 4],         // [1, 2, 3, 4]
  object: { a: 1, ...obj, c: 3 } // { "a": 1, "b": 2, "c": 3 } (last "c" wins)
}
```

The spread syntax is a more concise and readable alternative to combining
arrays with the [`PUSH()`](../../aql/functions/array.md#push) and
[`APPEND()`](../../aql/functions/array.md#append) functions, and to merging
objects with the [`MERGE()`](../../aql/functions/document-object.md#merge)
function. For details, see [Array spread](../../aql/operators.md#array-spread-syntax)
and [Object spread](../../aql/operators.md#object-spread-syntax).

This change also includes a change of behavior for duplicate attribute names in
object literals. The last occurrence now wins instead of the first one. See
[Incompatible changes in ArangoDB 4.x](incompatible-changes-in-4-x.md#duplicate-attribute-names-in-object-literals).

### String concatenation with the `+` operator

The `+` operator is now overloaded and can concatenate strings. If at least one
of its two operands is a string, it concatenates the operands as strings, casting
the other operand to a string if necessary. If both operands are non-string
values, it performs arithmetic addition as before. This makes the operator behave
similarly to the `+` operator in JavaScript.

```aql
RETURN "foo" + "bar" // "foobar"
RETURN "answer: " + 42 // "answer: 42"
RETURN 123 + "200" // "123200"
RETURN 1 + 2 // 3
```

Previously, you had to use the [`CONCAT()`](../../aql/functions/string.md#concat)
function for string concatenation and the `+` operator always performed arithmetic
addition. Note that this is a potentially breaking change for queries that relied
on the previous behavior, see
[Incompatible changes in ArangoDB 4.x](incompatible-changes-in-4-x.md#aql--operator-overloaded-for-string-concatenation).

For more information, see [String operators](../../aql/operators.md#string-operators).

### PARTITION() string function

The new [`PARTITION()` AQL function](../../aql/functions/string.md#partition)
splits a string at a single occurrence of a separator and returns an array of
exactly three strings: the part before the separator, the separator itself, and
the part after the separator. An optional `occurrence` parameter lets you select
which occurrence of the separator to split at, counted from the start (positive
values) or from the end (negative values).

```aql
RETURN PARTITION("foo:bar:baz", ":", -1) // ["foo:bar", ":", "baz"]
```

### `UNION_DISTINCT_STABLE()` function

The new [`UNION_DISTINCT_STABLE()`](../../aql/functions/array.md#union_distinct_stable)
function combines the unique values of an arbitrary number of arrays into a
single array, like the existing
[`UNION_DISTINCT()`](../../aql/functions/array.md#union_distinct) function, but
retains the order of the elements. Each value appears at the position
of its first occurrence across the arrays, processed from left to right:

```aql
RETURN UNION_DISTINCT_STABLE([1, 2, 3], [3, 2, 1], [4], [5, 6, 1])
// [1, 2, 3, 4, 5, 6]
```

Like `UNION_DISTINCT()`, the `UNION_DISTINCT_STABLE()` function cannot be used
as an aggregation function in a `COLLECT` operation.

### `LIKE`, `NOT LIKE`, `=~`, `!~` as array comparison operators

You can now combine the `LIKE` and `NOT LIKE` operators for wildcard matching
as well as the `=~` and `!~` operators for regular expression matching
with the [array comparison operators](../../aql/operators.md#array-comparison-operators)
`ALL`, `ANY`, `NONE`, and `AT LEAST (<expression>)`. This lets you match the
elements of an array against a pattern, for example:

```aql
["foo", "bar"]  ANY LIKE  "b%"           // true
["foo", "bar"]  AT LEAST (2) LIKE  "_oo" // false

["foo", "bar"]  ALL =~  "[a-fro]{3}"  // true
["foo", "bar"]  ANY !~  "^mo+$"       // true
```

Previously, these operators were the only comparison operators that could not be
combined with the array comparison operators. Internally, these constructs are
transformed into approximately the following AQL expressions using the
question mark operator:

```aql
["foo", "bar"][? ANY FILTER LIKE(CURRENT, "b%")]
["foo", "bar"][? AT LEAST(2) FILTER LIKE(CURRENT, "_oo")]

["foo", "bar"][? ALL FILTER REGEX_TEST(CURRENT, "[a-fro]{3}")]
["foo", "bar"][? ANY FILTER ! REGEX_TEST(CURRENT, "^mo+$")]
```

### Indexed access in computed values and AQL Analyzers

The expressions of [computed values](../../concepts/data-structure/documents/computed-values.md)
and the queries of [`aql` Analyzers](../../indexes-and-search/analyzers.md#aql)
now support accessing array elements by position with the `[n]` syntax,
including negative positions to count from the end of an array. Previously,
such expressions were rejected and you needed to use functions like `NTH()` or
`LAST()` instead.

For example, you can now define an `aql` Analyzer that extracts the last word
of a text like this:

```js
var analyzers = require("@arangodb/analyzers");
analyzers.save("lastWord", "aql", { queryString: 'RETURN SPLIT(@param, " ")[-1]' }, []);
```

### Sub-attributes as edge weights in graph queries

The `weightAttribute` option of graph queries is no longer limited to top-level
edge attributes. In addition to a string, you can now specify an array of
strings that describes the path to the attribute to read the edge weight from.
This is supported by the following graph query types:

- [Traversals](../../aql/graph-queries/traversals.md#weightattribute) with
  `order: "weighted"`
- [`SHORTEST_PATH`](../../aql/graph-queries/shortest-path.md#weightattribute)
- [`K_SHORTEST_PATHS`](../../aql/graph-queries/k-shortest-paths.md#weightattribute)

For example, you can use the value of the nested `sub` attribute of the
following edge document as the edge weight:

```json
{ "attr": { "sub": 3 } }
```

```aql
FOR v IN OUTBOUND SHORTEST_PATH "nodes/A" TO "nodes/D" GRAPH "weightGraph"
  OPTIONS { weightAttribute: ["attr", "sub"] }
  RETURN v._key
```

A `.` in a string is still interpreted as a literal dot and thus selects a
top-level attribute, for instance `attr.sub` of the following edge document:

```json
{ "attr.sub": 5 }
```

```aql
FOR v IN OUTBOUND SHORTEST_PATH "nodes/A" TO "nodes/D" GRAPH "weightGraph"
  OPTIONS { weightAttribute: "attr.sub" }
  RETURN v._key
```

This change is backward compatible. Passing a string works like before and
accesses a top-level attribute with exactly the specified name.

### Improved joins in sharded clusters

Join queries in cluster deployments are more efficient because the query
optimizer now utilizes sharding information to send data only to the DB-Servers
that need it, instead of to all of them. This reduces the network traffic and
the load on the uninvolved DB-Servers. The new `upgrade-scatter-to-distribute`
optimizer rule performs this optimization.

In the execution plan, the optimization upgrades a `ScatterNode` to a
`DistributeNode` where a join filter already determines the distribution.
Only the respective DB-Server is involved if it's known to have the documents
when using a filter for a join like this:

```aql
FOR doc1 IN coll1
  FOR doc2 IN coll2
    FILTER doc2._key == doc1.attr
    RETURN [doc1, doc2]
```

If `coll2` uses `_key` as sharding attribute, the only matching documents with
`doc1.attr == doc2._key` reside on the DB-Server that serves the shard for
`doc2._key`. Therefore, only `doc1` / `doc1.attr` has to be distributed to that
server, not scattered to all of them. This equally works for custom `shardKeys`
if you filter by them in the join.

### Improved joins for SmartGraphs

Joins between the nodes and edges of a SmartGraph are now performed locally
on the DB-Servers where possible.
The new `smart-join-smart-edge` optimizer rule performs this optimization.

All incident edges are available locally for the join, so there is no need to
contact other DB-Servers. For repeated joins, where the adjacent node might not
reside on the same DB-Server, the query plan can still be optimized by only
involving the DB-Server that has the node, using the SmartGraph attribute value
that is encoded in the `_from` and `_to` attributes of the edge.

```aql
FOR n IN nodes
  FOR e IN edges
    FILTER e._from == n._id  // Local join, no other DB-Servers involved
    FOR m IN nodes
      FILTER e._to == m._id // Distributed to relevant DB-Server only
      RETURN [n, e, m]
```

### Improved SmartJoins and SatelliteCollection joins

[SmartJoins](../../develop/smartjoins.md) are now also used if the filter
conditions contain `OR` conditions in addition to the join condition, like
`FILTER doc1._key == doc2.parent AND (doc2.x == 1 OR doc2.y == 2)`. Moreover,
optimizing queries with many `OR` conditions no longer keeps the Coordinator
busy for a long time.

Joins with [SatelliteCollections](../../develop/satellitecollections.md) in
between two other collections are now performed on the shards of the preceding
collection where possible, like `FOR e1 IN edges FOR v IN sat FILTER v._id == e1._from FOR e2 IN edges ...`.
Previously, every shard of the subsequent collection repeated the lookups in
the SatelliteCollection for each row. If the values from the SatelliteCollection
determine the shard key of the subsequent collection, the rows are now
distributed to the relevant shards only.

### Graph pattern matching with `MATCH` (experimental)

AQL has a new, experimental `MATCH` operation that lets you query graphs by
describing the pattern of nodes and edges that you want to find. You write
nodes in parentheses and edges in square brackets with arrows, and you use
collection names as labels. The syntax corresponds to a subset of the graph
patterns of Cypher and GQL, with differences in the details:

```aql
MATCH (a:persons { name: "Eve" }) -[:knows]-> (b:persons) -[:knows]-> (c:persons)
  RETURN [a.name, b.name, c.name]
```

The current implementation supports the following:

- Outbound (`-[ ]->`), inbound (`<-[ ]-`), and any-direction (`-[ ]-`)
  edge patterns, with multiple edge collections like `-[e:knows|follows]->`
- Inline filters with attribute values (`(p:persons { name: "Eve" })`) and
  `WHERE` conditions (`(p:persons WHERE p.age > 30)`)
- Variable-length edge patterns like `-[p:knows * 1..3]->` whose variable
  holds the path
- Path variables like `MATCH path = (a:persons) -[:knows]-> (b:persons)`
- Multiple comma-separated patterns that share variables
- References to variables defined before the `MATCH` operation, like `(v)`
- Projections that limit the attributes of the pattern variables, like
  `(p:persons RETURN name, profile.age)`
- Collection bind parameters as labels, like `(p:@@coll)`

The feature is disabled by default. To try it out, set the `matchStatement`
query option to `"experimental"`:

```js
db._query(`
  MATCH (a:persons) -[:knows]-> (b:persons)
    RETURN [a._key, b._key]
`, {}, { matchStatement: "experimental" }).toArray();
```

The syntax and behavior may change in future versions. Don't use it in
production.

See [`MATCH` operation in AQL](../../aql/high-level-operations/match.md)
for details.

## Indexing

### Geo index support for containment of geometries

[Geo-spatial indexes](../../indexes-and-search/indexing/working-with-indexes/geo-spatial-indexes.md#query-for-results-containing-a-geometry)
can now be utilized for finding the documents whose stored geometry contains
a given GeoJSON object, with the indexed attribute as the first argument of the
`GEO_CONTAINS()` function:

```aql
FOR doc IN coll
  FILTER GEO_CONTAINS(doc.geometry, @point)
  RETURN doc
```

Previously, only the opposite direction was supported by geo indexes, i.e.
finding the documents whose stored geometry is contained in a given polygon
with `GEO_CONTAINS(@polygon, doc.geometry)`. Queries like the above were
executed as full collection scans.

### `_id` support for persistent indexes with `_key`

Persistent indexes that include the `_key` attribute can now also be used for
the `_id` attribute, because the document identifier is composed of the
collection name and the document key:

- Filter conditions on `_id` can utilize a persistent index with `_key` in its
  `fields`. For example, `FOR doc IN coll FILTER doc._id IN @ids RETURN doc.value`
  can use an index over `["_key"]` with `storedValues: ["value"]` to look up
  the documents and return the value without reading the documents. Note that
  the optimizer may prefer the primary index for such lookups. You can use the
  `indexHint` option to select the persistent index.
- Projections of `_id` can be covered by a persistent index with `_key` in its
  `fields` or `storedValues`, and projections of `_key` by an index with `_id`
  in its `storedValues`. This avoids document lookups for queries like
  `FOR doc IN coll FILTER doc.value == 42 RETURN doc._id` with an index over
  `["value", "_key"]`.

See [Indexing basics](../../indexes-and-search/indexing/basics.md) for details.

### Upgrading vector indexes

<small>Introduced in: v3.12.10</small>

Newly created vector indexes use a new format version for writing data into
RocksDB as well as a new format for the vector index metadata (the trained data
produced by faiss) since v3.12.10. 

To take advantage of the optimizations, you need to recreate the vector indexes
after upgrading to v3.12.10 or later. Existing vector indexes are not
automatically rewritten to the new format.

### Vector search statistics

AQL queries that use a vector index now report statistics about the vector
search, such as how many lists (Voronoi cells) were scanned, how many distances
were computed, and how much time was spent on selecting the lists to scan
compared to scanning them. This helps you tune vector indexes and the `nProbe`
search parameter, for example, to find out whether increasing `nProbe` is still
worthwhile.

The statistics are returned as new `vector*` attributes in the
[query statistics](../../aql/execution-and-performance/query-statistics.md)
and shown in a new **Vector Search Statistics** section when profiling a query:

```
Vector Search Statistics:
 Searches      Lists Scanned      Distances      Heap Updates      Coarse Time [s]      List Scan Time [s]
        1                 64           3715                17              0.00399                 0.00546
```

See [Analyze vector search performance](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#analyze-vector-search-performance)
for how to interpret the statistics.

## Random samples of collections

<small>Introduced in: v4.1.0</small>

You can now get the keys of a uniform random sample of the documents in a
collection, for example, to inspect a representative part of a large collection
or to pick test data. Each document is equally likely to be selected, and no key
is returned more than once.

The sample depends on a seed. If you pass the same seed again and the data
hasn't changed, you get the same keys in the same order, also in a cluster with a
different number of shards. If you don't pass a seed, the server picks one.

The sample is available in the following APIs:

- HTTP API: the new [`POST /_api/collection/{collection-name}/sample`](../../develop/http-api/collections.md#get-a-random-sample-of-document-keys)
  endpoint. The response also contains the seed that was used.

  ```json
  { "format": "keys", "count": 10, "seed": "4711" }
  ```

- AQL: the new [`COLLECTION_SAMPLE()`](../../aql/functions/miscellaneous.md#collection_sample)
  function.

  ```aql
  RETURN COLLECTION_SAMPLE("products", 10, "4711")
  ```

- JavaScript API: the new [`collection.sample()`](../../develop/javascript-api/@arangodb/collection-object.md#collectionsampleoptions)
  method in arangosh.

  ```js
  db.products.sample({ count: 10, seed: "4711" });
  ```

Every sample request reads the whole primary index of the collection, even for a
small number of keys.

The following startup options have been added:

- [`--collection-sample.max-count`](../../components/arangodb-server/options.md#--collection-samplemax-count):
  The maximum number of keys that a single sample request can return. Requests
  with a larger count are rejected. The default is `100000`. The option applies
  to Coordinators and single servers.

- [`--collection-sample.max-memory-usage`](../../components/arangodb-server/options.md#--collection-samplemax-memory-usage):
  The maximum memory in bytes that all sample requests on a server can use
  together. Requests that would exceed it fail with HTTP `503` and error `32`
  (resource limit exceeded), and you can retry them later. The default is 10%
  of the RAM size minus 2 GiB, and at least 64 MiB. The minimum value you can
  set is 1 MiB. You can change the value at runtime. The option applies to all
  server roles.

The following [metrics](../../develop/http-api/monitoring/metrics.md) have been
added:

| Label | Description |
|:------|:------------|
| `arangodb_collection_sample_duration` | Duration of collection sample requests. |
| `arangodb_collection_sample_memory_usage` | Memory reserved by collection sample requests. |
| `arangodb_collection_sample_memory_limit_reached_total` | Number of times the collection sample memory limit was reached. |
| `arangodb_collection_sample_requested_count` | Requested count of collection sample requests. |
| `arangodb_collection_sample_scanned_entries_total` | Primary index entries read by collection sample requests. |

## HTTP API versioning

The HTTP API now has a version of its own that is independent of the ArangoDB
version. Breaking changes are only made in a new major API version that you
need to request explicitly, so that a server upgrade doesn't break your client
code as long as the server serves the API version you use, even across major
ArangoDB releases.

ArangoDB 4.x serves the API version `v1`, which you can select explicitly with
the `/_arango/v1` prefix in the URL path, like
`/_arango/v1/_db/mydb/_api/collection`. Clients can declare the full API version
they are written for, like `v1.0-4`, with the new `x-arango-api-version` HTTP
header to let the server reject requests it cannot serve.

See [HTTP API versioning](../../develop/http-api/api-versioning.md) and
[API changes in ArangoDB 4.x](api-changes-in-4-x.md#api-versioning) for details.

## Security and compliance

### FIPS 140-3 mode (experimental)

ArangoDB can now be restricted to cryptography that is approved by the
FIPS 140-3 standard (Federal Information Processing Standards). FIPS-validated
cryptography is required for systems in regulated environments, for example,
for U.S. federal agencies and cloud services that need FedRAMP authorization.

If you enable the new `--server.fips-enable` startup option, the server loads
the OpenSSL FIPS provider on startup and uses it for all cryptographic
operations. Only FIPS-approved algorithms can be used afterwards, for the
connections between cluster nodes, for example. The server refuses to start if
the FIPS provider cannot be loaded.

This requires a build of ArangoDB with FIPS support. A preview is available as
the `arangodb/core-fips-preview` container image on
[Docker Hub](https://hub.docker.com/r/arangodb/core-fips-preview/tags).
Containers of this image set up the FIPS provider and enable the option 
automatically, unless you set the `USE_FIPS` environment variable to `0`.
Other builds refuse to start if you enable the option.

Note the following limitations of this experimental feature:

- You cannot use TLS encryption for the server endpoints at the same time.
  The server refuses to start if you specify an HTTPS endpoint
  (`--server.endpoint https://...`) and set the `--tls.keyfile` or
  `--tls.cafile` startup option together with `--server.fips-enable`.
- You cannot use [Encryption at Rest](../../operations/security/encryption-at-rest.md)
  at the same time. The server refuses to start if you set any of the
  `--rocksdb.encryption-keyfile`, `--rocksdb.encryption-keyfolder`,
  `--rocksdb.encryption-key-generator`, `--rocksdb.encryption-key-rotation`, or
  `--temp.intermediate-results-encryption` startup options together with
  `--server.fips-enable`.

### Security event logging

Log messages can now be marked as security events of one or more categories,
such as authentication, access control, and account management. These messages
include a classifier for each category, like
`arango-security-event-authentication`, so that you can identify them in the
log output. In the JSON log format, the classifiers are in the `security`
attribute, which is an array of strings.

Security events always include the `username` and `url` parameters if they are
available, regardless of the `--log.structured-param` startup option.

By default, security events are subject to the configured log levels like other
log messages. You can enable the new
[`--log.always-log-security-events`](../../components/arangodb-server/options.md#--logalways-log-security-events)
startup option to log security events regardless of the log levels of the
log topics and log outputs.

### FedRAMP High mode

You can set the new `FEDRAMP_HIGH` environment variable to `on` to start the
ArangoDB server in FedRAMP High mode. It changes the default of the following
startup options to `true` and the server refuses to start if you explicitly set
any of them to `false`:

- `--log.always-log-security-events`: Security events are always logged.
- `--server.fips-enable`: The server only uses FIPS-approved cryptography.
  This requires a build of ArangoDB with FIPS support and has limitations, see
  [FIPS 140-3 mode](#fips-140-3-mode-experimental).
- `--query.require-with`: AQL queries on single servers require `WITH`
  operations in the same cases as in cluster deployments.

Furthermore, requests can only read from collections that are declared for the
query or transaction. Setting the `allowImplicit` option to `true` raises an
error.

The only supported values for the environment variable are `on` and `off`.
The server refuses to start if you set it to a different value.

## Miscellaneous changes

### Abort wildcard searches in ArangoSearch

Search queries with complex wildcard patterns can now be aborted while
ArangoSearch prepares the pattern matching, which can take a long time for some
patterns. This applies to the [`LIKE()` function](../../aql/functions/arangosearch.md#like)
and the `LIKE` operator in `SEARCH` operations as well as to wildcards in
[`PHRASE()`](../../aql/functions/arangosearch.md#phrase) queries.

Such queries now respect the `maxRuntime` query option and can be killed like
other queries, instead of running until the preparation is complete.

## Internal changes

### Upgraded bundled library versions

For ArangoDB 4.0, the bundled version of rclone is 1.75.1. Check if your
rclone configuration files require changes, see
[Rclone upgrades possibly requiring configuration changes](incompatible-changes-in-4-x.md#rclone-upgrades-possibly-requiring-configuration-changes).

The bundled version of the OpenSSL library is 3.5.10.

The bundled version of the RocksDB library is 9.6.0.

The bundled version of the FAISS library that powers the vector search is 1.16.1.

The bundled version of the jemalloc memory allocator is 5.3.1.

The bundled version of the Boost libraries is 1.92.0 (previously 1.78.0).

The bundled version of the libunwind library is 1.8.3 (previously 1.7.2).

The bundled timezone data (tzdata) is version 2026f.

ArangoDB is now compiled with Clang 22.1.8 (previously 19.1.7) and GCC 14
(previously 13).
