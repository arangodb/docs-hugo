---
title: SmartJoins
menuTitle: SmartJoins
weight: 255
description: >-
  SmartJoins allow to execute co-located join operations among identically
  sharded collections
---
## Cluster joins without being smart

When doing joins in an ArangoDB cluster, data has to be exchanged between different servers.
Joins between different collections in a cluster normally require roundtrips between the 
shards of these collections for fetching the data. Requests are routed through an extra
Coordinator hop.

For example, with two collections `c1` and `c2` with 4 shards each, the Coordinator 
initially contacts the 4 shards of `c1`. In order to perform the join, the DB-Server nodes 
which manage the actual data of `c1` need to pull the data from the other collection, `c2`.
This causes extra roundtrips via the Coordinator, which then pulls the data for `c2` 
from the responsible shards.

```js
---
name: smartJoinsWithout
description: |
  Explain a join of two collections that are sharded independently. Each
  `RemoteNode` in the execution plan stands for data being sent between the
  Coordinator and the DB-Servers:
type: cluster
---
~db._create("c1", {numberOfShards: 4});
~db._create("c2", {numberOfShards: 4});
db._explain(`FOR doc1 IN c1 FOR doc2 IN c2 FILTER doc1._key == doc2._key RETURN doc1`, {}, {colors: false});
```

This is the general query execution, and it makes sense if there is no further
information available about how the data is actually distributed to the individual
shards. It works in case `c1` and `c2` have a different amount of shards, or use 
different shard keys or strategies. However, it comes with the additional cost of 
having to do 4 x 4 requests to perform the join.

## Sharding two collections identically using distributeShardsLike

In the specific case that the two collections have the same number of shards, the 
data of the two collections can be co-located on the same server for the same shard 
key values. In this case, the extra hop via the Coordinator is not necessary.

The query optimizer removes the extra hop for the join in case it can prove
that data for the two collections is co-located.

The first step is thus to make the two collections shard their data alike. This can 
be achieved by making the `distributeShardsLike` attribute of one of the collections
refer to the other collection.

```js
---
name: smartJoinsSetup
description: |
  Create two collections with the same sharding by setting
  `distributeShardsLike` for the second collection, using _arangosh_:
type: cluster
---
db._create("c1", {numberOfShards: 4, shardKeys: ["_key"]});
db._create("c2", {shardKeys: ["_key"], distributeShardsLike: "c1"});
~addIgnoreCollection("c1");
~addIgnoreCollection("c2");
```

Now the collections `c1` and `c2` not only have the same shard keys, but they
also locate their data for the same shard keys values on the same server.

Let's check how the data actually gets distributed now.

```js
---
name: smartJoinsShards
description: |
  Confirm that the two collections have four shards each. The output shows which
  DB-Server is responsible for each of the shards:
type: cluster
---
db.c1.shards(true);
db.c2.shards(true);
```

Because we have told both collections that distribute their data alike, their
shards are now also populated alike.

```js
---
name: smartJoinsCounts
description: |
  Insert 100 documents with the same document keys into both collections and
  count the documents per shard:
type: cluster
---
db._query(`FOR i IN 0..99 INSERT { _key: CONCAT("test", i) } INTO c1`);
db._query(`FOR i IN 0..99 INSERT { _key: CONCAT("test", i) } INTO c2`);
db.c1.count(true);
db.c2.count(true);
```

If you match up the shards of the two collections in the order of the shard names,
you can see that the first shard of `c1` has the same number of documents as the
first shard of `c2`, that the second shard of `c1` has the same number of documents
as the second shard of `c2`, etc.
Additionally, we can see from the shard-to-server distribution above that the
corresponding shards from `c1` and `c2` always reside on the same DB-Server node.
This is a precondition for running joins locally, and thanks to the effects of
`distributeShardsLike` it is now satisfied!

## SmartJoins using distributeShardsLike

With the two collections in place like this, an AQL query that uses a FILTER condition
that refers from the shard key of the one collection to the shard key of the other collection
and compares the two shard key values by equality is eligible for the query
optimizer's "smart-joins" optimization.

```js
---
name: smartJoinsDistributeShardsLike
description: |
  Explain a join on the shard keys. The `smart-joins` optimizer rule is applied
  and there is only a single `RemoteNode` left:
type: cluster
---
db._explain(`FOR doc1 IN c1 FOR doc2 IN c2 FILTER doc1._key == doc2._key RETURN doc1`, {}, {colors: false});
~removeIgnoreCollection("c1");
~removeIgnoreCollection("c2");
~db._drop("c2");
~db._drop("c1");
```

As can be seen above, the extra hop via the Coordinator is gone here, which means
less cluster-internal traffic and a faster response time.

SmartJoins also work if the shard key of the second collection is not `_key`,
and even for non-unique shard key values.

```js
---
name: smartJoinsOtherShardKey
description: |
  Use `parent` as the shard key of the second collection, with ten documents for
  each `parent` value, and explain a join on this attribute:
type: cluster
---
db._create("c1", {numberOfShards: 4, shardKeys: ["_key"]});
db._create("c2", {shardKeys: ["parent"], distributeShardsLike: "c1"});
db.c2.ensureIndex({ type: "persistent", fields: ["parent"] });
db._query(`FOR i IN 0..99 INSERT { _key: CONCAT("test", i) } INTO c1`);
db._query(`FOR i IN 0..99 FOR j IN 1..10 INSERT { parent: CONCAT("test", i) } INTO c2`);
db._explain(`FOR doc1 IN c1 FOR doc2 IN c2 FILTER doc1._key == doc2.parent RETURN doc1`, {}, {colors: false});
~db._drop("c2");
~db._drop("c1");
```

