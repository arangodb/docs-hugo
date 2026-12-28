---
title: AQL query statistics
menuTitle: Query statistics
weight: 5
description: >-
  All queries that have successfully run to completion return statistics about
  the execution
---
Execution statistics can be retrieved by calling `getExtra()` on the cursor.
The statistics are returned in the return value's `stats` attribute.

```js
---
name: 06_workWithAQL_statementsExtra
description: |
  Get the execution statistics of two queries that insert documents:
---
db._query(`
  FOR i IN 1..@count
    INSERT { _key: CONCAT('anothertest', TO_STRING(i)) } INTO mycollection`,
 { count: 100 },
 {},
 { fullCount: true }
).getExtra();

db._query({
  "query": `
    FOR i IN 200..@count
      INSERT { _key: CONCAT('anothertest', TO_STRING(i)) } INTO mycollection`,
  "bindVars": { count: 300 },
  "options": { fullCount: true }
}).getExtra();
```

The meaning of the statistics attributes is as follows:

- **writesExecuted** (integer):
  The total number of data-modification operations successfully executed.
  This is equivalent to the number of documents created, updated, or removed by `INSERT`,
  `UPDATE`, `REPLACE`, `REMOVE`, or `UPSERT` operations.
- **writesIgnored** (integer):
  The total number of data-modification operations that were unsuccessful,
  but have been ignored because of the `ignoreErrors` query option.
- **documentLookups** (integer):
  The number of real document lookups caused by late materialization
  as well as `IndexNode`s that had to load document attributes not covered
  by the index. This is how many documents had to be fetched from storage after
  an index scan that initially covered the attribute access for these documents.
- **seeks** (integer):
  The number of seek calls done by RocksDB iterators for merge joins
  (`JoinNode` in the execution plan).
- **scannedFull** (integer):
  The total number of documents iterated over when scanning a collection
  without an index. Documents scanned by subqueries are included in the result, but
  operations triggered by built-in AQL functions are not.
- **scannedIndex** (integer):
  The total number of documents iterated over when scanning a collection using
  an index. Documents scanned by subqueries are included in the result, but operations
  triggered by built-in AQL functions are not.
- **searchParallelism** (integer):

  <small>Introduced in: v3.12.9</small>

  The number of threads used by ArangoSearch for this query.
- **cursorsCreated** (integer):
  The total number of cursor objects created during query execution. Cursor
  objects are created for index lookups.
- **cursorsRearmed** (integer):
  The total number of times an existing cursor object was repurposed.
  Repurposing an existing cursor object is normally more efficient compared to destroying an
  existing cursor object and creating a new one from scratch.
- **cacheHits** (integer):
  The total number of index entries read from in-memory caches for indexes
  of type edge or persistent. This value is only non-zero when reading from indexes
  that have an in-memory cache enabled, and when the query allows using the in-memory
  cache (i.e. using equality lookups on all index attributes).
- **cacheMisses** (integer):
  The total number of cache read attempts for index entries that could not
  be served from in-memory caches for indexes of type edge or persistent. This value
  is only non-zero when reading from indexes that have an in-memory cache enabled, the
  query allows using the in-memory cache (i.e. using equality lookups on all index attributes)
  and the looked-up values are not present in the cache.
- **filtered** (integer):
  The total number of documents removed after executing a filter condition
  in a `FilterNode` or another node that post-filters data. Note that nodes of the
  `IndexNode` type can also filter documents by selecting only the required index range
  from a collection, and the `filtered` value only indicates how much filtering was done by a
  post-filter in the `IndexNode` itself or following `FilterNode` nodes.
  Nodes of the `EnumerateCollectionNode` and `TraversalNode` types can also apply
  filter conditions and can report the number of filtered documents.
- **httpRequests** (integer):
  The total number of cluster-internal HTTP requests performed.
- **fullCount** (integer, _optional_): The total number of documents that matched the search condition if the query's
  final top-level `LIMIT` operation were not present.
  This attribute may only be returned if the `fullCount` option was set when starting the
  query and only contains a sensible value if the query contains a `LIMIT` operation on
  the top level.
- **executionTime** (number):
  The query execution time (wall-clock time) in seconds.
- **peakMemoryUsage** (integer):
  The maximum memory usage of the query while it was running. In a cluster,
  the memory accounting is done per shard, and the memory usage reported is the peak
  memory usage value from the individual shards.
  Note that to keep things light-weight, the per-query memory usage is tracked on a relatively
  high level, not including any memory allocator overhead nor any memory used for temporary
  results calculations (e.g. memory allocated/deallocated inside AQL expressions and function
  calls).
- **intermediateCommits** (integer):
  The total number of intermediate commits the query has performed. This number
  can only be greater than zero for data-modification queries that perform
  modifications beyond the `--rocksdb.intermediate-commit-count` or
  `--rocksdb.intermediate-commit-size` thresholds. In a cluster, the
  intermediate commits are tracked per DB-Server that participates in the query
  and are summed up in the end.
- **vectorSearches** (integer, _optional_):
  The number of searches performed in vector indexes. Each query vector counts
  as one search. In a cluster, each shard performs its own search, so the count
  is multiplied by the number of shards involved.
  This and the following `vector*` attributes are only present if the query
  uses a [vector index](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md).
- **vectorListsScanned** (integer, _optional_):
  The number of lists (Voronoi cells) scanned in vector indexes across all
  searches. Empty lists are skipped and not counted. This is at most the number
  of searches multiplied by `nProbe`.
- **vectorDistancesComputed** (integer, _optional_):
  The number of distance calculations between query vectors and indexed vectors
  during the scans of the lists. This equals the number of indexed vectors
  that were looked at.
- **vectorHeapUpdates** (integer, _optional_):
  The number of times an indexed vector entered the set of the closest vectors
  found so far (top-k heap) during the scans of the lists.
- **vectorCoarseSearchTime** (number, _optional_):
  The time in seconds spent on comparing query vectors against the centroids
  of vector indexes to select the lists to scan. The time is summed up over all
  searches, and in a cluster, over all shards. It can thus be higher than
  the wall-clock time.
- **vectorListScanTime** (number, _optional_):
  The time in seconds spent on scanning the selected lists of vector indexes.
  The time is summed up over all searches, and in a cluster, over all shards.
  It can thus be higher than the wall-clock time.

  See [Analyze vector search performance](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#analyze-vector-search-performance)
  for how to interpret the `vector*` statistics.
- **nodes** (array, _optional_): When the query is executed with the option `profile` set to at least `2`,
  then this value contains runtime statistics per query execution node.
  For a human-readable output you can execute `db._profileQuery(<query>, <bind-vars>)`
  in the _arangosh_.
  - **id** (integer):
  The execution node ID to correlate the statistics with the `plan` returned in
    the `extra` attribute.
  - **calls** (integer):
  The number of calls to this node.
  - **items** (integer):
  The number of items returned by this node. Items are the temporary results
    returned at this stage.
  - **runtime** (number):
  The execution time of this node in seconds.

