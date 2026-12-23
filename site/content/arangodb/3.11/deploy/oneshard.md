---
title: OneShard cluster deployments
menuTitle: OneShard
weight: 20
description: >-
  OneShard is a deployment option to store all collections of a database on a
  single cluster node, to combine the performance and the transactional
  guarantees of a single server with a fault-tolerant cluster setup
---
{{< tag "ArangoDB Enterprise Edition" "AMP" >}}

The OneShard option for ArangoDB clusters restricts all collections of a
database to a single shard so that every collection has `numberOfShards` set to `1`,
and all leader shards are placed on one DB-Server node. This way, whole queries
can be pushed to and executed on that server, massively reducing cluster-internal
communication. The Coordinator only gets back the final result.

Queries are always limited to a single database, and with the data of a whole
database on a single node, the OneShard option allows running transactions with
ACID guarantees on shard leaders.

Collections can have replicas by setting a `replicationFactor` greater than `1`
as usual. For each replica, the follower shards are all placed on one DB-Server
node when using the OneShard option. This allows for a quick failover in case
the DB-Server with the leader shards fails.

A OneShard setup is highly recommended for most graph use cases and join-heavy
queries.

{{< info >}}
For graphs larger than what fits on a single DB-Server node, you can use the
[SmartGraphs](../graphs/smartgraphs/_index.md) feature to efficiently limit the
network hops between Coordinator and DB-Servers.
{{< /info >}}

Without the OneShard feature query processing works as follows in a cluster:

- The Coordinator accepts and analyzes the query.
- If collections are accessed then the Coordinator distributes the accesses
  to collections to different DB-Servers that hold parts (shards) of the
  collections in question.
- This distributed access requires network-traffic from Coordinator to
  DB-Servers and back from DB-Servers to Coordinators and is therefore
  expensive.

Another cost factor is the memory and CPU time required on the Coordinator
when it has to process several concurrent complex queries. In such
situations Coordinators may become a bottleneck in query processing,
because they need to send and receive data on several connections, build up
results for collection accesses from the received parts followed by further
processing.

![OneShard vs. Sharded Cluster Setup](../../../images/cluster-sharded-oneshard.png)

If the database involved in a query is a OneShard database,
then the OneShard optimization can be applied to run the query on the 
responsible DB-Server node like on a single server. However, it still being
a cluster setup means collections can be replicated synchronously to ensure
resilience etc.

### How to use the OneShard feature

The OneShard feature is enabled by default if you use the ArangoDB
Enterprise Edition and if the database is sharded as `"single"`. In this case the
optimizer rule `cluster-one-shard` is applied automatically. 
There are two ways to achieve this:

