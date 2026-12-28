---
title: AQL query and cursor HTTP API
menuTitle: AQL queries
weight: 5
description: >-
  The HTTP interface for AQL queries lets you to execute, track, kill, explain, and
  validate queries written in ArangoDB's query language
---
## Cursors

Results of AQL queries are returned as cursors in order to batch the communication
between server and client. Each batch contains a number of documents and an
indication if the current batch is the final batch. Depending on the query, the
total number of documents in the result set may or may not be known in advance.

If the number of documents doesn't exceed the batch size, the full query result
is returned to the client in a single round-trip. If there are more documents,
then the first batch is returned to the client and the client needs to use the
cursor to retrieve the other batches.

In order to free up server resources, the client should delete a cursor as soon
as it is no longer needed.

### Single roundtrip

The server only transfers a certain number of result documents back to the
client in one roundtrip. This number is controllable by the client by setting
the `batchSize` attribute when issuing the query.

If the complete result can be transferred to the client in one go, the client
does not need to issue any further request. The client can check whether it has
retrieved the complete result set by checking the `hasMore` attribute of the
result set. If it is set to `false`, then the client has fetched the complete
result set from the server. In this case, no server-side cursor is created.

```js
> curl --data @- -X POST --dump - http://localhost:8529/_api/cursor
{ "query" : "FOR u IN users LIMIT 2 RETURN u", "count" : true, "batchSize" : 2 }

HTTP/1.1 201 Created
Content-type: application/json

{
  "hasMore" : false,
  "error" : false,
  "result" : [
    {
      "name" : "user1",
      "_rev" : "210304551",
      "_key" : "210304551",
      "_id" : "users/210304551"
    },
    {
      "name" : "user2",
      "_rev" : "210304552",
      "_key" : "210304552",
      "_id" : "users/210304552"
    }
  ],
  "code" : 201,
  "count" : 2
}
```

### Using a cursor

If the result set contains more documents than should be transferred in a single
roundtrip (i.e. as set via the `batchSize` attribute), the server returns
the first few documents and creates a temporary cursor. The cursor identifier
is also returned to the client. The server puts the cursor identifier
in the `id` attribute of the response object. Furthermore, the `hasMore`
attribute of the response object is set to `true`. This is an indication
for the client that there are additional results to fetch from the server.

**Examples**

Create and extract first batch:

```js
> curl --data @- -X POST --dump - http://localhost:8529/_api/cursor
{ "query" : "FOR u IN users LIMIT 5 RETURN u", "count" : true, "batchSize" : 2 }

HTTP/1.1 201 Created
Content-type: application/json

{
  "hasMore" : true,
  "error" : false,
  "id" : "26011191",
  "result" : [
    {
      "name" : "user1",
      "_rev" : "258801191",
      "_key" : "258801191",
      "_id" : "users/258801191"
    },
    {
      "name" : "user2",
      "_rev" : "258801192",
      "_key" : "258801192",
      "_id" : "users/258801192"
    }
  ],
  "code" : 201,
  "count" : 5
}
```

Extract next batch, still have more:

```js
> curl -X POST --dump - http://localhost:8529/_api/cursor/26011191

HTTP/1.1 200 OK
Content-type: application/json

{
  "hasMore" : true,
  "error" : false,
  "id" : "26011191",
  "result": [
    {
      "name" : "user3",
      "_rev" : "258801193",
      "_key" : "258801193",
      "_id" : "users/258801193"
    },
    {
      "name" : "user4",
      "_rev" : "258801194",
      "_key" : "258801194",
      "_id" : "users/258801194"
    }
  ],
  "code" : 200,
  "count" : 5
}
```

Extract next batch, done:

```js
> curl -X POST --dump - http://localhost:8529/_api/cursor/26011191

HTTP/1.1 200 OK
Content-type: application/json

{
  "hasMore" : false,
  "error" : false,
  "result" : [
    {
      "name" : "user5",
      "_rev" : "258801195",
      "_key" : "258801195",
      "_id" : "users/258801195"
    }
  ],
  "code" : 200,
  "count" : 5
}
```

Do not do this because `hasMore` now has a value of false:

```js
> curl -X POST --dump - http://localhost:8529/_api/cursor/26011191

HTTP/1.1 404 Not Found
Content-type: application/json

{
  "errorNum": 1600,
  "errorMessage": "cursor not found: disposed or unknown cursor",
  "error": true,
  "code": 404
}
```

The response object contains a `nextBatchId` attribute, except for the last batch
(when `hasMore` is `false`). If the `allowRetry` query option is set to `true`
and if retrieving a result batch fails because of a connection issue, you
can ask for that batch again using the `POST /_api/cursor/<cursor-id>/<batch-id>`
endpoint. The first batch has an ID of `1` and the value is incremented by 1
with every batch. Every result response except the last one also includes a
`nextBatchId` attribute, indicating the ID of the batch after the current.
You can remember and use this batch ID should retrieving the next batch fail.

```js
> curl --data @- -X POST --dump - http://localhost:8529/_api/cursor
{ "query": "FOR i IN 1..5 RETURN i", "batchSize": 2, "options": { "allowRetry": true } }

HTTP/1.1 201 Created
Content-type: application/json

{
  "result":[1,2],
  "hasMore":true,
  "id":"3517",
  "nextBatchId":2,
  "cached":false,
  "error":false,
  "code":201
}
```

Fetching the second batch would look like this:

```js
> curl -X POST --dump - http://localhost:8529/_api/cursor/3517
```

Assuming the above request fails because of a connection issue but advances the
cursor nonetheless, you can retry fetching the batch using the `nextBatchId` of
the first request (`2`):

```js
curl -X POST --dump http://localhost:8529/_api/cursor/3517/2

{
  "result":[3,4],
  "hasMore":true,
  "id":"3517",
  "nextBatchId":3,
  "cached":false,
  "error":false,
  "code":200
}
```

To allow refetching of the last batch of the query, the server cannot
automatically delete the cursor. After the first attempt of fetching the last
batch, the server would normally delete the cursor to free up resources. As you
might need to reattempt the fetch, it needs to keep the final batch when the
`allowRetry` option is enabled. Once you successfully received the last batch,
you should call the `DELETE /_api/cursor/<cursor-id>` endpoint so that the
server doesn't unnecessarily keep the batch until the cursor times out
(`ttl` query option).

```js
curl -X POST --dump http://localhost:8529/_api/cursor/3517/3

{
  "result":[5],
  "hasMore":false,
  "id":"3517",
  "cached":false,
  "error":false,
  "code":200
}

curl -X DELETE --dump http://localhost:8529/_api/cursor/3517

{
  "id":"3517",
  "error":false,
  "code":202
}
```

If you are no longer interested in the results of a query, you can call the
`DELETE /_api/cursor/<cursor-id>` endpoint as long as a cursor exists to discard
the cursor, even before you requested the last batch.

## Execute AQL queries

### Create a cursor