{{< tip >}}
All above examples used two collections only. SmartJoins also work when joining
more than two collections/Views which have the same data distribution enforced via their
`distributeShardsLike` attribute and using the shard keys as the join criteria as shown above.
{{< /tip >}}

## SmartJoins using smartJoinAttribute

In case the join on the second collection must be performed on a non-shard key
attribute, there is the option to specify a `smartJoinAttribute` for the collection.
Note that for this case, setting `distributeShardsLike` is still required here, and that
only a single `shardKeys` attribute can be used.
The single attribute name specified in the `shardKeys` attribute for the collection must end
with a colon character then.

This `smartJoinAttribute` must be populated for all documents in the collection,
and must always contain a string value. The value of the `_key` attribute for each
document must consist of the value of the `smartJoinAttribute`, a colon character
and then some other user-defined key component.

```js
---
name: smartJoinAttributeSetup
description: |
  Create the second collection with `parent` as the `smartJoinAttribute`. Note
  the colon at the end of the shard key, and that the document keys start with
  the `parent` value followed by a colon:
type: cluster
---
db._create("c1", {numberOfShards: 4, shardKeys: ["_key"]});
db._create("c2", {shardKeys: ["_key:"], smartJoinAttribute: "parent", distributeShardsLike: "c1"});
db.c2.ensureIndex({ type: "persistent", fields: ["parent"] });
db._query(`FOR i IN 0..99 INSERT { _key: CONCAT("test", i) } INTO c1`);
db._query(`FOR i IN 0..99 INSERT { _key: CONCAT("test", i, ":ownKey", i), parent: CONCAT("test", i) } INTO c2`);
~addIgnoreCollection("c1");
~addIgnoreCollection("c2");
```

Failure to populate the `smartJoinAttribute` with a string or not at all leads
to a document being rejected on insert, update or replace. Similarly, failure to
prefix a document's `_key` attribute value with the value of the `smartJoinAttribute`
also leads to the document being rejected.

```js
---
name: smartJoinAttributeInvalid
description: |
  Try to insert a document with a `parent` value that isn't a string, and a
  document with a key that doesn't start with the `parent` value:
type: cluster
---
db.c2.insert({ parent: 123 }); // expectedError(ERROR_NO_SMART_JOIN_ATTRIBUTE)
db.c2.insert({ _key: "123:test1", parent: "124" }); // expectedError(ERROR_KEY_MUST_BE_PREFIXED_WITH_SMART_JOIN_ATTRIBUTE)
```

```js
---
name: smartJoinAttributeJoin
description: |
  Explain a join via the `smartJoinAttribute` of the second collection:
type: cluster
---
db._explain(`FOR doc1 IN c1 FOR doc2 IN c2 FILTER doc1._key == doc2.parent RETURN doc1`, {}, {colors: false});
```

## Restricting SmartJoins to a single shard

If a FILTER condition is used on one of the shard keys, the optimizer also tries
to restrict the queries to just the required shards.

```js
---
name: smartJoinsSingleShard
description: |
  Explain a join for a single shard key value. The execution plan shows that
  only one shard of each collection is accessed:
type: cluster
---
db._explain(`FOR doc1 IN c1 FOR doc2 IN c2 FILTER doc1._key == 'test1' && doc1._key == doc2.parent RETURN doc1`, {}, {colors: false});
~removeIgnoreCollection("c1");
~removeIgnoreCollection("c2");
~db._drop("c2");
~db._drop("c1");
```

## Limitations

The SmartJoins optimization is currently triggered only for data selection queries,
but not for any data-manipulation operations such as INSERT, UPDATE, REPLACE, REMOVE
or UPSERT, neither traversals or subqueries.

It is only applied when joining two collections with an identical
sharding setup. This requires all involved but one collection to be created
with its `distributeShardsLike` attribute pointing to the collection that is
the exception. All collections forming a View must be sharded in the same way,
otherwise the View is not eligible.

It is restricted to be used with simple shard key attributes (such as `_key`, `productId`),
but not with nested attributes (e.g. `name.first`). There should be exactly one shard
key attribute defined for each collection.

The SmartJoins optimization requires that the involved collections are
joined on their shard key attributes (or `smartJoinAttribute`) using an equality
comparison. The filter conditions may contain `OR` conditions in addition to
the join condition, like
`FILTER doc1._key == doc2.parent AND (doc2.x == 1 OR doc2.y == 2)`.

Finally, the operations between the joined `FOR` loops are restricted:

- Only `FILTER` and `LET` operations may come between the two `FOR` loops.
- Only deterministic `FOR`, `FILTER`, `LET`, and `SORT` operations without data
  modifications may come between the joined `FOR` loops and their join
  condition.

Queries with other operations in these places, like `LIMIT`, `COLLECT`,
`WINDOW`, or data modifications, don't use SmartJoins.

## SmartJoins with Views

Views of the `arangosearch` type are eligible for SmartJoins, provided that
their underlying collections are eligible too.