- If you want your entire cluster to be a OneShard deployment, use the
  [startup option](../components/arangodb-server/options.md#cluster)
  `--cluster.force-one-shard`. It sets the immutable `sharding` database
  property to `"single"` for all newly created databases, which in turn
  enforces the OneShard conditions for collections that are created in it.
  The `_graphs` system collection is used for `distributeShardsLike`.

- For individual OneShard databases, set the `sharding` database property to `"single"`
  to enforce the OneShard condition. The `_graphs` system collection is used for
  `distributeShardsLike`. It is not possible to change the `sharding` database
  property afterwards or overwrite this setting for individual collections.
  For non-OneShard databases the value of the `sharding` database property is
  either `""` or `"flexible"`.

{{< info >}}
The prototype collection does not only control the sharding, but also the
replication factor for all collections which follow its example. If the
`_graphs` system collection is used for `distributeShardsLike`, then the
replication factor can be adjusted by changing the `replicationFactor`
property of the `_graphs` collection (affecting this and all following
collections) or via the startup option `--cluster.system-replication-factor`
(affecting all system collections and all following collections).
{{< /info >}}

**Example**

The easiest way to make use of the OneShard feature is to create a database
with the extra option `{ sharding: "single" }`.

```js
---
name: oneShardDatabase
description: |
  Create a database with the `sharding` option set to `"single"` and check the
  database properties:
type: cluster
---
db._useDatabase("_system");
db._createDatabase("oneShardDB", { sharding: "single" });
db._useDatabase("oneShardDB");
db._properties();
~db._useDatabase("_system");
~addIgnoreDatabase("oneShardDB");
```

```js
---
name: oneShardCollection
description: |
  Create a collection in the OneShard database as usual and check its
  properties:
type: cluster
---
~db._useDatabase("oneShardDB");
db._create("example1");
db.example1.properties();
```

As you can see, the `numberOfShards` is set to `1` and `distributeShardsLike`
is set to `_graphs`. These attributes have automatically been set
because the `{ "sharding": "single" }` options object was 
specified when creating the database.

To do this manually for individual collections, use `{ "sharding": "flexible" }`
on the database level and then create a collection in the following way:

```js
db._create("example2", { "numberOfShards": 1 , "distributeShardsLike": "_graphs" })
```

Here, the `_graphs` collection is used again, but any other existing
collection that has not been created with the `distributeShardsLike`
option itself can be used as well in a flexibly sharded database.

### Running Queries

```js
---
name: oneShardQuery
description: |
  Insert 10,000 documents into a collection of the OneShard database, then
  explain a query to inspect the execution plan:
type: cluster
---
~db._useDatabase("oneShardDB");
db._create("example");
db._query(`FOR i IN 0..9999 INSERT { value: i } INTO example`);
var q = "FOR doc IN @@collection FILTER doc.value % 2 == 0 SORT doc.value ASC LIMIT 10 RETURN doc";
db._explain(q, { "@collection": "example" }, {colors: false});
~db._useDatabase("_system");
~removeIgnoreDatabase("oneShardDB");
```

As it can be seen in the explain output, almost the complete query is
executed on the DB-Server (`DBS` for nodes 1-7) and only 10 documents are
transferred to the Coordinator. In case you do the same with a collection
that consists of several shards, you get a different result.

```js
---
name: shardedDatabaseQuery
description: |
  Explain the same query for a collection with five shards in a regular
  database. The results of the shards need to be merged on the Coordinator:
type: cluster
---
db._useDatabase("_system");
db._createDatabase("shardedDB");
db._useDatabase("shardedDB");
db._properties();
db._create("example", { numberOfShards: 5 });
db._query(`FOR i IN 0..9999 INSERT { value: i } INTO example`);
var q = "FOR doc IN @@collection FILTER doc.value % 2 == 0 SORT doc.value ASC LIMIT 10 RETURN doc";
db._explain(q, { "@collection": "example" }, {colors: false});
~db._useDatabase("_system");
```

{{< tip >}}
It can be checked whether the OneShard feature is active or not by
inspecting the explain output. If the list of rules contains
`cluster-one-shard`, then the feature is active for the given query.
{{< /tip >}}

Without the OneShard feature, all documents potentially have to be sent to
the Coordinator for further processing. With this simple query, this is actually
not true, because other optimizations reduce the number of documents. Every shard
sorts its documents and only returns the first 10 of them. But still, up to
50 documents are transferred from the DB-Servers to the Coordinator, which needs to
merge the sorted results of the five shards and apply the `LIMIT` of 10 documents again.
In the OneShard case, no such additional work is necessary on the Coordinator.

### ACID Transactions on Leader Shards

ArangoDB's transactional guarantees are tunable. For transactions to be ACID
on the leader shards in a cluster, a few things need to be considered:

- The AQL query or [Stream Transaction](../develop/http-api/transactions/stream-transactions.md)
  must be eligible for the OneShard optimization, so that it is executed on a
  single DB-Server node.
- To ensure durability, enable `waitForSync` on query level to wait until data
  modifications have been written to disk.
- The collection option `writeConcern: 2` makes sure that a transaction is only
  successful if at least one follower shard is in sync with the leader shard,
  for a total of two shard replicas.
- The RocksDB storage engine uses intermediate commits for larger document
  operations carried out by standalone AQL queries
  (outside of JavaScript Transactions and Stream Transactions).
  This potentially breaks the atomicity of transactions. To prevent
  this for individual queries you can increase `intermediateCommitSize`
  (default 512 MB) and `intermediateCommitCount` accordingly as query option.
  Also see [Known limitations for AQL queries](../aql/fundamentals/limitations.md#storage-engine-properties).

### Limitations

The OneShard optimization is used automatically for all eligible AQL queries
and Stream Transactions.

For AQL queries, any of the following factors currently makes a query
unsuitable for the OneShard optimization:

- The query accesses collections with more than a single shard, different leader
  DB-Servers, or different `distributeShardsLike` prototype collections
- The query writes into a SatelliteCollection
- The query accesses an edge collection of a SmartGraph
- Usage of AQL functions that can only execute on Coordinators.
  These functions are:
  - `APPLY`
  - `CALL`
  - `COLLECTION_COUNT`
  - `COLLECTIONS`
  - `CURRENT_DATABASE`
  - `CURRENT_USER`
  - `FULLTEXT`
  - `NEAR`
  - `SCHEMA_GET`
  - `SCHEMA_VALIDATE`
  - `V8`
  - `VERSION`
  - `WITHIN`
  - `WITHIN_RECTANGLE`
  - User-defined AQL functions (UDFs)