```openapi
paths:
  /_db/{database-name}/_api/cursor:
    post:
      operationId: createAqlQueryCursor
      description: |
        Submits an AQL query for execution in the current database. The server returns
        a result batch and may indicate that further batches need to be fetched using
        a cursor identifier.

        The query details include the query string plus optional query options and
        bind parameters. These values need to be passed in a JSON representation in
        the body of the POST request.
      x-rbac-predefined-roles:
        - coredb-reader: Only for queries that don't modify data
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
        - name: x-arango-allow-dirty-read
          in: header
          required: false
          description: |
            Set this header to `true` to allow the Coordinator to ask any shard replica for
            the data, not only the shard leader. This may result in "dirty reads".

            The header is ignored if this operation is part of a Stream Transaction
            (`x-arango-trx-id` header). The header set when creating the transaction decides
            about dirty reads for the entire transaction, not the individual read operations.
          schema:
            type: boolean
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
              type: object
              required:
                - query
              properties:
                # Purposefully undocumented:
                #   forceOneShardAttributeValue
                query:
                  description: |
                    The AQL query string to execute.
                  type: string
                count:
                  description: |
                    Whether the number of documents in the result set should be returned in
                    the `count` attribute of the result.
                    Calculating this count might have a performance impact for some queries
                    in the future, so this option is turned off by default and `count`
                    is only returned when requested.
                  type: boolean
                  default: false
                batchSize:
                  description: |
                    The maximum number of result documents to be transferred from
                    the server to the client in one roundtrip. If this attribute is
                    not set, a server-controlled default value will be used. A `batchSize` value of
                    `0` is disallowed.
                  type: integer
                  default: 1000
                ttl:
                  description: |
                    The time-to-live for the cursor (in seconds). If the result set is small enough
                    (less than or equal to `batchSize`) then results are returned right away.
                    Otherwise they are stored in memory and will be accessible via the cursor with
                    respect to the `ttl`. The cursor will be removed on the server automatically
                    after the specified amount of time. This is useful to ensure garbage collection
                    of cursors that are not fully fetched by clients.

                    The time-to-live is renewed upon every access to the cursor.

                    Default: Controlled by the [`--query.registry-ttl` startup option](../../../components/arangodb-server/options.md#--queryregistry-ttl).
                    If not set, the defaults are 30 seconds for single servers and 600 seconds for
                    Coordinators of a cluster deployment.
                  type: number
                memoryLimit:
                  description: |
                    The maximum amount of memory (in bytes) that the query is allowed to
                    use. If set, then the query fails with error "resource limit exceeded" in
                    case it allocates too much memory. A value of `0` indicates that there is
                    no memory limit, but the [`--query.global-memory-limit` startup option](../../../components/arangodb-server/options.md#--queryglobal-memory-limit)
                    may still limit it.

                    Default: You can configure a default per-query memory limit with the
                    [`--query.memory-limit` startup option](../../../components/arangodb-server/options.md#--querymemory-limit). You can only increase
                    this default memory limit if `--query.memory-limit-override`
                    is enabled.
                  type: integer
                bindVars:
                  description: |
                    An object with key/value pairs representing the bind parameters.
                    For a bind variable `@var` in the query, specify the value using an attribute
                    with the name `var`. For a collection bind variable `@@coll`, use `@coll` as the
                    attribute name. For example: `"bindVars": { "var": 42, "@coll": "products" }`.
                  type: object
                options:
                  description: |
                    key/value object with extra options for the query.
                  type: object
                  properties:
                    fullCount:
                      description: |
                        If set to `true` and the query contains a `LIMIT` clause, then the
                        result will have an `extra` attribute with the sub-attributes `stats`
                        and `fullCount`, `{ ... , "extra": { "stats": { "fullCount": 123 } } }`.
                        The `fullCount` attribute will contain the number of documents in the result before the
                        last top-level LIMIT in the query was applied. It can be used to count the number of
                        documents that match certain filter criteria, but only return a subset of them, in one go.
                        It is thus similar to MySQL's *SQL_CALC_FOUND_ROWS* hint. Note that setting the option
                        will disable a few LIMIT optimizations and may lead to more documents being processed,
                        and thus make queries run longer. Note that the `fullCount` attribute may only
                        be present in the result if the query has a top-level LIMIT clause and the LIMIT
                        clause is actually used in the query.
                      type: boolean
                      default: false
                    fillBlockCache:
                      description: |
                        If set to `true`, then the query stores the data it
                        reads via the RocksDB storage engine in the RocksDB block cache. This is usually
                        the desired behavior. The option can be set to `false` for queries that are
                        known to either read a lot of data which would thrash the block cache, or for queries
                        that read data which are known to be outside of the hot set. By setting the option
                        to `false`, data read by the query does not make it into the RocksDB block cache if
                        not already in there, thus leaving more room for the actual hot set.
                      type: boolean
                      default: true
                    maxNumberOfPlans:
                      description: |
                        Limits the maximum number of plans that are created by the AQL query optimizer.

                        Default: Controlled by the [`--query.optimizer-max-plans` startup option](../../../components/arangodb-server/options.md#--queryoptimizer-max-plans).
                      type: integer
                    maxNodesPerCallstack:
                      description: |
                        The number of execution nodes in the query plan after that stack splitting is
                        performed to avoid a potential stack overflow.

                        This option is only useful for testing and debugging and normally does not need
                        any adjustment.

                        Default: Controlled by the [`--query.max-nodes-per-callstack` startup option](../../../components/arangodb-server/options.md#--querymax-nodes-per-callstack).
                      type: integer
                    maxWarningCount:
                      description: |
                        Limits the number of warnings a query can return.
                        You can increased or decreased the number with this option.
                      type: integer
                      default: 10
                    failOnWarning:
                      description: |
                        If set to `true`, the query throws an exception and aborts instead of producing
                        a warning. You should use this option during development to catch potential issues
                        early. When the attribute is set to `false`, warnings are not propagated to
                        exceptions and are returned with the query result.

                        Default: Controlled by the [`--query.fail-on-warning` startup option](../../../components/arangodb-server/options.md#--queryfail-on-warning),
                        so you don't need to set it on a per-query basis.
                      type: boolean
                    allowRetry:
                      description: |
                        Set this option to `true` to make it possible to retry
                        fetching the latest batch from a cursor.

                        If retrieving a result batch fails because of a connection issue, you can ask
                        for that batch again using the `POST /_api/cursor/<cursor-id>/<batch-id>`
                        endpoint. The first batch has an ID of `1` and the value is incremented by 1
                        with every batch. Every result response except the last one also includes a
                        `nextBatchId` attribute, indicating the ID of the batch after the current.
                        You can remember and use this batch ID should retrieving the next batch fail.

                        You can only request the latest batch again (or the next batch).
                        Earlier batches are not kept on the server-side.
                        Requesting a batch again does not advance the cursor.

                        You can also call this endpoint with the next batch identifier, i.e. the value
                        returned in the `nextBatchId` attribute of a previous request. This advances the
                        cursor and returns the results of the next batch. This is only supported if there
                        are more results in the cursor (i.e. `hasMore` is `true` in the latest batch).

                        From v3.11.1 onward, you may use the `POST /_api/cursor/<cursor-id>/<batch-id>`
                        endpoint even if the `allowRetry` attribute is `false` to fetch the next batch,
                        but you cannot request a batch again unless you set it to `true`.

                        To allow refetching of the very last batch of the query, the server cannot
                        automatically delete the cursor. After the first attempt of fetching the last
                        batch, the server would normally delete the cursor to free up resources. As you
                        might need to reattempt the fetch, it needs to keep the final batch when the
                        `allowRetry` option is enabled. Once you successfully received the last batch,
                        you should call the `DELETE /_api/cursor/<cursor-id>` endpoint so that the
                        server doesn't unnecessarily keep the batch until the cursor times out
                        (`ttl` query option).
                      type: boolean
                      default: false
                    stream:
                      description: |
                        Can be enabled to execute the query lazily. If set to `true`, then the query is
                        executed as long as necessary to produce up to `batchSize` results. These
                        results are returned immediately and the query is suspended until the client
                        asks for the next batch (if there are more results). Depending on the query
                        this can mean that the first results will be available much faster and that
                        less memory is needed because the server only needs to store a subset of
                        results at a time. Read-only queries can benefit the most, unless `SORT`
                        without index or `COLLECT` are involved that make it necessary to process all
                        documents before a partial result can be returned. It is advisable to only use
                        this option for queries without exclusive locks.

                        Remarks:
                        - The query will hold resources until it ends (such as RocksDB snapshots, which
                          prevents compaction to some degree). Writes will be in memory until the query
                          is committed.
                        - If existing documents are modified, then write locks are held on these
                          documents and other queries trying to modify the same documents will fail
                          because of this conflict.
                        - A streaming query may fail late because of a conflict or for other reasons
                          after some batches were already returned successfully, possibly rendering the
                          results up to that point meaningless.
                        - The query options `cache`, `count` and `fullCount` are not supported for
                          streaming queries.
                        - Query statistics, profiling data and warnings are delivered as part of the
                          last batch.

                        If the `stream` option is `false`, then the complete result of the
                        query is calculated before any of it is returned to the client. The server
                        stores the full result in memory (on the contacted Coordinator if in a cluster).
                        All other resources are freed immediately (locks, RocksDB snapshots). The query
                        will fail before it returns results in case of a conflict.
                      type: boolean
                      default: false
                    cache:
                      description: |
                        Whether the [AQL query results cache](../../../aql/execution-and-performance/caching-query-results.md)
                        shall be used for adding as well as for retrieving results.

                        If the query cache mode is set to `demand` and you set the `cache` query option
                        to `true` for a query, then its query result is cached if it's eligible for
                        caching. If the query cache mode is set to `on`, query results are automatically
                        cached if they are eligible for caching unless you set the `cache` option to `false`.

                        If you set the `cache` option to `false`, then any query cache lookup is skipped
                        for the query. If you set it to `true`, the query cache is checked for a cached result
                        **if** the query cache mode is either set to `on` or `demand`.

                        Default: Controlled by the [`--query.cache-mode` startup option](../../../components/arangodb-server/options.md#--querycache-mode).
                      type: boolean
                    usePlanCache:
                      description: |
                        <small>Introduced in: v3.12.4</small>

                        Set this option to `true` to utilize a cached query plan or add the execution plan
                        of this query to the cache if it's not in the cache yet. Otherwise, the plan cache
                        is bypassed.
                        
                        Query plan caching can reduce the total time for processing queries by avoiding
                        to parse, plan, and optimize queries over and over again that effectively have
                        the same execution plan with at most some changes to bind parameter values.
                        
                        An error is raised if a query doesn't meet the requirements for plan caching.
                        See [Cache eligibility](../../../aql/execution-and-performance/caching-query-plans.md#cache-eligibility)
                        for details.
                      type: boolean
                      default: false
                    spillOverThresholdMemoryUsage:
                      description: |
                        This option allows queries to store intermediate and final results temporarily
                        on disk if the amount of memory used (in bytes) exceeds the specified value.
                        This is used for decreasing the memory usage during the query execution.

                        This option only has an effect on queries that use the `SORT` operation but
                        without a `LIMIT`, and if you enable the spillover feature by setting a path
                        for the directory to store the temporary data in with the
                        [`--temp.intermediate-results-path` startup option](../../../components/arangodb-server/options.md#--tempintermediate-results-path).

                        Default: 128 MiB, respectively the value of the
                        [`--temp.intermediate-results-spillover-threshold-memory-usage` startup option](../../../components/arangodb-server/options.md#--tempintermediate-results-spillover-threshold-memory-usage).

                        {{</* info */>}}
                        Spilling data from RAM onto disk is an experimental feature and is turned off
                        by default. The query results are still built up entirely in RAM on Coordinators
                        and single servers for non-streaming queries. To avoid the buildup of
                        the entire query result in RAM, use a streaming query (see the `stream` option).
                        {{</* /info */>}}
                      type: integer
                    spillOverThresholdNumRows:
                      description: |
                        This option allows queries to store intermediate and final results temporarily
                        on disk if the number of rows produced by the query exceeds the specified value.
                        This is used for decreasing the memory usage during the query execution. In a
                        query that iterates over a collection that contains documents, each row is a
                        document, and in a query that iterates over temporary values
                        (i.e. `FOR i IN 1..100`), each row is one of such temporary values.

                        This option only has an effect on queries that use the `SORT` operation but
                        without a `LIMIT`, and if you enable the spillover feature by setting a path
                        for the directory to store the temporary data in with the
                        [`--temp.intermediate-results-path` startup option](../../../components/arangodb-server/options.md#--tempintermediate-results-path).

                        Default: 5 million rows, respectively the value of the
                        [`--temp.intermediate-results-spillover-threshold-num-rows` startup option](../../../components/arangodb-server/options.md#--tempintermediate-results-spillover-threshold-num-rows).

                        {{</* info */>}}
                        Spilling data from RAM onto disk is an experimental feature and is turned off
                        by default. The query results are still built up entirely in RAM on Coordinators
                        and single servers for non-streaming queries. To avoid the buildup of
                        the entire query result in RAM, use a streaming query (see the `stream` option).
                        {{</* /info */>}}
                      type: integer
                    optimizer:
                      description: |
                        Options related to the query optimizer.
                      type: object
                      properties:
                        rules:
                          description: |
                            A list of optimizer rules, telling the optimizer to
                            include or exclude specific rules. See the
                            [List of optimizer rules](../../../aql/execution-and-performance/query-optimization.md#list-of-optimizer-rules).

                            To disable a rule, prefix its name with `-`. To enable a rule,
                            prefix it with `+`. There is also a pseudo-rule `all` that
                            matches all optimizer rules. `-all` disables all rules.
                          type: array
                          items:
                            type: string
                    profile:
                      description: |
                        If set to `true` or `1`, then the additional query profiling information is returned
                        in the `profile` sub-attribute of the `extra` return attribute, unless the query result
                        is served from the query results cache. If set to `2`, the query includes execution stats
                        per query plan node in `stats.nodes` sub-attribute of the `extra` return attribute.
                        Additionally, the query plan is returned in the `extra.plan` sub-attribute.
                      type: integer
                      default: 0
                    satelliteSyncWait:
                      description: |
                        How long a DB-Server has time (in seconds) to bring the SatelliteCollections
                        involved in the query into sync. When the maximal time is reached, the query is stopped.
                      type: number
                      default: 60.0
                    maxRuntime:
                      description: |
                        The query has to be executed within the given runtime or it is killed.
                        The value is specified in seconds. A value of `0.0` means no timeout.
                        
                        Default: Controlled by the [`--query.max-runtime` startup option](../../../components/arangodb-server/options.md#--querymax-runtime).
                      type: number
                    maxDNFConditionMembers:
                      description: |
                        A threshold for the maximum number of `OR` sub-nodes in the internal
                        representation of an AQL `FILTER` condition.

                        Yon can use this option to limit the computation time and memory usage when
                        converting complex AQL `FILTER` conditions into the internal DNF
                        (disjunctive normal form) format. `FILTER` conditions with a lot of logical
                        branches (`AND`, `OR`, `NOT`) can take a large amount of processing time and
                        memory. This query option limits the computation time and memory usage for
                        such conditions.

                        Once the threshold value is reached during the DNF conversion of a `FILTER`
                        condition, the conversion is aborted, and the query continues with a simplified
                        internal representation of the condition, which **cannot be used for index lookups**.

                        Default: Controlled by the [`--query.max-dnf-condition-members` startup option](../../../components/arangodb-server/options.md#--querymax-dnf-condition-members)
                        to set the threshold globally instead of per query.
                      type: integer
                    maxTransactionSize:
                      description: |
                        The transaction size limit in bytes.

                        Default: Controlled by the [`--rocksdb.max-transaction-size` startup option](../../../components/arangodb-server/options.md#--rocksdbmax-transaction-size).
                      type: integer
                    intermediateCommitSize:
                      description: |
                        The maximum total size of operations after which an intermediate commit is performed
                        automatically.

                        Default: Controlled by [`--rocksdb.intermediate-commit-size` startup option](../../../components/arangodb-server/options.md#--rocksdbintermediate-commit-size).
                      type: integer
                    intermediateCommitCount:
                      description: |
                        The maximum number of operations after which an intermediate commit is performed
                        automatically.

                        Default: Controlled by the [`--rocksdb.intermediate-commit-count` startup option](../../../components/arangodb-server/options.md#--rocksdbintermediate-commit-count).
                      type: integer
                    skipInaccessibleCollections:
                      description: |
                        Let AQL queries (especially graph traversals) treat collections to which a user
                        has no access rights for as if these collections are empty. Instead of returning a
                        forbidden access error, your queries execute normally. This is intended to help
                        with certain use-cases: A graph contains several collections and different users
                        execute AQL queries on that graph. You can naturally limit the accessible
                        results by changing the access rights of users on collections.
                      type: boolean
                      default: false
                    allowDirtyReads:
                      description: |
                        If you set this option to `true` and execute the query against a cluster
                        deployment, then the Coordinator is allowed to read from any shard replica and
                        not only from the leader.

                        You may observe data inconsistencies (dirty reads) when reading from followers,
                        namely obsolete revisions of documents because changes have not yet been
                        replicated to the follower, as well as changes to documents before they are
                        officially committed on the leader.

                        The option is ignored if this operation is part of a Stream Transaction
                        (`x-arango-trx-id` header). The `x-arango-allow-dirty-read` header set
                        when creating the transaction decides about dirty reads for the entire
                        transaction, not the individual read operations.
                      type: boolean
                      default: false
                    matchStatement:
                      description: |
                        Set this option to `"experimental"` to enable the experimental
                        [`MATCH` operation](../../../aql/high-level-operations/match.md) for the query.
                        Queries that use `MATCH` fail with error `9` (not implemented) unless
                        you set this option.
                      type: string
                      enum: ["experimental"]
      responses:
        '201':
          description: |
            is returned if the result set can be created by the server.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - result
                  - hasMore
                  - cached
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
                  result:
                    description: |
                      An array of result documents for the current batch
                      (might be empty if the query has no results).
                    type: array
                  hasMore:
                    description: |
                      A boolean indicator whether there are more results
                      available for the cursor on the server.

                      Note that even if `hasMore` returns `true`, the next call might still return no
                      documents. Once `hasMore` is `false`, the cursor is exhausted and the client
                      can stop asking for more results.
                    type: boolean
                  count:
                    description: |
                      The total number of result documents available (only
                      available if the query was executed with the `count` attribute set).
                    type: integer
                  id:
                    description: |
                      The ID of the cursor for fetching more result batches.
                    type: string
                  nextBatchId:
                    description: |
                      Only set if the `allowRetry` query option is enabled in v3.11.0.
                      From v3.11.1 onward, this attribute is always set, except in the last batch.

                      The ID of the batch after the current one. The first batch has an ID of `1` and
                      the value is incremented by 1 with every batch. You can remember and use this
                      batch ID should retrieving the next batch fail. Use the
                      `POST /_api/cursor/<cursor-id>/<batch-id>` endpoint to ask for the batch again.
                      You can also request the next batch.
                    type: string
                  extra:
                    description: |
                      An optional JSON object with extra information about the query result.

                      For cursors with the `stream` option enabled, this attribute is only
                      delivered as part of the last batch. Otherwise, it is included in
                      every batch.
                    type: object
                    required:
                      - warnings
                      - stats
                    properties:
                      warnings:
                        description: |
                          A list of query warnings.
                        type: array
                        items:
                          type: object
                          required:
                            - code
                            - message
                          properties:
                            code:
                              description: |
                                An error code.
                              type: integer
                            message:
                              description: |
                                A description of the problem.
                              type: string
                      stats:
                        description: |
                          An object with query statistics.
                        type: object
                        required:
                          - writesExecuted
                          - writesIgnored
                          - documentLookups
                          - seeks
                          - scannedFull
                          - scannedIndex
                          - searchParallelism
                          - cursorsCreated
                          - cursorsRearmed
                          - cacheHits
                          - cacheMisses
                          - filtered
                          - httpRequests
                          - executionTime
                          - peakMemoryUsage
                          - intermediateCommits
                        properties:
                          writesExecuted:
                            description: |
                              The total number of data-modification operations successfully executed.
                            type: integer
                          writesIgnored:
                            description: |
                              The total number of data-modification operations that were unsuccessful,
                              but have been ignored because of the `ignoreErrors` query option.
                            type: integer
                          documentLookups:
                            description: |
                              The number of real document lookups caused by late materialization
                              as well as `IndexNode`s that had to load document attributes not covered
                              by the index. This is how many documents had to be fetched from storage after
                              an index scan that initially covered the attribute access for these documents.
                            type: integer
                          seeks:
                            description: |
                              The number of seek calls done by RocksDB iterators for merge joins
                              (`JoinNode` in the execution plan).
                            type: integer
                          scannedFull:
                            description: |
                              The total number of documents iterated over when scanning a collection
                              without an index. Documents scanned by subqueries are included in the result, but
                              operations triggered by built-in AQL functions are not.
                            type: integer
                          scannedIndex:
                            description: |
                              The total number of documents iterated over when scanning a collection using
                              an index. Documents scanned by subqueries are included in the result, but operations
                              triggered by built-in AQL functions are not.
                            type: integer
                          searchParallelism:
                            description: |
                              <small>Introduced in: v3.12.9</small>

                              The number of threads used by ArangoSearch for this query.
                            type: integer
                          cursorsCreated:
                            description: |
                              The total number of cursor objects created during query execution. Cursor
                              objects are created for index lookups.
                            type: integer
                          cursorsRearmed:
                            description: |
                              The total number of times an existing cursor object was repurposed.
                              Repurposing an existing cursor object is normally more efficient compared to destroying an
                              existing cursor object and creating a new one from scratch.
                            type: integer
                          cacheHits:
                            description: |
                              The total number of index entries read from in-memory caches for indexes
                              of type edge or persistent. This value is only non-zero when reading from indexes
                              that have an in-memory cache enabled, and when the query allows using the in-memory
                              cache (i.e. using equality lookups on all index attributes).
                            type: integer
                          cacheMisses:
                            description: |
                              The total number of cache read attempts for index entries that could not
                              be served from in-memory caches for indexes of type edge or persistent. This value
                              is only non-zero when reading from indexes that have an in-memory cache enabled, the
                              query allows using the in-memory cache (i.e. using equality lookups on all index attributes)
                              and the looked-up values are not present in the cache.
                            type: integer
                          filtered:
                            description: |
                              The total number of documents removed after executing a filter condition
                              in a `FilterNode` or another node that post-filters data. Note that nodes of the
                              `IndexNode` type can also filter documents by selecting only the required index range
                              from a collection, and the `filtered` value only indicates how much filtering was done by a
                              post filter in the `IndexNode` itself or following `FilterNode` nodes.
                              Nodes of the `EnumerateCollectionNode` and `TraversalNode` types can also apply
                              filter conditions and can report the number of filtered documents.
                            type: integer
                          httpRequests:
                            description: |
                              The total number of cluster-internal HTTP requests performed.
                            type: integer
                          fullCount:
                            description: |
                              The total number of documents that matched the search condition if the query's
                              final top-level `LIMIT` operation were not present.
                              This attribute may only be returned if the `fullCount` option was set when starting the
                              query and only contains a sensible value if the query contains a `LIMIT` operation on
                              the top level.
                            type: integer
                          executionTime:
                            description: |
                              The query execution time (wall-clock time) in seconds.
                            type: number
                          peakMemoryUsage:
                            description: |
                              The maximum memory usage of the query while it was running. In a cluster,
                              the memory accounting is done per shard, and the memory usage reported is the peak
                              memory usage value from the individual shards.
                              Note that to keep things lightweight, the per-query memory usage is tracked on a relatively
                              high level, not including any memory allocator overhead nor any memory used for temporary
                              results calculations (e.g. memory allocated/deallocated inside AQL expressions and function
                              calls).
                            type: integer
                          intermediateCommits:
                            description: |
                              The number of intermediate commits performed by the query. This is only non-zero
                              for write queries, and only for queries that reached either the `intermediateCommitSize`
                              or `intermediateCommitCount` thresholds. Note: in a cluster, intermediate commits can happen
                              on each participating DB-Server.
                            type: integer
                          vectorSearches:
                            description: |
                              The number of searches performed in vector indexes, one for
                              each query vector and shard. The `vector*` attributes are
                              only present if the query uses a vector index.
                            type: integer
                          vectorListsScanned:
                            description: |
                              The number of non-empty lists (Voronoi cells) scanned in
                              vector indexes across all searches. This is at most the
                              number of searches multiplied by `nProbe`.
                            type: integer
                          vectorDistancesComputed:
                            description: |
                              The number of distance calculations between query vectors
                              and indexed vectors during the scans of the lists.
                            type: integer
                          vectorHeapUpdates:
                            description: |
                              The number of times an indexed vector entered the set of
                              the closest vectors found so far (top-k heap) during the
                              scans of the lists.
                            type: integer
                          vectorCoarseSearchTime:
                            description: |
                              The time in seconds spent on comparing query vectors against
                              the centroids to select the lists to scan, summed up over all
                              searches and shards.
                            type: number
                          vectorListScanTime:
                            description: |
                              The time in seconds spent on scanning the selected lists,
                              summed up over all searches and shards.
                            type: number
                          nodes:
                            description: |
                              When the query is executed with the `profile` option set to at least `2`,
                              then this attribute contains runtime statistics per query execution node.
                              For a human-readable output, you can execute
                              `db._profileQuery(<query>, <bind-vars>)` in _arangosh_.
                            type: array
                            items:
                              type: object
                              required:
                                - id
                                - calls
                                - parallel
                                - items
                                - filtered
                                - runtime
                                - fetching
                              properties:
                                id:
                                  description: |
                                    The execution node ID to correlate the statistics with the `plan` returned in
                                    the `extra` attribute.
                                  type: integer
                                calls:
                                  description: |
                                    The number of calls to this node.
                                  type: integer
                                parallel:
                                  description: |
                                    The number of calls to this node that were executed in parallel
                                    (asynchronous prefetching).
                                  type: integer
                                items:
                                  description: |
                                    The number of items returned by this node. Items are the temporary results
                                    returned at this stage.
                                  type: integer
                                filtered:
                                  description: |
                                    The number of rows filtered away by this node. Only some types of
                                    nodes report this, it is `0` for others.
                                  type: integer
                                runtime:
                                  description: |
                                    The execution time of this node in seconds, including the time
                                    spent on fetching data from the preceding nodes (`fetching`).
                                  type: number
                                fetching:
                                  description: |
                                    The time in seconds that this node spent on fetching data from
                                    the preceding nodes.
                                  type: number
                      profile:
                        description: |
                          The duration of the different query execution phases in seconds.
                        type: object
                        required:
                          - initializing
                          - parsing
                          - optimizing ast
                          - loading collections
                          - instantiating plan
                          - optimizing plan
                          - instantiating executors
                          - executing
                          - finalizing
                        properties:
                          initializing:
                            description: ''
                            type: number
                          parsing:
                            description: ''
                            type: number
                          optimizing ast:
                            description: ''
                            type: number
                          loading collections:
                            description: ''
                            type: number
                          instantiating plan:
                            description: ''
                            type: number
                          optimizing plan:
                            description: ''
                            type: number
                          instantiating executors:
                            description: ''
                            type: number
                          executing:
                            description: ''
                            type: number
                          finalizing:
                            description: ''
                            type: number
                      plan:
                        description: |
                          The execution plan.
                        type: object
                        required:
                          - nodes
                          - rules
                          - collections
                          - variables
                          - estimatedCost
                          - estimatedNrItems
                          - isModificationQuery
                        properties:
                          nodes:
                            description: |
                              A nested list of the execution plan nodes.
                            type: array
                            items:
                              type: object
                          rules:
                            description: |
                              A list with the names of the applied optimizer rules.
                            type: array
                            items:
                              type: string
                          collections:
                            description: |
                              A list of the collections involved in the query. The list only includes the
                              collections that can statically be determined at query compile time.
                            type: array
                            items:
                              type: object
                              required:
                                - name
                                - type
                              properties:
                                name:
                                  description: |
                                    The collection name.
                                  type: string
                                type:
                                  description: |
                                    How the collection is used.
                                  type: string
                                  enum: [read, write, exclusive]
                          variables:
                            description: |
                              All of the query variables, including user-created and internal ones.
                            type: array
                            items:
                              type: object
                          estimatedCost:
                            description: |
                              The estimated cost of the query.
                            type: number
                          estimatedNrItems:
                            description: |
                              The estimated number of results.
                            type: integer
                          asyncPrefetchNodes:
                            description: |
                              The number of execution nodes that can prefetch data asynchronously.
                            type: integer
                          isModificationQuery:
                            description: |
                              Whether the query contains write operations.
                            type: boolean
                  cached:
                    description: |
                      A boolean flag indicating whether the query result was served
                      from the query results cache or not. If the query result is served from the query
                      cache, the `extra` attribute in the response does not contain the `stats`
                      and `profile` sub-attributes.
                    type: boolean
                  planCacheKey:
                    description: |
                      <small>Introduced in: v3.12.4</small>

                      The key of the plan cache entry. This attribute is only
                      present if a cached query execution plan has been used.
                    type: string
        '400':
          description: |
            The JSON representation is malformed, the query specification is
            missing from the request, or the query is invalid.

            The body of the response contains a JSON object with additional error
            details.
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

                      If the query specification is complete, the server will process the query. If an
                      error occurs during query processing, the server will respond with *HTTP 400*.
                      Again, the body of the response will contain details about the error.
                    type: string
        '404':
          description: |
            A non-existing collection is accessed in the query.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction but the transaction ID specified in the
            `x-arango-trx-id` header is unknown to the server.
        '405':
          description: |
            An unsupported HTTP method is used.
        '410':
          description: |
            A server which processes the query or the leader of a shard which is used
            in the query stops responding, but the connection has not been closed.

            This error also occurs if you try to run this operation as part of a
            Stream Transaction that has just been canceled or timed out.
        '500':
          description: |
            The query is not eligible for plan caching, but the `usePlanCache`
            option is enabled.
        '503':
          description: |
            A server which processes the query or the leader of a shard which is used
            in the query is down, either for going through a restart, a failure, or
            connectivity issues.
      tags:
        - Queries
```

