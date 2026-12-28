---
title: SatelliteCollections
menuTitle: SatelliteCollections
weight: 250
description: >-
  Collections synchronously replicated to all servers to enable local joins
---
When doing joins in an ArangoDB cluster data has to be exchanged between different servers.

Joins are executed on a Coordinator. It prepares an execution plan
and executes it. When executing, the Coordinator contacts all shards of the
starting point of the join and ask for their data. The DB-Servers carrying
out this operation loads all its local data and then ask the cluster for
the other part of the join. Again, this is distributed to all involved shards
of this join part.

In sum this results in much network traffic and slow results depending of the
amount of data that has to be sent throughout the cluster.

SatelliteCollections are collections that are intended to address this issue.
They facilitate the synchronous replication and replicate all their data
to all DB-Servers that are part of the cluster.

This enables the DB-Servers to execute that part of any join locally.

This greatly improves performance for such joins at the costs of increased
storage requirements and poorer write performance on this data.

To create a SatelliteCollection set the `replicationFactor` of this collection
to "satellite".

Using _arangosh_:

```js
db._create("satellite", {"replicationFactor": "satellite"});
```

## A full example

```js
---
name: satelliteCollectionsSetup
description: |
  Create a SatelliteCollection and two regular collections with eight shards
  each:
type: cluster
---
db._create("satellite", {replicationFactor: "satellite"});
db._create("nonsatellite", {numberOfShards: 8});
db._create("nonsatellite2", {numberOfShards: 8});
~addIgnoreCollection("satellite");
~addIgnoreCollection("nonsatellite");
~addIgnoreCollection("nonsatellite2");
```

```js
---
name: satelliteCollectionsNormalJoin
description: |
  Explain a join that doesn't involve SatelliteCollections. Each `RemoteNode` in
  the execution plan stands for data being sent between the Coordinator and the
  DB-Servers:
type: cluster
---
db._explain(`FOR doc IN nonsatellite FOR doc2 IN nonsatellite2 RETURN 1`, {}, {colors: false});
```

All shards involved querying the `nonsatellite` collection fan out via the
Coordinator to the shards of `nonsatellite`. In sum, 8 shards open 8 connections
to the Coordinator, asking for the results of the `nonsatellite2` join. The Coordinator
fans out to the 8 shards of `nonsatellite2`. So there is quite some
network traffic.

```js
---
name: satelliteCollectionsSatelliteJoin
description: |
  Explain the same join but with a SatelliteCollection. There is only a single
  `RemoteNode` left, for sending the result to the Coordinator:
type: cluster
---
db._explain(`FOR doc IN nonsatellite FOR doc2 IN satellite RETURN 1`, {}, {colors: false});
~removeIgnoreCollection("satellite");
~removeIgnoreCollection("nonsatellite");
~removeIgnoreCollection("nonsatellite2");
```

In this scenario all shards of `nonsatellite` are contacted. However,
as the join is a satellite join all shards can do the join locally
as the data is replicated to all servers reducing the network overhead
dramatically.

If a SatelliteCollection is joined in between two other collections, like
`sat` in `FOR e1 IN edges FOR v IN sat FILTER v._id == e1._from FOR e2 IN edges`,
the join with the SatelliteCollection is performed on the shards of the
collection that comes before it (`e1`). This way, the lookups in the
SatelliteCollection run once per row of `e1`, on the same DB-Server. If the
join was performed on the shards of the collection that comes after it (`e2`)
instead, the rows of `e1` would be sent to every shard of `e2` and each of these
shards would repeat the same lookups, multiplying the work by the number of
shards. The optimizer only uses the subsequent
collection if joining with the preceding one is not possible.

Moreover, if the values of the SatelliteCollection determine the shard key of
the subsequent collection, the rows are only sent to the relevant shards
instead of all shards (see the `upgrade-scatter-to-distribute` optimizer rule).

## Caveats

The cluster automatically keeps all SatelliteCollections on all servers in sync
by facilitating the synchronous replication. This means that writes are executed
on the leader only, and this server coordinates replication to the followers.
If a follower doesn't answer in time (due to network problems, temporary shutdown, etc.)
it may be removed as a follower. This is being reported to the Agency.

The follower (once back in business) then periodically checks the Agency and knows
that it is out of sync. It then automatically catches up. This may take a while
depending on how much data has to be synced. When doing a join involving the `satellite`
you can specify how long the DB-Server is allowed to wait for sync until the query
is being aborted. See [Cursors](http-api/queries/aql-queries.md#create-a-cursor) for details.

During network failure there is also a minimal chance that a query was properly
distributed to the DB-Servers but that a previous satellite write could not be
replicated to a follower and the leader dropped the follower. The follower however
only checks every few seconds if it is really in sync so it might indeed deliver
stale results.