**Examples**

```curl
---
description: |-
  Execute a query and extract the result in a single go
name: RestCursorCreateCursorForLimitReturnSingle
---
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({"hello1":"world1"});
db.products.save({"hello2":"world1"});

var url = "/_api/cursor";
var body = {
  query: "FOR p IN products LIMIT 2 RETURN p",
  count: true,
  batchSize: 2
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  Execute a query and extract a part of the result
name: RestCursorCreateCursorForLimitReturn
---
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({"hello1":"world1"});
db.products.save({"hello2":"world1"});
db.products.save({"hello3":"world1"});
db.products.save({"hello4":"world1"});
db.products.save({"hello5":"world1"});

var url = "/_api/cursor";
var body = {
  query: "FOR p IN products LIMIT 5 RETURN p",
  count: true,
  batchSize: 2
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  Using the query option "fullCount"
name: RestCursorCreateCursorOption
---
var url = "/_api/cursor";
var body = {
  query: "FOR i IN 1..1000 FILTER i > 500 LIMIT 10 RETURN i",
  count: true,
  options: {
    fullCount: true
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);

logJsonResponse(response);
```

```curl
---
description: |-
  Enabling and disabling optimizer rules
name: RestCursorOptimizerRules
---
var url = "/_api/cursor";
var body = {
  query: "FOR i IN 1..10 LET a = 1 LET b = 2 FILTER a + b == 3 RETURN i",
  count: true,
  options: {
    maxNumberOfPlans: 1,
    optimizer: {
      rules: [ "-all", "+remove-unnecessary-filters" ]
    }
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);

logJsonResponse(response);
```

```curl
---
description: |-
  Execute instrumented query and return result together with
  execution plan and profiling information
name: RestCursorProfileQuery
---
var url = "/_api/cursor";
var body = {
  query: "LET s = SLEEP(0.25) LET t = SLEEP(0.5) RETURN 1",
  count: true,
  options: {
    profile: 2
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);

logJsonResponse(response);
```

```curl
---
description: |-
  Execute a data-modification query and retrieve the number of
  modified documents
name: RestCursorDeleteQuery
---
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({"hello1":"world1"});
db.products.save({"hello2":"world1"});

var url = "/_api/cursor";
var body = {
  query: "FOR p IN products REMOVE p IN products"
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);
assert(response.parsedBody.extra.stats.writesExecuted === 2);
assert(response.parsedBody.extra.stats.writesIgnored === 0);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  Execute a data-modification query with option `ignoreErrors`
name: RestCursorDeleteIgnore
---
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({ _key: "foo" });

var url = "/_api/cursor";
var body = {
  query: "REMOVE 'bar' IN products OPTIONS { ignoreErrors: true }"
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 201);
assert(response.parsedBody.extra.stats.writesExecuted === 0);
assert(response.parsedBody.extra.stats.writesIgnored === 1);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  The following example appends a value to the array `arr` of the document
  with key `test` in the collection `documents`. The normal update behavior of the
  `UPDATE` operation is to replace the array attribute completely, but using the
  `PUSH()` function allows you to append to the array:
name: RestCursorModifyArray
---
var cn = "documents";
db._drop(cn);
db._create(cn);

db.documents.save({ _key: "test", arr: [1, 2, 3] });

var url = "/_api/cursor";
var body = {
  query: "FOR doc IN documents FILTER doc._key == @myKey UPDATE doc._key WITH { arr: PUSH(doc.arr, @value) } IN documents RETURN NEW",
  bindVars: { myKey: "test", value: 42 }
};

var response = logCurlRequest('POST', url, body);
assert(response.code === 201);
logJsonResponse(response);

db._drop(cn);
```

```curl
---
description: |-
  To set a memory limit for the query, the `memoryLimit` option can be passed to
  the server.

  The memory limit specifies the maximum number of bytes that the query is
  allowed to use. When a single AQL query reaches the specified limit value,
  the query is aborted with a *resource limit exceeded* exception. In a
  cluster, the memory accounting is done per server, so the limit value is
  effectively a memory limit per query per server.

  If no memory limit is specified, then the server default value (controlled by
  startup option `--query.memory-limit`) is used for restricting the maximum amount
  of memory the query can use. A memory limit value of `0` means that the maximum
  amount of memory for the query is not restricted.
name: RestCursorMemoryLimit
---
var url = "/_api/cursor";
var body = {
  query: "FOR i IN 1..100000 SORT i RETURN i",
  memoryLimit: 100000
}
var response = logCurlRequest('POST', url, body);
assert(response.code === 500);
logJsonResponse(response);
```

```curl
---
description: |-
  Bad query - Missing body
name: RestCursorCreateCursorMissingBody
---
var url = "/_api/cursor";

var response = logCurlRequest('POST', url, '');

assert(response.code === 400);

logJsonResponse(response);
```

```curl
---
description: |-
  Bad query - Unknown collection
name: RestCursorCreateCursorUnknownCollection
---
var url = "/_api/cursor";
var body = {
  query: "FOR u IN unknowncoll LIMIT 2 RETURN u",
  count: true,
  batchSize: 2
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 404);

logJsonResponse(response);
```

```curl
---
description: |-
  Bad query - Execute a data-modification query that attempts to remove a non-existing
  document
name: RestCursorDeleteQueryFail
---
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({ _key: "bar" });

var url = "/_api/cursor";
var body = {
  query: "REMOVE 'foo' IN products"
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 404);

logJsonResponse(response);
db._drop(cn);
```

### Read the next batch from a cursor

```openapi
paths:
  /_db/{database-name}/_api/cursor/{cursor-identifier}:
    post:
      operationId: getNextAqlQueryCursorBatch
      description: |
        If the cursor is still alive, returns an object with the next query result batch.

        If the cursor is not fully consumed, the time-to-live for the cursor
        is renewed by this API call.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: cursor-identifier
          in: path
          required: true
          description: |
            The name of the cursor
          schema:
            type: string
      responses:
        '200':
          description: |
            Successfully fetched the batch.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - result
                  - hasMore
                  - cached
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
                  result:
                    description: |
                      An array of result documents for the current batch
                      (might be empty if the query has no results).
                    type: array
                  hasMore:
                    description: |
                      A boolean indicator whether there are more results
                      available for the cursor on the server.

                      Note that even if `hasMore` returns `true`, the next call might still return no
                      documents. Once `hasMore` is `false`, the cursor is exhausted and the client
                      can stop asking for more results.
                    type: boolean
                  count:
                    description: |
                      The total number of result documents available (only
                      available if the query was executed with the `count` attribute set).
                    type: integer
                  id:
                    description: |
                      The ID of the cursor for fetching more result batches.
                    type: string
                  nextBatchId:
                    description: |
                      Only set if the `allowRetry` query option is enabled in v3.11.0.
                      From v3.11.1 onward, this attribute is always set, except in the last batch.

                      The ID of the batch after the current one. The first batch has an ID of `1` and
                      the value is incremented by 1 with every batch. You can remember and use this
                      batch ID should retrieving the next batch fail. Use the
                      `POST /_api/cursor/<cursor-id>/<batch-id>` endpoint to ask for the batch again.
                      You can also request the next batch.
                    type: string
                  extra:
                    description: |
                      An optional JSON object with extra information about the query result.

                      For cursors with the `stream` option enabled, this attribute is only
                      delivered as part of the last batch. Otherwise, it is included in
                      every batch.
                    type: object
                    required:
                      - warnings
                      - stats
                    properties:
                      warnings:
                        description: |
                          A list of query warnings.
                        type: array
                        items:
                          type: object
                          required:
                            - code
                            - message
                          properties:
                            code:
                              description: |
                                An error code.
                              type: integer
                            message:
                              description: |
                                A description of the problem.
                              type: string
                      stats:
                        description: |
                          An object with query statistics.
                        type: object
                        required:
                          - writesExecuted
                          - writesIgnored
                          - documentLookups
                          - seeks
                          - scannedFull
                          - scannedIndex
                          - searchParallelism
                          - cursorsCreated
                          - cursorsRearmed
                          - cacheHits
                          - cacheMisses
                          - filtered
                          - httpRequests
                          - executionTime
                          - peakMemoryUsage
                          - intermediateCommits
                        properties:
                          writesExecuted:
                            description: |
                              The total number of data-modification operations successfully executed.
                            type: integer
                          writesIgnored:
                            description: |
                              The total number of data-modification operations that were unsuccessful,
                              but have been ignored because of the `ignoreErrors` query option.
                            type: integer
                          documentLookups:
                            description: |
                              The number of real document lookups caused by late materialization
                              as well as `IndexNode`s that had to load document attributes not covered
                              by the index. This is how many documents had to be fetched from storage after
                              an index scan that initially covered the attribute access for these documents.
                            type: integer
                          seeks:
                            description: |
                              The number of seek calls done by RocksDB iterators for merge joins
                              (`JoinNode` in the execution plan).
                            type: integer
                          scannedFull:
                            description: |
                              The total number of documents iterated over when scanning a collection
                              without an index. Documents scanned by subqueries are included in the result, but
                              operations triggered by built-in AQL functions are not.
                            type: integer
                          scannedIndex:
                            description: |
                              The total number of documents iterated over when scanning a collection using
                              an index. Documents scanned by subqueries are included in the result, but operations
                              triggered by built-in AQL functions are not.
                            type: integer
                          searchParallelism:
                            description: |
                              <small>Introduced in: v3.12.9</small>

                              The number of threads used by ArangoSearch for this query.
                            type: integer
                          cursorsCreated:
                            description: |
                              The total number of cursor objects created during query execution. Cursor
                              objects are created for index lookups.
                            type: integer
                          cursorsRearmed:
                            description: |
                              The total number of times an existing cursor object was repurposed.
                              Repurposing an existing cursor object is normally more efficient compared to destroying an
                              existing cursor object and creating a new one from scratch.
                            type: integer
                          cacheHits:
                            description: |
                              The total number of index entries read from in-memory caches for indexes
                              of type edge or persistent. This value is only non-zero when reading from indexes
                              that have an in-memory cache enabled, and when the query allows using the in-memory
                              cache (i.e. using equality lookups on all index attributes).
                            type: integer
                          cacheMisses:
                            description: |
                              The total number of cache read attempts for index entries that could not
                              be served from in-memory caches for indexes of type edge or persistent. This value
                              is only non-zero when reading from indexes that have an in-memory cache enabled, the
                              query allows using the in-memory cache (i.e. using equality lookups on all index attributes)
                              and the looked-up values are not present in the cache.
                            type: integer
                          filtered:
                            description: |
                              The total number of documents removed after executing a filter condition
                              in a `FilterNode` or another node that post-filters data. Note that nodes of the
                              `IndexNode` type can also filter documents by selecting only the required index range
                              from a collection, and the `filtered` value only indicates how much filtering was done by a
                              post filter in the `IndexNode` itself or following `FilterNode` nodes.
                              Nodes of the `EnumerateCollectionNode` and `TraversalNode` types can also apply
                              filter conditions and can report the number of filtered documents.
                            type: integer
                          httpRequests:
                            description: |
                              The total number of cluster-internal HTTP requests performed.
                            type: integer
                          fullCount:
                            description: |
                              The total number of documents that matched the search condition if the query's
                              final top-level `LIMIT` operation were not present.
                              This attribute may only be returned if the `fullCount` option was set when starting the
                              query and only contains a sensible value if the query contains a `LIMIT` operation on
                              the top level.
                            type: integer
                          executionTime:
                            description: |
                              The query execution time (wall-clock time) in seconds.
                            type: number
                          peakMemoryUsage:
                            description: |
                              The maximum memory usage of the query while it was running. In a cluster,
                              the memory accounting is done per shard, and the memory usage reported is the peak
                              memory usage value from the individual shards.
                              Note that to keep things lightweight, the per-query memory usage is tracked on a relatively
                              high level, not including any memory allocator overhead nor any memory used for temporary
                              results calculations (e.g. memory allocated/deallocated inside AQL expressions and function
                              calls).
                            type: integer
                          intermediateCommits:
                            description: |
                              The number of intermediate commits performed by the query. This is only non-zero
                              for write queries, and only for queries that reached either the `intermediateCommitSize`
                              or `intermediateCommitCount` thresholds. Note: in a cluster, intermediate commits can happen
                              on each participating DB-Server.
                            type: integer
                          vectorSearches:
                            description: |
                              The number of searches performed in vector indexes, one for
                              each query vector and shard. The `vector*` attributes are
                              only present if the query uses a vector index.
                            type: integer
                          vectorListsScanned:
                            description: |
                              The number of non-empty lists (Voronoi cells) scanned in
                              vector indexes across all searches. This is at most the
                              number of searches multiplied by `nProbe`.
                            type: integer
                          vectorDistancesComputed:
                            description: |
                              The number of distance calculations between query vectors
                              and indexed vectors during the scans of the lists.
                            type: integer
                          vectorHeapUpdates:
                            description: |
                              The number of times an indexed vector entered the set of
                              the closest vectors found so far (top-k heap) during the
                              scans of the lists.
                            type: integer
                          vectorCoarseSearchTime:
                            description: |
                              The time in seconds spent on comparing query vectors against
                              the centroids to select the lists to scan, summed up over all
                              searches and shards.
                            type: number
                          vectorListScanTime:
                            description: |
                              The time in seconds spent on scanning the selected lists,
                              summed up over all searches and shards.
                            type: number
                          nodes:
                            description: |
                              When the query is executed with the `profile` option set to at least `2`,
                              then this attribute contains runtime statistics per query execution node.
                              For a human-readable output, you can execute
                              `db._profileQuery(<query>, <bind-vars>)` in _arangosh_.
                            type: array
                            items:
                              type: object
                              required:
                                - id
                                - calls
                                - parallel
                                - items
                                - filtered
                                - runtime
                                - fetching
                              properties:
                                id:
                                  description: |
                                    The execution node ID to correlate the statistics with the `plan` returned in
                                    the `extra` attribute.
                                  type: integer
                                calls:
                                  description: |
                                    The number of calls to this node.
                                  type: integer
                                parallel:
                                  description: |
                                    The number of calls to this node that were executed in parallel
                                    (asynchronous prefetching).
                                  type: integer
                                items:
                                  description: |
                                    The number of items returned by this node. Items are the temporary results
                                    returned at this stage.
                                  type: integer
                                filtered:
                                  description: |
                                    The number of rows filtered away by this node. Only some types of
                                    nodes report this, it is `0` for others.
                                  type: integer
                                runtime:
                                  description: |
                                    The execution time of this node in seconds, including the time
                                    spent on fetching data from the preceding nodes (`fetching`).
                                  type: number
                                fetching:
                                  description: |
                                    The time in seconds that this node spent on fetching data from
                                    the preceding nodes.
                                  type: number
                      profile:
                        description: |
                          The duration of the different query execution phases in seconds.
                        type: object
                        required:
                          - initializing
                          - parsing
                          - optimizing ast
                          - loading collections
                          - instantiating plan
                          - optimizing plan
                          - instantiating executors
                          - executing
                          - finalizing
                        properties:
                          initializing:
                            description: ''
                            type: number
                          parsing:
                            description: ''
                            type: number
                          optimizing ast:
                            description: ''
                            type: number
                          loading collections:
                            description: ''
                            type: number
                          instantiating plan:
                            description: ''
                            type: number
                          optimizing plan:
                            description: ''
                            type: number
                          instantiating executors:
                            description: ''
                            type: number
                          executing:
                            description: ''
                            type: number
                          finalizing:
                            description: ''
                            type: number
                      plan:
                        description: |
                          The execution plan.
                        type: object
                        required:
                          - nodes
                          - rules
                          - collections
                          - variables
                          - estimatedCost
                          - estimatedNrItems
                          - isModificationQuery
                        properties:
                          nodes:
                            description: |
                              A nested list of the execution plan nodes.
                            type: array
                            items:
                              type: object
                          rules:
                            description: |
                              A list with the names of the applied optimizer rules.
                            type: array
                            items:
                              type: string
                          collections:
                            description: |
                              A list of the collections involved in the query. The list only includes the
                              collections that can statically be determined at query compile time.
                            type: array
                            items:
                              type: object
                              required:
                                - name
                                - type
                              properties:
                                name:
                                  description: |
                                    The collection name.
                                  type: string
                                type:
                                  description: |
                                    How the collection is used.
                                  type: string
                                  enum: [read, write, exclusive]
                          variables:
                            description: |
                              All of the query variables, including user-created and internal ones.
                            type: array
                            items:
                              type: object
                          estimatedCost:
                            description: |
                              The estimated cost of the query.
                            type: number
                          estimatedNrItems:
                            description: |
                              The estimated number of results.
                            type: integer
                          asyncPrefetchNodes:
                            description: |
                              The number of execution nodes that can prefetch data asynchronously.
                            type: integer
                          isModificationQuery:
                            description: |
                              Whether the query contains write operations.
                            type: boolean
                  cached:
                    description: |
                      A boolean flag indicating whether the query result was served
                      from the query results cache or not. If the query result is served from the query
                      cache, the `extra` attribute in the response does not contain the `stats`
                      and `profile` sub-attributes.
                    type: boolean
                  planCacheKey:
                    description: |
                      <small>Introduced in: v3.12.4</small>

                      The key of the plan cache entry. This attribute is only
                      present if a cached query execution plan has been used.
                    type: string
        '400':
          description: |
            The cursor identifier is missing.
        '404':
          description: |
            A cursor with the specified identifier cannot found.
        '410':
          description: |
            A server which processes the query or the leader of a shard which is
            used in the query stops responding, but the connection has not been closed.
        '503':
          description: |
            A server which processes the query or the leader of a shard which is used
            in the query is down, either for going through a restart, a failure,
            or connectivity issues.
      tags:
        - Queries
```

**Examples**

```curl
---
description: |-
  Valid request for next batch
name: RestCursorPostForLimitReturnCont
---
var url = "/_api/cursor";
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({"hello1":"world1"});
db.products.save({"hello2":"world1"});
db.products.save({"hello3":"world1"});
db.products.save({"hello4":"world1"});
db.products.save({"hello5":"world1"});

var url = "/_api/cursor";
var body = {
  query: "FOR p IN products LIMIT 5 RETURN p",
  count: true,
  batchSize: 2
};
var response = logCurlRequest('POST', url, body);

response = logCurlRequest('POST', url + '/' + response.parsedBody.id, '');
assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  Missing identifier
name: RestCursorPostMissingCursorIdentifier
---
var url = "/_api/cursor";

var response = logCurlRequest('POST', url, '');

assert(response.code === 400);

logJsonResponse(response);
```

```curl
---
description: |-
  Unknown identifier
name: RestCursorPostInvalidCursorIdentifier
---
var url = "/_api/cursor/123123";

var response = logCurlRequest('POST', url, '');

assert(response.code === 404);

logJsonResponse(response);
```

### Read a batch from the cursor again

```openapi
paths:
  /_db/{database-name}/_api/cursor/{cursor-identifier}/{batch-identifier}:
    post:
      operationId: getPreviousAqlQueryCursorBatch
      description: |
        You can use this endpoint to retry fetching the latest batch from a cursor.
        The endpoint requires the `allowRetry` query option to be enabled for the cursor.

        Calling this endpoint with the last returned batch identifier returns the
        query results for that same batch again. This does not advance the cursor.
        Client applications can use this to re-transfer a batch once more in case of
        transfer errors.

        You can also call this endpoint with the next batch identifier, i.e. the value
        returned in the `nextBatchId` attribute of a previous request. This advances the
        cursor and returns the results of the next batch.

        From v3.11.1 onward, you may use this endpoint even if the `allowRetry`
        attribute is `false` to fetch the next batch, but you cannot request a batch
        again unless you set it to `true`.

        Note that it is only supported to query the last returned batch identifier or
        the directly following batch identifier. The latter is only supported if there
        are more results in the cursor (i.e. `hasMore` is `true` in the latest batch).

        Note that when the last batch has been consumed successfully by a client
        application, it should explicitly delete the cursor to inform the server that it
        successfully received and processed the batch so that the server can free up
        resources.

        The time-to-live for the cursor is renewed by this API call.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: cursor-identifier
          in: path
          required: true
          description: |
            The ID of the cursor.
          schema:
            type: string
        - name: batch-identifier
          in: path
          required: true
          description: |
            The ID of the batch. The first batch has an ID of `1` and the value is
            incremented by 1 with every batch. You can only request the latest batch again
            (or the next batch). Earlier batches are not kept on the server-side.
          schema:
            type: string
      responses:
        '200':
          description: |
            The server responds with *HTTP 200* in case of success.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - result
                  - hasMore
                  - cached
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
                  result:
                    description: |
                      An array of result documents for the current batch
                      (might be empty if the query has no results).
                    type: array
                  hasMore:
                    description: |
                      A boolean indicator whether there are more results
                      available for the cursor on the server.

                      Note that even if `hasMore` returns `true`, the next call might still return no
                      documents. Once `hasMore` is `false`, the cursor is exhausted and the client
                      can stop asking for more results.
                    type: boolean
                  count:
                    description: |
                      The total number of result documents available (only
                      available if the query was executed with the `count` attribute set).
                    type: integer
                  id:
                    description: |
                      The ID of the cursor for fetching more result batches.
                    type: string
                  nextBatchId:
                    description: |
                      Only set if the `allowRetry` query option is enabled in v3.11.0.
                      From v3.11.1 onward, this attribute is always set, except in the last batch.

                      The ID of the batch after the current one. The first batch has an ID of `1` and
                      the value is incremented by 1 with every batch. You can remember and use this
                      batch ID should retrieving the next batch fail. Use the
                      `POST /_api/cursor/<cursor-id>/<batch-id>` endpoint to ask for the batch again.
                      You can also request the next batch.
                    type: string
                  extra:
                    description: |
                      An optional JSON object with extra information about the query result.

                      For cursors with the `stream` option enabled, this attribute is only
                      delivered as part of the last batch. Otherwise, it is included in
                      every batch.
                    type: object
                    required:
                      - warnings
                      - stats
                    properties:
                      warnings:
                        description: |
                          A list of query warnings.
                        type: array
                        items:
                          type: object
                          required:
                            - code
                            - message
                          properties:
                            code:
                              description: |
                                An error code.
                              type: integer
                            message:
                              description: |
                                A description of the problem.
                              type: string
                      stats:
                        description: |
                          An object with query statistics.
                        type: object
                        required:
                          - writesExecuted
                          - writesIgnored
                          - documentLookups
                          - seeks
                          - scannedFull
                          - scannedIndex
                          - searchParallelism
                          - cursorsCreated
                          - cursorsRearmed
                          - cacheHits
                          - cacheMisses
                          - filtered
                          - httpRequests
                          - executionTime
                          - peakMemoryUsage
                          - intermediateCommits
                        properties:
                          writesExecuted:
                            description: |
                              The total number of data-modification operations successfully executed.
                            type: integer
                          writesIgnored:
                            description: |
                              The total number of data-modification operations that were unsuccessful,
                              but have been ignored because of the `ignoreErrors` query option.
                            type: integer
                          documentLookups:
                            description: |
                              The number of real document lookups caused by late materialization
                              as well as `IndexNode`s that had to load document attributes not covered
                              by the index. This is how many documents had to be fetched from storage after
                              an index scan that initially covered the attribute access for these documents.
                            type: integer
                          seeks:
                            description: |
                              The number of seek calls done by RocksDB iterators for merge joins
                              (`JoinNode` in the execution plan).
                            type: integer
                          scannedFull:
                            description: |
                              The total number of documents iterated over when scanning a collection
                              without an index. Documents scanned by subqueries are included in the result, but
                              operations triggered by built-in AQL functions are not.
                            type: integer
                          scannedIndex:
                            description: |
                              The total number of documents iterated over when scanning a collection using
                              an index. Documents scanned by subqueries are included in the result, but operations
                              triggered by built-in AQL functions are not.
                            type: integer
                          searchParallelism:
                            description: |
                              <small>Introduced in: v3.12.9</small>

                              The number of threads used by ArangoSearch for this query.
                            type: integer
                          cursorsCreated:
                            description: |
                              The total number of cursor objects created during query execution. Cursor
                              objects are created for index lookups.
                            type: integer
                          cursorsRearmed:
                            description: |
                              The total number of times an existing cursor object was repurposed.
                              Repurposing an existing cursor object is normally more efficient compared to destroying an
                              existing cursor object and creating a new one from scratch.
                            type: integer
                          cacheHits:
                            description: |
                              The total number of index entries read from in-memory caches for indexes
                              of type edge or persistent. This value is only non-zero when reading from indexes
                              that have an in-memory cache enabled, and when the query allows using the in-memory
                              cache (i.e. using equality lookups on all index attributes).
                            type: integer
                          cacheMisses:
                            description: |
                              The total number of cache read attempts for index entries that could not
                              be served from in-memory caches for indexes of type edge or persistent. This value
                              is only non-zero when reading from indexes that have an in-memory cache enabled, the
                              query allows using the in-memory cache (i.e. using equality lookups on all index attributes)
                              and the looked-up values are not present in the cache.
                            type: integer
                          filtered:
                            description: |
                              The total number of documents removed after executing a filter condition
                              in a `FilterNode` or another node that post-filters data. Note that nodes of the
                              `IndexNode` type can also filter documents by selecting only the required index range
                              from a collection, and the `filtered` value only indicates how much filtering was done by a
                              post filter in the `IndexNode` itself or following `FilterNode` nodes.
                              Nodes of the `EnumerateCollectionNode` and `TraversalNode` types can also apply
                              filter conditions and can report the number of filtered documents.
                            type: integer
                          httpRequests:
                            description: |
                              The total number of cluster-internal HTTP requests performed.
                            type: integer
                          fullCount:
                            description: |
                              The total number of documents that matched the search condition if the query's
                              final top-level `LIMIT` operation were not present.
                              This attribute may only be returned if the `fullCount` option was set when starting the
                              query and only contains a sensible value if the query contains a `LIMIT` operation on
                              the top level.
                            type: integer
                          executionTime:
                            description: |
                              The query execution time (wall-clock time) in seconds.
                            type: number
                          peakMemoryUsage:
                            description: |
                              The maximum memory usage of the query while it was running. In a cluster,
                              the memory accounting is done per shard, and the memory usage reported is the peak
                              memory usage value from the individual shards.
                              Note that to keep things lightweight, the per-query memory usage is tracked on a relatively
                              high level, not including any memory allocator overhead nor any memory used for temporary
                              results calculations (e.g. memory allocated/deallocated inside AQL expressions and function
                              calls).
                            type: integer
                          intermediateCommits:
                            description: |
                              The number of intermediate commits performed by the query. This is only non-zero
                              for write queries, and only for queries that reached either the `intermediateCommitSize`
                              or `intermediateCommitCount` thresholds. Note: in a cluster, intermediate commits can happen
                              on each participating DB-Server.
                            type: integer
                          vectorSearches:
                            description: |
                              The number of searches performed in vector indexes, one for
                              each query vector and shard. The `vector*` attributes are
                              only present if the query uses a vector index.
                            type: integer
                          vectorListsScanned:
                            description: |
                              The number of non-empty lists (Voronoi cells) scanned in
                              vector indexes across all searches. This is at most the
                              number of searches multiplied by `nProbe`.
                            type: integer
                          vectorDistancesComputed:
                            description: |
                              The number of distance calculations between query vectors
                              and indexed vectors during the scans of the lists.
                            type: integer
                          vectorHeapUpdates:
                            description: |
                              The number of times an indexed vector entered the set of
                              the closest vectors found so far (top-k heap) during the
                              scans of the lists.
                            type: integer
                          vectorCoarseSearchTime:
                            description: |
                              The time in seconds spent on comparing query vectors against
                              the centroids to select the lists to scan, summed up over all
                              searches and shards.
                            type: number
                          vectorListScanTime:
                            description: |
                              The time in seconds spent on scanning the selected lists,
                              summed up over all searches and shards.
                            type: number
                          nodes:
                            description: |
                              When the query is executed with the `profile` option set to at least `2`,
                              then this attribute contains runtime statistics per query execution node.
                              For a human-readable output, you can execute
                              `db._profileQuery(<query>, <bind-vars>)` in _arangosh_.
                            type: array
                            items:
                              type: object
                              required:
                                - id
                                - calls
                                - parallel
                                - items
                                - filtered
                                - runtime
                                - fetching
                              properties:
                                id:
                                  description: |
                                    The execution node ID to correlate the statistics with the `plan` returned in
                                    the `extra` attribute.
                                  type: integer
                                calls:
                                  description: |
                                    The number of calls to this node.
                                  type: integer
                                parallel:
                                  description: |
                                    The number of calls to this node that were executed in parallel
                                    (asynchronous prefetching).
                                  type: integer
                                items:
                                  description: |
                                    The number of items returned by this node. Items are the temporary results
                                    returned at this stage.
                                  type: integer
                                filtered:
                                  description: |
                                    The number of rows filtered away by this node. Only some types of
                                    nodes report this, it is `0` for others.
                                  type: integer
                                runtime:
                                  description: |
                                    The execution time of this node in seconds, including the time
                                    spent on fetching data from the preceding nodes (`fetching`).
                                  type: number
                                fetching:
                                  description: |
                                    The time in seconds that this node spent on fetching data from
                                    the preceding nodes.
                                  type: number
                      profile:
                        description: |
                          The duration of the different query execution phases in seconds.
                        type: object
                        required:
                          - initializing
                          - parsing
                          - optimizing ast
                          - loading collections
                          - instantiating plan
                          - optimizing plan
                          - instantiating executors
                          - executing
                          - finalizing
                        properties:
                          initializing:
                            description: ''
                            type: number
                          parsing:
                            description: ''
                            type: number
                          optimizing ast:
                            description: ''
                            type: number
                          loading collections:
                            description: ''
                            type: number
                          instantiating plan:
                            description: ''
                            type: number
                          optimizing plan:
                            description: ''
                            type: number
                          instantiating executors:
                            description: ''
                            type: number
                          executing:
                            description: ''
                            type: number
                          finalizing:
                            description: ''
                            type: number
                      plan:
                        description: |
                          The execution plan.
                        type: object
                        required:
                          - nodes
                          - rules
                          - collections
                          - variables
                          - estimatedCost
                          - estimatedNrItems
                          - isModificationQuery
                        properties:
                          nodes:
                            description: |
                              A nested list of the execution plan nodes.
                            type: array
                            items:
                              type: object
                          rules:
                            description: |
                              A list with the names of the applied optimizer rules.
                            type: array
                            items:
                              type: string
                          collections:
                            description: |
                              A list of the collections involved in the query. The list only includes the
                              collections that can statically be determined at query compile time.
                            type: array
                            items:
                              type: object
                              required:
                                - name
                                - type
                              properties:
                                name:
                                  description: |
                                    The collection name.
                                  type: string
                                type:
                                  description: |
                                    How the collection is used.
                                  type: string
                                  enum: [read, write, exclusive]
                          variables:
                            description: |
                              All of the query variables, including user-created and internal ones.
                            type: array
                            items:
                              type: object
                          estimatedCost:
                            description: |
                              The estimated cost of the query.
                            type: number
                          estimatedNrItems:
                            description: |
                              The estimated number of results.
                            type: integer
                          asyncPrefetchNodes:
                            description: |
                              The number of execution nodes that can prefetch data asynchronously.
                            type: integer
                          isModificationQuery:
                            description: |
                              Whether the query contains write operations.
                            type: boolean
                  cached:
                    description: |
                      A boolean flag indicating whether the query result was served
                      from the query results cache or not. If the query result is served from the query
                      cache, the `extra` attribute in the response does not contain the `stats`
                      and `profile` sub-attributes.
                    type: boolean
                  planCacheKey:
                    description: |
                      <small>Introduced in: v3.12.4</small>

                      The key of the plan cache entry. This attribute is only
                      present if a cached query execution plan has been used.
                    type: string
        '400':
          description: |
            The cursor and the batch identifier are missing.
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
        '404':
          description: |
            A cursor with the specified identifier cannot be found, or the requested
            batch isn't available.
        '410':
          description: |
            The server responds with *HTTP 410* if a server which processes the query
            or is the leader for a shard which is used in the query stops responding, but
            the connection has not been closed.
        '503':
          description: |
            The server responds with *HTTP 503* if a server which processes the query
            or is the leader for a shard which is used in the query is down, either for
            going through a restart, a failure or connectivity issues.
      tags:
        - Queries
```

**Examples**

```curl
---
description: |-
  Request the second batch (again):
name: RestCursorPostBatch
---
var url = "/_api/cursor";
var body = {
  query: "FOR i IN 1..5 RETURN i",
  count: true,
  batchSize: 2,
  options: {
    allowRetry: true
  }
};
var response = logCurlRequest('POST', url, body);
var secondBatchId = response.parsedBody.nextBatchId;
assert(response.code === 201);
logJsonResponse(response);

response = logCurlRequest('POST', url + '/' + response.parsedBody.id, '');
assert(response.code === 200);
logJsonResponse(response);

response = logCurlRequest('POST', url + '/' + response.parsedBody.id + '/' + secondBatchId, '');
assert(response.code === 200);
logJsonResponse(response);
```

### Delete a cursor

```openapi
paths:
  /_db/{database-name}/_api/cursor/{cursor-identifier}:
    delete:
      operationId: deleteAqlQueryCursor
      description: |
        Deletes the cursor and frees the resources associated with it.

        The cursor will automatically be destroyed on the server when the client has
        retrieved all documents from it. The client can also explicitly destroy the
        cursor at any earlier time using an HTTP DELETE request. The cursor identifier must
        be included as part of the URL.

        Note: the server will also destroy abandoned cursors automatically after a
        certain server-controlled timeout to avoid resource leakage.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: cursor-identifier
          in: path
          required: true
          description: |
            The identifier of the cursor
          schema:
            type: string
      responses:
        '202':
          description: |
            The server is aware of the cursor.
        '404':
          description: |
            The server is not aware of the cursor. This is also
            returned if a cursor is used after it has been destroyed.
      tags:
        - Queries
```

**Examples**

```curl
---
description: ''
name: RestCursorDelete
---
var url = "/_api/cursor";
var cn = "products";
db._drop(cn);
db._create(cn);

db.products.save({"hello1":"world1"});
db.products.save({"hello2":"world1"});
db.products.save({"hello3":"world1"});
db.products.save({"hello4":"world1"});
db.products.save({"hello5":"world1"});

var url = "/_api/cursor";
var body = {
  query: "FOR p IN products LIMIT 5 RETURN p",
  count: true,
  batchSize: 2
};
var response = logCurlRequest('POST', url, body);
logJsonResponse(response);
response = logCurlRequest('DELETE', url + '/' + response.parsedBody.id);
logJsonResponse(response);

assert(response.code === 202);
db._drop(cn);
```

## Track queries

You can track AQL queries by enabling query tracking. This allows you to list
all currently executing queries. You can also list slow queries and clear this
list.

### Get the AQL query tracking configuration

```openapi
paths:
  /_db/{database-name}/_api/query/properties:
    get:
      operationId: getAqlQueryTrackingProperties
      description: |
        Returns the current query tracking properties of the specified database.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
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
            The query tracking properties were retrieved successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - enabled
                  - trackSlowQueries
                  - trackBindVars
                  - maxSlowQueries
                  - slowQueryThreshold
                  - slowStreamingQueryThreshold
                  - maxQueryStringLength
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
                  enabled:
                    description: |
                      Whether query tracking is enabled for the specified
                      database. If set to `false`, neither the currently
                      running queries nor slow queries are tracked.
                    type: boolean
                  trackSlowQueries:
                    description: |
                      Whether slow queries are tracked. The `enabled` property
                      must be set to `true` as well in order to track slow queries.

                      Queries are added to the list of slow queries after
                      finishing and if their runtime exceeded the value set in
                      `slowQueryThreshold`.
                    type: boolean
                  trackBindVars:
                    description: |
                      Whether bind variables used in queries are tracked.
                    type: boolean
                  maxSlowQueries:
                    description: |
                      The maximum number of slow queries kept in the list.
                      If the list of slow queries is full, the oldest entry
                      is discarded when additional slow queries occur.
                    type: integer
                  slowQueryThreshold:
                    description: |
                      Threshold in seconds for treating a regular query as slow
                      (the `stream` option is `false` for the query).
                    type: number
                  slowStreamingQueryThreshold:
                    description: |
                      Threshold in seconds for treating a streaming query as slow
                      (the `stream` option is `true` for the query).
                    type: number
                  maxQueryStringLength:
                    description: |
                      Maximum query string length kept in the list of queries
                      (in bytes).

                      Query strings can have arbitrary lengths, and you can use
                      this property to save memory in case very long query strings
                      are used.
                    type: integer
        '400':
          description: |
            The request is malformed.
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
      tags:
        - Queries
```

### Update the AQL query tracking configuration

```openapi
paths:
  /_db/{database-name}/_api/query/properties:
    put:
      operationId: updateAqlQueryTrackingProperties
      description: |
        Modify one or more query tracking properties at runtime for the
        specified database.

        From v3.12.13 onward, the user account you authenticate with needs
        `rw` access to the specified database (classic authorization).
        With RBAC, none of the predefined roles grants the permission to change
        the query tracking properties, so only requests with a
        [superuser JWT](../authentication.md#jwt-superuser-tokens) can do so.
        Changing the properties is not possible in read-only mode, except with a
        superuser JWT. Up to v3.12.12, any user account with at least `ro`
        access to the database could change the properties.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:UpdateQueryProperties
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                enabled:
                  description: |
                    Whether to track queries for the specified database.
                    If set to `false`, neither the currently
                    running queries nor slow queries are tracked.

                    Default: Controlled by the [`--query.tracking` startup option](../../../components/arangodb-server/options.md#--querytracking).
                  type: boolean
                trackSlowQueries:
                  description: |
                    Whether to track slow queries. The `enabled` property
                    must be set to `true` as well in order to track slow queries.

                    Queries are added to the list of slow queries after
                    finishing and if their runtime exceeded the value set in
                    `slowQueryThreshold`.

                    Default: Controlled by the [`--query.tracking-slow-queries` startup option](../../../components/arangodb-server/options.md#--querytracking-slow-queries).
                  type: boolean
                trackBindVars:
                  description: |
                    Whether to track bind variables used in queries.

                    Default: Controlled by the [`--query.tracking-with-bindvars` startup option](../../../components/arangodb-server/options.md#--querytracking-with-bindvars).
                  type: boolean
                maxSlowQueries:
                  description: |
                    The maximum number of slow queries to keep in the list
                    of slow queries. If the list of slow queries is full, the oldest entry
                    is discarded when additional slow queries occur.
                  type: integer
                  default: 64
                slowQueryThreshold:
                  description: |
                    Threshold in seconds for treating a regular query as slow
                    (the `stream` option is `false` for the query).

                    Default: Controlled by the [`--query.slow-threshold` startup option](../../../components/arangodb-server/options.md#--queryslow-threshold).
                  type: number
                slowStreamingQueryThreshold:
                  description: |
                    Threshold in seconds for treating a streaming query as slow
                    (the `stream` option is `true` for the query).

                    Default: Controlled by the [`--query.slow-streaming-threshold` startup option](../../../components/arangodb-server/options.md#--queryslow-streaming-threshold).
                  type: number
                maxQueryStringLength:
                  description: |
                    The maximum query string length to keep in the list of queries.

                    Query strings can have arbitrary lengths, and you can use
                    this property to save memory in case very long query strings
                    are used.

                    You can disable the tracking of query strings by default
                    with the [`--query.tracking-with-querystring` startup option](../../../components/arangodb-server/options.md#--querytracking-with-querystring).
                  type: integer
                  default: 4096
      responses:
        '200':
          description: |
            The properties were changed successfully. The response body contains
            the current set of query tracking properties.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - enabled
                  - trackSlowQueries
                  - trackBindVars
                  - maxSlowQueries
                  - slowQueryThreshold
                  - slowStreamingQueryThreshold
                  - maxQueryStringLength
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
                  enabled:
                    description: |
                      Whether query tracking is enabled for the specified
                      database. If set to `false`, neither the currently
                      running queries nor slow queries are tracked.
                    type: boolean
                  trackSlowQueries:
                    description: |
                      Whether slow queries are tracked. The `enabled` property
                      must be set to `true` as well in order to track slow queries.

                      Queries are added to the list of slow queries after
                      finishing and if their runtime exceeded the value set in
                      `slowQueryThreshold`.
                    type: boolean
                  trackBindVars:
                    description: |
                      Whether bind variables used in queries are tracked.
                    type: boolean
                  maxSlowQueries:
                    description: |
                      The maximum number of slow queries kept in the list.
                      If the list of slow queries is full, the oldest entry
                      is discarded when additional slow queries occur.
                    type: integer
                  slowQueryThreshold:
                    description: |
                      Threshold in seconds for treating a regular query as slow
                      (the `stream` option is `false` for the query).
                    type: number
                  slowStreamingQueryThreshold:
                    description: |
                      Threshold in seconds for treating a streaming query as slow
                      (the `stream` option is `true` for the query).
                    type: number
                  maxQueryStringLength:
                    description: |
                      Maximum query string length kept in the list of queries
                      (in bytes).

                      Query strings can have arbitrary lengths, and you can use
                      this property to save memory in case very long query strings
                      are used.
                    type: integer
        '400':
          description: |
            The request is malformed.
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
            The user account you authenticate with lacks `rw` access to
            the specified database, or the server is in read-only mode
            (from v3.12.13 onward).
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
      tags:
        - Queries
```

### List the running AQL queries

```openapi
paths:
  /_db/{database-name}/_api/query/current:
    get:
      operationId: listAqlQueries
      description: |
        Returns a list of the AQL queries that currently run in the specified
        database.

        Query tracking needs to be enabled by the
        [`--query.tracking` startup option](../../../components/arangodb-server/options.md#--querytracking)
        or at runtime with the `enabled` query tracking property of the
        `PUT /_db/{database-name}/_api/query/properties` endpoint.
        If query tracking is disabled for the current database,
        an **empty list** is returned.

        From v3.12.13 onward, only the queries of the user account you
        authenticate with are returned, unless you are an administrator.
        Administrators get the queries of all users.
        Being an administrator means that the user account you authenticate with
        has `rw` access to the `_system` database (classic authorization) or the
        `coredb-admin` role (RBAC). Requests with a
        [superuser JWT](../authentication.md#jwt-superuser-tokens) are not restricted.
      x-rbac-predefined-roles:
        - coredb-reader: Only your own queries
        - coredb-developer: Only your own queries
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitorAqlQueries
          if: to see the queries of other users
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: all
          in: query
          required: false
          description: |
            If set to `true`, will return the currently running queries in all databases,
            not just the selected one.
            Using the parameter is only allowed in the `_system` database and with a
            [superuser JWT](../authentication.md#jwt-superuser-tokens).
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            The list of currently running AQL queries for the specified database.
            Empty if query tracking is disabled.
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  required:
                    - id
                    - database
                    - user
                    - query
                    - bindVars
                    - started
                    - runTime
                    - peakMemoryUsage
                    - state
                    - stream
                    - modificationQuery
                    - warnings
                  properties:
                    id:
                      description: |
                        The query identifier.
                      type: string
                    database:
                      description: |
                        The name of the database the query runs in.
                      type: string
                    user:
                      description: |
                        The name of the user that started the query.
                      type: string
                    query:
                      description: |
                        The query string (potentially truncated).

                        The cutoff is controlled by the
                        [`--query.max-artifact-log-length` startup option](../../../components/arangodb-server/options.md#--querymax-artifact-log-length)
                        or the `maxQueryStringLength` query tracking property
                        that you can change via the
                        `PUT /_db/{database-name}/_api/query/properties` endpoint
                        at runtime.

                        Whether the actual query string is tracked or only a
                        value of `"<hidden>"` is returned depends on the
                        [`--query.tracking-with-querystring` startup option](../../../components/arangodb-server/options.md#--querytracking-with-querystring).
                      type: string
                    bindVars:
                      description: |
                        The bind parameter values used by the query.
                        
                        Whether the actual bind variables or an empty object is
                        returned is controlled by the
                        [`--query.tracking-with-bindvars` startup option](../../../components/arangodb-server/options.md#--querytracking-with-bindvars)
                        or the `trackBindVars` query tracking property that you can
                        change via the `PUT /_db/{database-name}/_api/query/properties`
                        endpoint at runtime.
                      type: object
                    dataSources:
                      description: |
                        <small>Introduced in: v3.12.2</small>

                        The collections and Views involved in the query.

                        Only present if the
                        [`--query.tracking-with-datasources` startup option](../../../components/arangodb-server/options.md#--querytracking-with-datasources)
                        is enabled.
                      type: array
                      items:
                        type: string
                    started:
                      description: |
                        The date and time when the query was started (in ISO 8601 format).
                      type: string
                      format: date-time
                    runTime:
                      description: |
                        The query duration up to the point the query list was
                        requested (in seconds).
                      type: number
                    peakMemoryUsage:
                      description: |
                        The query's peak memory usage in bytes (in increments of 32KB),
                        up to the point the query list was requested.
                      type: integer
                    state:
                      description: |
                        The query's current execution state.
                      type: string
                      enum:
                        - initializing
                        - parsing
                        - optimizing ast
                        - loading collections
                        - instantiating plan
                        - optimizing plan
                        - instantiating executors
                        - executing
                        - finalizing
                        - finished
                        - killed
                        - invalid
                    stream:
                      description: |
                        Whether the query uses a streaming cursor.
                      type: boolean
                    modificationQuery:
                      description: |
                        <small>Introduced in: v3.12.2</small>

                        Whether the query writes data (`true`) or only reads (`false`).
                      type: boolean
                    warnings:
                      description: |
                        <small>Introduced in: v3.12.2</small>

                        The number of query warnings that occurred.

                        Values other than `0` may not be observable because this information
                        typically becomes available when the query finishes, at which point
                        it is no longer listed as a running query. However, non-zero values can be
                        observed when enabling `stream` and there is more than one batch of
                        results.
                      type: integer
        '400':
          description: |
            The request is malformed.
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
            Returned when the `all` parameter is used but the request was made
            in a database other than `_system`, or without a
            superuser JWT.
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
      tags:
        - Queries
```

### List the slow AQL queries

```openapi
paths:
  /_db/{database-name}/_api/query/slow:
    get:
      operationId: listSlowAqlQueries
      description: |
        Returns a list of the recently finished AQL queries that exceeded the
        slow query threshold in the specified database.

        Slow query tracking needs to be enabled by the
        [`--query.tracking-slow-queries` startup option](../../../components/arangodb-server/options.md#--querytracking-slow-queries)
        or at runtime with the `trackSlowQueries` query tracking property of the
        `PUT /_db/{database-name}/_api/query/properties` endpoint.
        If slow query tracking is disabled for the current database,
        an **empty list** is returned.

        The maximum amount of queries in the list can be controlled by setting
        the `maxSlowQueries` query tracking property via the
        `PUT /_db/{database-name}/_api/query/properties` endpoint at runtime.

        The threshold for treating a query as *slow* can be adjusted separate
        for queries with the `stream` option on or off by setting the
        [`--query.slow-threshold`](../../../components/arangodb-server/options.md#--queryslow-threshold)
        and [`--query.slow-streaming-threshold`](../../../components/arangodb-server/options.md#--queryslow-streaming-threshold)
        startup options or at runtime with the `slowQueryThreshold` and
        `slowStreamingQueryThreshold` query tracking properties of the
        `PUT /_db/{database-name}/_api/query/properties` endpoint.

        From v3.12.13 onward, only the slow queries of the user account you
        authenticate with are returned, unless you are an administrator.
        Administrators get the slow queries of all users.
        Being an administrator means that the user account you authenticate with
        has `rw` access to the `_system` database (classic authorization) or the
        `coredb-admin` role (RBAC). Requests with a
        [superuser JWT](../authentication.md#jwt-superuser-tokens) are not restricted.
      x-rbac-predefined-roles:
        - coredb-reader: Only your own queries
        - coredb-developer: Only your own queries
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitorAqlQueries
          if: to see the queries of other users
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: all
          in: query
          required: false
          description: |
            If set to `true`, returns the slow queries from all databases, not just
            the specified one.
            Using the parameter is only allowed in the `_system` database and with a
            [superuser JWT](../authentication.md#jwt-superuser-tokens).
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            The list of recently finished AQL queries that exceeded the slow
            query threshold. Empty if query tracking or slow query tracking is
            disabled.
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  required:
                    - id
                    - database
                    - user
                    - query
                    - bindVars
                    - started
                    - runTime
                    - peakMemoryUsage
                    - state
                    - stream
                    - modificationQuery
                    - warnings
                    - exitCode
                  properties:
                    id:
                      description: |
                        The internal identifier of the query.
                      type: string
                    database:
                      description: |
                        The name of the database the query ran in.
                      type: string
                    user:
                      description: |
                        The name of the user who started the query.
                      type: string
                    query:
                      description: |
                        The query string (potentially truncated).

                        The cutoff is controlled by the
                        [`--query.max-artifact-log-length` startup option](../../../components/arangodb-server/options.md#--querymax-artifact-log-length)
                        or the `maxQueryStringLength` query tracking property
                        that you can change via the
                        `PUT /_db/{database-name}/_api/query/properties` endpoint
                        at runtime.

                        Whether the actual query string is tracked or only a
                        value of `"<hidden>"` is returned depends on the
                        [`--query.tracking-with-querystring` startup option](../../../components/arangodb-server/options.md#--querytracking-with-querystring).
                      type: string
                    bindVars:
                      description: |
                        The bind parameter values used by the query.
                        
                        Whether the actual bind variables or an empty object is
                        returned is controlled by the
                        [`--query.tracking-with-bindvars` startup option](../../../components/arangodb-server/options.md#--querytracking-with-bindvars)
                        or the `trackBindVars` query tracking property that you can
                        change via the `PUT /_db/{database-name}/_api/query/properties`
                        endpoint at runtime.
                      type: object
                    dataSources:
                      description: |
                        <small>Introduced in: v3.12.2</small>

                        The collections and Views involved in the query.

                        Only present if the
                        [`--query.tracking-with-datasources` startup option](../../../components/arangodb-server/options.md#--querytracking-with-datasources)
                        is enabled.
                      type: array
                      items:
                        type: string
                    started:
                      description: |
                        The date and time when the query was started (ISO 8601).
                      type: string
                      format: date-time
                    runTime:
                      description: |
                        The total query duration (in seconds).
                      type: number
                    peakMemoryUsage:
                      description: |
                        The query's peak memory usage in bytes (in increments of 32KB).
                      type: integer
                    state:
                      description: |
                        The query's last execution state.
                      type: string
                      enum:
                        - finished
                        - killed
                        - invalid
                    stream:
                      description: |
                        Whether the query used a streaming cursor (`stream` query option).
                      type: boolean
                    modificationQuery:
                      description: |
                        <small>Introduced in: v3.12.2</small>

                        Whether the query created, updated, replaced, or deleted
                        any documents (`true`) or only read data (`false`).
                      type: boolean
                    warnings:
                      description: |
                        <small>Introduced in: v3.12.2</small>

                        The number of query warnings that occurred.
                      type: integer
                    exitCode:
                      description: |
                        An error code (`errorNum`) that indicates why the query
                        failed, or `0` on success. See the
                        [error codes](../../error-codes.md) documentation.
                      type: integer
        '400':
          description: |
            The request is malformed.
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
            Returned when the `all` parameter is used but the request was made
            in a database other than `_system`, or without a
            superuser JWT.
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
      tags:
        - Queries
```

### Clear the list of slow AQL queries

```openapi
paths:
  /_db/{database-name}/_api/query/slow:
    delete:
      operationId: clearSlowAqlQueryList
      description: |
        Clears the list of slow AQL queries for the current database.

        From v3.12.13 onward, only the entries of the user account you
        authenticate with are removed from the list, unless you are an
        administrator. Administrators clear the entire list.
        Being an administrator means that the user account you authenticate with
        has `rw` access to the `_system` database (classic authorization) or the
        `coredb-admin` role (RBAC). Requests with a
        [superuser JWT](../authentication.md#jwt-superuser-tokens) are not restricted.
      x-rbac-predefined-roles:
        - coredb-reader: Only your own queries
        - coredb-developer: Only your own queries
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitorAqlQueries
          if: to clear the entries of other users
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: all
          in: query
          required: false
          description: |
            If set to `true`, clears the slow query history in all databases, not just
            the specified one.
            Using the parameter is only allowed in the `_system` database and with a
            [superuser JWT](../authentication.md#jwt-superuser-tokens).
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            The list of slow queries was cleared successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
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
        '400':
          description: |
            The request is malformed.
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
      tags:
        - Queries
```

## Kill queries

Running AQL queries can be killed on the server. To kill a running query, its ID
(as returned for the query in the list of currently running queries) must be
specified. The kill flag of the query is then set, and the query is aborted as
soon as it reaches a cancellation point.

### Kill a running AQL query

```openapi
paths:
  /_db/{database-name}/_api/query/{query-id}:
    delete:
      operationId: deleteAqlQuery
      description: |
        Kills a running query in the currently selected database. The query will be
        terminated at the next cancellation point.

        From v3.12.13 onward, you can only kill queries of the user account you
        authenticate with, unless you are an administrator. Administrators can
        kill the queries of all users.
        Being an administrator means that the user account you authenticate with
        has `rw` access to the `_system` database (classic authorization) or the
        `coredb-admin` role (RBAC). Requests with a
        [superuser JWT](../authentication.md#jwt-superuser-tokens) are not restricted.
      x-rbac-predefined-roles:
        - coredb-reader: Only your own queries
        - coredb-developer: Only your own queries
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminKillAqlQueries
          if: to kill a query of another user
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: query-id
          in: path
          required: true
          description: |
            The identifier of the query.
          schema:
            type: string
        - name: all
          in: query
          required: false
          description: |
            If set to `true`, attempt to kill the specified query in all databases,
            not just the selected one.
            Using the parameter is only allowed in the `_system` database and with a
            [superuser JWT](../authentication.md#jwt-superuser-tokens).
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            The query was still running when the kill request was executed and
            the query's kill flag has been set.
        '400':
          description: |
            The request is malformed.
        '403':
          description: |
            In case the `all` parameter is used but the request was made in a
            different database than `_system`, or by a non-privileged user.

            Also returned if the query belongs to a different user and the user
            account you authenticate with lacks `rw` access to the `_system`
            database (from v3.12.13 onward).
        '404':
          description: |
            A query with the specified identifier cannot be found.
      tags:
        - Queries
```

## Explain and parse AQL queries

You can retrieve the execution plan for any valid AQL query, as well as
syntactically validate AQL queries. Both functionalities don't actually execute
the supplied AQL query, but only inspect it and return meta information about it.

You can also retrieve a list of all query optimizer rules and their properties.

### Explain an AQL query

```openapi
paths:
  /_db/{database-name}/_api/explain:
    post:
      operationId: explainAqlQuery
      description: |
        To explain how an AQL query would be executed on the server, the query string
        can be sent to the server via an HTTP POST request. The server will then validate
        the query and create an execution plan for it. The execution plan will be
        returned, but the query will not be executed.

        The execution plan that is returned by the server can be used to estimate the
        probable performance of the query. Though the actual performance will depend
        on many different factors, the execution plan normally can provide some rough
        estimates on the amount of work the server needs to do in order to actually run
        the query.

        By default, the explain operation will return the optimal plan as chosen by
        the query optimizer The optimal plan is the plan with the lowest total estimated
        cost. The plan will be returned in the attribute `plan` of the response object.
        If the option `allPlans` is specified in the request, the result will contain
        all plans created by the optimizer. The plans will then be returned in the
        attribute `plans`.

        The result will also contain an attribute `warnings`, which is an array of
        warnings that occurred during optimization or execution plan creation. Additionally,
        a `stats` attribute is contained in the result with some optimizer statistics.
        If `allPlans` is set to `false`, the result will contain an attribute `cacheable`
        that states whether the query results can be cached on the server if the query
        result cache were used. The `cacheable` attribute is not present when `allPlans`
        is set to `true`.

        Each plan in the result is a JSON object with the following attributes:
        - `nodes`: the array of execution nodes of the plan.

        - `estimatedCost`: the total estimated cost for the plan. If there are multiple
          plans, the optimizer will choose the plan with the lowest total cost.

        - `collections`: an array of collections used in the query

        - `rules`: an array of rules the optimizer applied.

        - `variables`: array of variables used in the query (note: this may contain
          internal variables created by the optimizer)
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
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - query
              properties:
                query:
                  description: |
                    the query which you want explained; If the query references any bind variables,
                    these must also be passed in the attribute `bindVars`. Additional
                    options for the query can be passed in the `options` attribute.
                  type: string
                bindVars:
                  description: |
                    An object with key/value pairs representing the bind parameters.
                    For a bind variable `@var` in the query, specify the value using an attribute
                    with the name `var`. For a collection bind variable `@@coll`, use `@coll` as the
                    attribute name. For example: `"bindVars": { "var": 42, "@coll": "products" }`.
                  type: object
                options:
                  description: |
                    Options for the query
                  type: object
                  properties:
                    # Purposefully undocumented:
                    #   verbosePlans
                    #   explainInternals
                    #   explainRegisters
                    allPlans:
                      description: |
                        If set to `true`, all possible execution plans are returned.
                        The default is `false`, meaning only the optimal plan is returned.
                      type: boolean
                      default: false
                    maxNumberOfPlans:
                      description: |
                        The maximum number of plans that the optimizer is allowed to
                        generate. Setting this attribute to a low value allows you to put a
                        cap on the amount of work the optimizer does.

                        Default: Controlled by the [`--query.optimizer-max-plans` startup option](../../../components/arangodb-server/options.md#--queryoptimizer-max-plans).
                      type: integer
                    fullCount:
                      description: |
                        Whether to calculate the total number of documents matching the
                        filter conditions as if the query's final top-level `LIMIT` operation
                        were not applied. This option generally leads to different
                        execution plans.
                      type: boolean
                      default: false
                    profile:
                      description: |
                        Whether to include additional query profiling information.
                        If set to `2`, the response includes the time it took to process
                        each optimizer rule under `stats.rules`.
                      type: integer
                      default: 0
                    maxNodesPerCallstack:
                      description: |
                        The number of execution nodes in the query plan after that stack splitting is
                        performed to avoid a potential stack overflow.

                        This option is only useful for testing and debugging and normally does not need
                        any adjustment.

                        Default: Controlled by the [`--query.max-nodes-per-callstack` startup option](../../../components/arangodb-server/options.md#--querymax-nodes-per-callstack).
                      type: integer
                    maxWarningCount:
                      description: |
                        Limits the number of warnings a query can return.
                        You can increased or decreased the number with this option.
                      type: integer
                      default: 10
                    failOnWarning:
                      description: |
                        If set to `true`, the query throws an exception and aborts instead of producing
                        a warning. You should use this option during development to catch potential issues
                        early. When the attribute is set to `false`, warnings are not propagated to
                        exceptions and are returned with the query result.

                        Default: Controlled by the [`--query.fail-on-warning` startup option](../../../components/arangodb-server/options.md#--queryfail-on-warning),
                        so you don't need to set it on a per-query basis.
                      type: boolean
                    optimizer:
                      description: |
                        Options related to the query optimizer.
                      type: object
                      properties:
                        rules:
                          description: |
                            A list of optimizer rules, telling the optimizer to
                            include or exclude specific rules. See the
                            [List of optimizer rules](../../../aql/execution-and-performance/query-optimization.md#list-of-optimizer-rules).

                            To disable a rule, prefix its name with `-`. To enable a rule,
                            prefix it with `+`. There is also a pseudo-rule `all` that
                            matches all optimizer rules. `-all` disables all rules.
                          type: array
                          items:
                            type: string
                    usePlanCache:
                      description: |
                        <small>Introduced in: v3.12.4</small>

                        Set this option to `true` to utilize a cached query plan or add the execution plan
                        of this query to the cache if it's not in the cache yet. Otherwise, the plan cache
                        is bypassed.
                        
                        Query plan caching can reduce the total time for processing queries by avoiding
                        to parse, plan, and optimize queries over and over again that effectively have
                        the same execution plan with at most some changes to bind parameter values.
                        
                        An error is raised if a query doesn't meet the requirements for plan caching.
                        See [Cache eligibility](../../../aql/execution-and-performance/caching-query-plans.md#cache-eligibility)
                        for details.
                      type: boolean
                      default: false
                    matchStatement:
                      description: |
                        Set this option to `"experimental"` to enable the experimental
                        [`MATCH` operation](../../../aql/high-level-operations/match.md) for the query.
                        Queries that use `MATCH` fail with error `9` (not implemented) unless
                        you set this option.
                      type: string
                      enum: ["experimental"]
      responses:
        '200':
          description: |
            If the query is valid, the server will respond with *HTTP 200* and
            return the optimal execution plan in the `plan` attribute of the response.
            If option `allPlans` was set in the request, an array of plans will be returned
            in the `plans` attribute instead.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - warnings
                  - stats
                properties:
                  error:
                    description: |
                      A flag indicating that no error occurred (`false`).
                    type: boolean
                    example: false
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  plan:
                    description: |
                      The optimal execution plan. Not present if the `allPlans` option is
                      set to `true`.
                    type: object
                    required:
                      - nodes
                      - rules
                      - collections
                      - variables
                      - estimatedCost
                      - estimatedNrItems
                      - isModificationQuery
                    properties:
                      nodes:
                        description: |
                          A list of the execution nodes of the plan.
                        type: array
                        items:
                          type: object
                      rules:
                        description: |
                          A list with the names of the applied optimizer rules.
                        type: array
                        items:
                          type: string
                      collections:
                        description: |
                          A list of the collections involved in the query. The list only includes the
                          collections that can statically be determined at query compile time.
                        type: array
                        items:
                          type: object
                          required:
                            - name
                            - type
                          properties:
                            name:
                              description: |
                                The collection name.
                              type: string
                            type:
                              description: |
                                How the collection is used.
                              type: string
                              enum: [read, write, exclusive]
                      variables:
                        description: |
                          All of the query variables, including user-created and internal ones.
                        type: array
                        items:
                          type: object
                      estimatedCost:
                        description: |
                          The total estimated cost of the plan.
                        type: number
                      estimatedNrItems:
                        description: |
                          The estimated number of results.
                        type: integer
                      asyncPrefetchNodes:
                        description: |
                          The number of execution nodes that can prefetch data asynchronously.
                        type: integer
                      isModificationQuery:
                        description: |
                          Whether the query contains write operations.
                        type: boolean
                  plans:
                    description: |
                      The execution plans that the optimizer created. Only present if the
                      `allPlans` option is set to `true`.
                    type: array
                    items:
                      type: object
                      required:
                        - nodes
                        - rules
                        - collections
                        - variables
                        - estimatedCost
                        - estimatedNrItems
                        - isModificationQuery
                      properties:
                        nodes:
                          description: |
                            A list of the execution nodes of the plan.
                          type: array
                          items:
                            type: object
                        rules:
                          description: |
                            A list with the names of the applied optimizer rules.
                          type: array
                          items:
                            type: string
                        collections:
                          description: |
                            A list of the collections involved in the query. The list only includes the
                            collections that can statically be determined at query compile time.
                          type: array
                          items:
                            type: object
                            required:
                              - name
                              - type
                            properties:
                              name:
                                description: |
                                  The collection name.
                                type: string
                              type:
                                description: |
                                  How the collection is used.
                                type: string
                                enum: [read, write, exclusive]
                        variables:
                          description: |
                            All of the query variables, including user-created and internal ones.
                          type: array
                          items:
                            type: object
                        estimatedCost:
                          description: |
                            The total estimated cost of the plan.
                          type: number
                        estimatedNrItems:
                          description: |
                            The estimated number of results.
                          type: integer
                        asyncPrefetchNodes:
                          description: |
                            The number of execution nodes that can prefetch data asynchronously.
                          type: integer
                        isModificationQuery:
                          description: |
                            Whether the query contains write operations.
                          type: boolean
                  cacheable:
                    description: |
                      Whether the query results can be cached if the query results cache is
                      used. Not present if the `allPlans` option is set to `true`.
                    type: boolean
                  planCacheKey:
                    description: |
                      The key of the plan cache entry. Only present if the query is
                      explained using a cached query plan. Introduced in v3.12.4.
                    type: string
                  warnings:
                    description: |
                      A list of the warnings that occurred during the optimization or the
                      creation of the execution plan.
                    type: array
                    items:
                      type: object
                      required:
                        - code
                        - message
                      properties:
                        code:
                          description: |
                            An error code.
                          type: integer
                        message:
                          description: |
                            A description of the problem.
                          type: string
                  stats:
                    description: |
                      Statistics about the optimization.
                    type: object
                    required:
                      - rulesExecuted
                      - rulesSkipped
                      - plansCreated
                      - peakMemoryUsage
                    properties:
                      rulesExecuted:
                        description: |
                          The number of optimizer rules that were executed.
                        type: integer
                      rulesSkipped:
                        description: |
                          The number of optimizer rules that were skipped.
                        type: integer
                      plansCreated:
                        description: |
                          The number of execution plans that the optimizer created.
                        type: integer
                      rules:
                        description: |
                          The time in seconds it took to process each optimizer rule, with the
                          names of the rules as the attribute keys. Only populated if the
                          `profile` option is set to `2`.
                        type: object
                        additionalProperties:
                          type: number
                      peakMemoryUsage:
                        description: |
                          The maximum memory usage for explaining the query in bytes.
                        type: integer
                      executionTime:
                        description: |
                          The time it took to explain the query in seconds. Not present if a
                          cached query plan is used.
                        type: number
        '400':
          description: |
            The request is malformed or the query contains a parse error.
            The body of the response contains the error details embedded in a JSON object.
            Omitting bind variables if the query references any also results
            an error.
        '404':
          description: |
            A non-existing collection is accessed in the query.
      tags:
        - Queries
```

**Examples**

```curl
---
description: |-
  Valid query
name: RestExplainValid
---
var url = "/_api/explain";
var cn = "products";
db._drop(cn);
db._create(cn);
for (var i = 0; i < 10; ++i) { db.products.save({ id: i }); }
body = {
  query : "FOR p IN products RETURN p"
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  A plan with some optimizer rules applied
name: RestExplainOptimizerRules
---
var url = "/_api/explain";
var cn = "products";
db._drop(cn);
db._create(cn);
db.products.ensureIndex({ type: "persistent", fields: ["id"] });
for (var i = 0; i < 10; ++i) { db.products.save({ id: i }); }
body = {
  query : "FOR p IN products LET a = p.id FILTER a == 4 LET name = p.name SORT p.id LIMIT 1 RETURN name",
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  Using some options
name: RestExplainOptions
---
var url = "/_api/explain";
var cn = "products";
db._drop(cn);
db._create(cn);
db.products.ensureIndex({ type: "persistent", fields: ["id"] });
for (var i = 0; i < 10; ++i) { db.products.save({ id: i }); }
body = {
  query : "FOR p IN products LET a = p.id FILTER a == 4 LET name = p.name SORT p.id LIMIT 1 RETURN name",
  options : {
    maxNumberOfPlans : 2,
    allPlans : true,
    optimizer : {
      rules: [ "-all", "+use-index-for-sort", "+use-index-range" ]
    }
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  Returning all plans
name: RestExplainAllPlans
---
var url = "/_api/explain";
var cn = "products";
db._drop(cn);
db._create(cn);
db.products.ensureIndex({ type: "persistent", fields: ["id"] });
body = {
  query : "FOR p IN products FILTER p.id == 25 RETURN p",
  options: {
    allPlans: true
  }
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  A query that produces a warning
name: RestExplainWarning
---
var url = "/_api/explain";
body = {
  query : "FOR i IN 1..10 RETURN 1 / 0"
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
```

```curl
---
description: |-
  Invalid query (missing bind parameter)
name: RestExplainInvalid
---
var url = "/_api/explain";
var cn = "products";
db._drop(cn);
db._create(cn);
body = {
  query : "FOR p IN products FILTER p.id == @id LIMIT 2 RETURN p.n"
};

var response = logCurlRequest('POST', url, body);

assert(response.code === 400);

logJsonResponse(response);
db._drop(cn);
```

```curl
---
description: |-
  The data returned in the **plan** attribute of the result contains one element per AQL top-level statement
  (i.e. `FOR`, `RETURN`, `FILTER` etc.). If the query optimizer removed some unnecessary statements,
  the result might also contain less elements than there were top-level statements in the AQL query.

  The following example shows a query with a non-sensible filter condition that
  the optimizer has removed so that there are less top-level statements.
name: RestExplainEmpty
---
var url = "/_api/explain";
var cn = "products";
db._drop(cn);
db._create(cn, { waitForSync: true });
body = '{ "query" : "FOR i IN [ 1, 2, 3 ] FILTER 1 == 2 RETURN i" }';

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
db._drop(cn);
```

### Parse an AQL query

```openapi
paths:
  /_db/{database-name}/_api/query:
    post:
      operationId: parseAqlQuery
      description: |
        This endpoint is for query validation only. To actually query the database,
        see `/api/cursor`.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - query
              properties:
                query:
                  description: |
                    To validate a query string without executing it, the query string can be
                    passed to the server via an HTTP POST request.
                  type: string
      responses:
        '200':
          description: |
            If the query is valid, the server will respond with *HTTP 200* and
            return the names of the bind parameters it found in the query (if any) in
            the `bindVars` attribute of the response. It will also return an array
            of the collections used in the query in the `collections` attribute.
            If a query can be parsed successfully, the `ast` attribute of the returned
            JSON will contain the abstract syntax tree representation of the query.
            The format of the `ast` is subject to change in future versions of
            ArangoDB, but it can be used to inspect how ArangoDB interprets a given
            query. Note that the abstract syntax tree will be returned without any
            optimizations applied to it.
        '400':
          description: |
            The request is malformed or the query contains a parse error.
            The body of the response contains the error details embedded in a JSON object.
      tags:
        - Queries
```

**Examples**

```curl
---
description: |-
  a valid query
name: RestQueryValid
---
var url = "/_api/query";
var body = '{ "query" : "FOR i IN 1..100 FILTER i > 10 LIMIT 2 RETURN i * 3" }';

var response = logCurlRequest('POST', url, body);

assert(response.code === 200);

logJsonResponse(response);
```

```curl
---
description: |-
  an invalid query
name: RestQueryInvalid
---
var url = "/_api/query";
var body = '{ "query" : "FOR i IN 1..100 FILTER i = 1 LIMIT 2 RETURN i * 3" }';

var response = logCurlRequest('POST', url, body);

assert(response.code === 400);

logJsonResponse(response);
```

### List all AQL optimizer rules

```openapi
paths:
  /_db/{database-name}/_api/query/rules:
    get:
      operationId: getAqlQueryOptimizerRules
      description: |
        A list of all optimizer rules and their properties.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database.
          schema:
            type: string
      responses:
        '200':
          description: |
            is returned if the list of optimizer rules can be retrieved successfully.
          content:
            application/json:
              schema:
                description: |
                  An array of objects. Each object describes an AQL optimizer rule.
                type: array
                items:
                  type: object
                  required:
                    - name
                    - flags
                  properties:
                    name:
                      description: |
                        The name of the optimizer rule as seen in query explain outputs.
                      type: string
                    flags:
                      description: |
                        An object with the properties of the rule.
                      type: object
                      required:
                        - hidden
                        - clusterOnly
                        - canBeDisabled
                        - canCreateAdditionalPlans
                        - disabledByDefault
                        - enterpriseOnly
                      properties:
                        hidden:
                          description: |
                            Whether the rule is displayed to users. Internal rules are hidden.
                          type: boolean
                        clusterOnly:
                          description: |
                            Whether the rule is applicable in the cluster deployment mode only.
                          type: boolean
                        canBeDisabled:
                          description: |
                            Whether users are allowed to disable this rule. A few rules are mandatory.
                          type: boolean
                        canCreateAdditionalPlans:
                          description: |
                            Whether this rule may create additional query execution plans.
                          type: boolean
                        disabledByDefault:
                          description: |
                            Whether the optimizer considers this rule by default.
                          type: boolean
                        enterpriseOnly:
                          description: |
                            Whether the rule is implemented in the non-public enterprise code.
                          type: boolean
      tags:
        - Queries
```

**Examples**

```curl
---
description: |-
  Retrieve the list of all query optimizer rules:
name: RestQueryRules
---
var url = "/_api/query/rules";
var response = logCurlRequest('GET', url);
assert(response.code === 200);
logJsonResponse(response);
```
