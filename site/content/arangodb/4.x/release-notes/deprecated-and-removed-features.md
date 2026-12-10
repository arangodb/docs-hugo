---
title: Deprecated and removed features
menuTitle: Deprecated and removed features
weight: 100
description: >-
  Features listed in this section should no longer be used, because they are considered obsolete and may get removed in a future release
aliases:
  - ../components/tools/arangorestore/fast-cluster-restore # 3.10 -> 3.11
  - ../develop/drivers/csharp-dotnet # 3.10 -> 3.11
  - ../components/arangodb-server/ldap # 3.11 -> 3.11
  - ../data-science/pregel # 3.11 -> 3.11
  - ../data-science/pregel/algorithms # 3.11 -> 3.11
  - ../develop/http-api/pregel # 3.11 -> 3.11
  - ../deploy/active-failover # 3.11 -> 3.12
  - ../deploy/active-failover/administration # 3.11 -> 3.12
  - ../deploy/active-failover/manual-start # 3.11 -> 3.12
  - ../deploy/active-failover/using-the-arangodb-starter # 3.11 -> 3.12
  - ../deploy/arangosync # 3.11 -> 3.11
  - ../deploy/arangosync/administration # 3.11 -> 3.11
  - ../deploy/arangosync/monitoring # 3.11 -> 3.11
  - ../deploy/arangosync/operations-and-maintenance # 3.11 -> 3.11
  - ../deploy/arangosync/security # 3.11 -> 3.11
  - ../deploy/arangosync/troubleshooting # 3.11 -> 3.11
  - ../deploy/arangosync/deployment # 3.11 -> 3.11
  - ../deploy/arangosync/deployment/arangodb-cluster # 3.11 -> 3.11
  - ../deploy/arangosync/deployment/arangosync-master # 3.11 -> 3.11
  - ../deploy/arangosync/deployment/arangosync-workers # 3.11 -> 3.11
  - ../deploy/arangosync/deployment/prometheus-and-grafana # 3.11 -> 3.11
  - ../operations/installation/macos # 3.11 -> 3.12
  - ../operations/installation/windows # 3.11 -> 3.12
  - ../operations/installation/compiling # 3.11 -> 3.11
  - ../operations/installation/compiling/compile-on-debian # 3.11 -> 3.11
  - ../operations/installation/compiling/running-custom-build # 3.11 -> 3.11
  - ../operations/installation/compiling/compile-on-windows # 3.11 -> 3.11
  - ../operations/installation/compiling/recompiling-jemalloc # 3.11 -> 3.11
  - ../operations/upgrading/manual-deployments/active-failover # 3.11 -> 3.12
  - ../operations/upgrading/os-specific-information/macos # 3.11 -> 3.12
  - ../operations/upgrading/os-specific-information/windows # 3.11 -> 3.12
  - ../develop/http-api/batch-requests # 3.12 -> 4.x
  - ../develop/transactions/javascript-transactions # 3.12 -> 4.x
  - ../develop/http-api/transactions/javascript-transactions # 3.12 -> 4.x
  - ../develop/http-api/monitoring/statistics # 3.12 -> 4.x
  - ../components/web-interface # 3.12 -> 4.x
  - ../components/web-interface/cluster # 3.12 -> 4.x
  - ../components/web-interface/collections # 3.12 -> 4.x
  - ../components/web-interface/dashboard # 3.12 -> 4.x
  - ../components/web-interface/document # 3.12 -> 4.x
  - ../components/web-interface/graphs # 3.12 -> 4.x
  - ../components/web-interface/logs # 3.12 -> 4.x
  - ../components/web-interface/queries # 3.12 -> 4.x
  - ../components/web-interface/users # 3.12 -> 4.x
  - ../components/web-interface/services # 3.12 -> 4.x
  - ../develop/http-api/foxx # 3.12 -> 4.x
  - ../components/tools/foxx-cli # 3.12 -> 4.x
  - ../components/tools/foxx-cli/details # 3.12 -> 4.x
  - ../develop/foxx-microservices # 3.12 -> 4.x
  - ../develop/foxx-microservices/deployment # 3.12 -> 4.x
  - ../develop/foxx-microservices/getting-started # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/access-from-the-browser # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/authentication-and-sessions # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/development-mode # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/foxx-in-a-cluster # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/linking-services-together # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/making-requests # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/scripts-and-scheduling # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/testing-foxx-services # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/using-node-modules # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/using-webpack-with-foxx # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/working-with-collections # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/working-with-files # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/working-with-routers # 3.12 -> 4.x
  - ../develop/foxx-microservices/guides/writing-queries # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/configuration # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/related-modules # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/related-modules/authentication # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/related-modules/graphql # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/related-modules/oauth-1-0a # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/related-modules/oauth-2-0 # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/related-modules/queues # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/routers # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/routers/endpoints # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/routers/middleware # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/routers/request # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/routers/response # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/service-context # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/service-manifest # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware/session-storages # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware/session-storages/collection-storage # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware/session-storages/jwt-storage # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware/session-transports # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware/session-transports/cookie-transport # 3.12 -> 4.x
  - ../develop/foxx-microservices/reference/sessions-middleware/session-transports/header-transport # 3.12 -> 4.x
  - ../develop/http-api/tasks # 3.12 -> 4.x
  - ../develop/javascript-api/actions # 3.12 -> 4.x
  - ../develop/javascript-api/tasks # 3.12 -> 4.x
  - ../aql/user-defined-functions # 3.12 -> 4.x
  - ../develop/http-api/queries/user-defined-aql-functions # 3.12 -> 4.x
  - ../operations/troubleshooting/emergency-console # 3.12 -> 4.x
  - ../components/tools/arangobench # 3.12 -> 4.x
  - ../components/tools/arangobench/options # 3.12 -> 4.x
  - ../aql/functions/fulltext # 3.12 -> 4.x
  - ../develop/http-api/indexes/fulltext # 3.12 -> 4.x
  - ../indexes-and-search/indexing/working-with-indexes/fulltext-indexes # 3.12 -> 3.12
  - ../develop/http-api/replication/replication-applier # 3.12 -> 3.12
  - ../develop/http-api/replication/other-replication-commands # 3.12 -> 3.12
  - ../operations/administration/telemetrics # 3.12 -> 3.12
---
Features listed on this page should no longer be used because they have been
deprecated and may get removed in a future release, or have been removed already
and are thus no longer available.

Deprecated features are still available for backward compatibility, but you should
update your applications to prepare for upgrades of ArangoDB that may remove the
features. There are usually alternatives to replace the old features with.

{{< info >}}
This page only lists significant obsolete features but not minor API changes.
See the [Release notes](_index.md) of the respective versions for
detailed information about breaking changes before upgrading.
{{< /info >}}

- **Aardvark web interface**:\
  The web interface is no longer built into the ArangoDB server (_arangod_).
  The old web interface served by _arangod_, also known as _Aardvark_, has been
  replaced by new web interfaces that run separately from the database core:

  - If you use the Arango Contextual Data Platform, there is a new, integrated
    web interface also known as the platform UI.
  - If you use ArangoDB standalone, there is a new web interface you can run
    alongside the server also known as the core UI.

- **JavaScript Transactions**:\
  Submitting single-request transactions that leverage ArangoDB's JavaScript API
  to run complex operations is no longer supported.

  For rather simple transactions, you might be able to use [AQL queries](../aql/_index.md)
  instead. Subqueries and the ternary operator are useful tools for this.
  You can read from multiple collections as well as write to multiple collections,
  but you cannot perform reads after writes for a given collection.
  
  To port more complex transactions, you may use
  [Stream Transactions](../develop/transactions/stream-transactions.md).
  The main operations they support are document CRUD and AQL queries. Unlike
  with JavaScript Transactions, you can start a Stream Transaction, then issue
  individual operations, and eventually decide whether to abort or commit the
  transaction with all its operations. You can therefore put logic on the
  client-side if it's too complex to port to AQL.

- **Foxx microservices**:\
  The Foxx microservice framework including tasks/queues, the related
  startup options, JavaScript modules, and HTTP API endpoints have been removed.
  The _foxx-cli_ tool has been discontinued as well.

  You may use Node.js together with the [arangojs driver](../../../ecosystem/drivers/javascript.md)
  to work with ArangoDB from the outside using JavaScript as your language.

  You can rewrite existing Foxx services or create new user-defined services for
  the [Arango Contextual Data Platform](../../../contextual-data-platform/_index.md).
  See the [Container Manager](../../../contextual-data-platform/4.x/container-manager/_index.md)
  to learn how to bring your own code and containers.

- **User-defined AQL functions (UDFs)**:\
  The ability to register custom functions for the AQL query language written
  in JavaScript has been removed.

  <!-- TODO: Hygenic macros for some use cases (once supported) -->

- **Emergency console**:\
  The ArangoDB server process could be started in an interactive command-line
  mode (JavaScript REPL) with the `--console` option. This was primarily used
  for debugging purposes in the development of _arangod_.
  This option and feature have been removed.

- **arangobench**:\
  The benchmark and test tool _arangobench_ has been removed. It was primarily
  used internally in the development of ArangoDB.

- **Native Windows and macOS support**:\
  Starting with v3.12, the native platform support for the Windows and macOS
  operating systems has been removed and ArangoDB packages for Windows and macOS
  are not provided anymore. You can use the official
  [Docker images](../operations/installation/docker.md) instead, to run ArangoDB
  in Linux containers.

- **Active Failover deployment mode**:\
  Running a single server with asynchronous replication to one or more passive
  single servers for automatic failover is no longer supported from v3.12.0 onward.
  You can use [cluster deployments](../deploy/cluster/_index.md) instead, which
  offer better resilience and synchronous replication.

- **Datacenter-to-Datacenter Replication (DC2DC)**:\
  The Datacenter-to-Datacenter Replication for cluster deployments including the
  _arangosync_ tool is no longer supported from v3.12 onward.

- **LDAP authentication**:\
  ArangoDB user authentication with an LDAP server in the Enterprise Edition is
  no longer available starting with v3.12.0.

- **VelocyStream protocol**:\
  ArangoDB's own bi-directional asynchronous binary protocol VelocyStream is no
  longer supported. VelocyPack remains as ArangoDB's binary storage format and
  you can continue to use it in transport over the HTTP protocol, as well as use
  JSON over the HTTP protocol.

- **Standalone Agency and Agency HTTP API**:\
  The Standalone Agency deployment mode and the corresponding Agency HTTP API
  are no longer available starting with v3.12.0. 

- **Little-endian on-disk key format for the RocksDB storage engine**:\
  The little-endian on-disk key format for the RocksDB storage engine is
  deprecated and support is removed in v3.12.0.

  Only deployments that were set up with the RocksDB storage engine using
  ArangoDB v3.2 or v3.3 and that have been upgraded since then are affected.

  See [Incompatible changes in ArangoDB 3.12](version-3.12/incompatible-changes-in-3-12.md#little-endian-on-disk-key-format-for-the-rocksdb-storage-engine-unsupported)
  for details.

- **Pregel**:\
  The distributed iterative graph processing (Pregel) system is no longer supported
  from v3.12 onward. All Pregel graph algorithms, the Pregel JavaScript API and
  HTTP API, and everything else related to Pregel has been removed.
  All other graph features including AQL graph traversals and path finding
  algorithms are unaffected.

- **Telemetrics**:\
  ArangoDB gathered anonymous information on its usage and feature utilization
  since v3.11.0 unless disabled. Telemetrics have been removed in v3.12.10.

- **Cloud Migration Tool**:\
  The `arangosync-migration` tool to move from on-premises to the cloud is not
  available anymore.

- **Self-compiling**:\
  The features formerly exclusive to the Enterprise Edition are included in the
  Community Edition from v3.12.5 onward, but only in the prebuilt packages and
  official container images. The source code of these features is not public.
  For instructions to compile the public code, see
  [`CONTRIBUTING.md`](https://github.com/arangodb/arangodb/blob/devel/CONTRIBUTING.md#building)
  in the `arangodb/arangodb` repository.

- **Fast cluster restore procedure**:\
  The procedure for speeding up _arangorestore_ in a cluster environment has been
  removed from the documentation because the tool supports threading more
  multiple collections (from version 3.3 onward) as well as single collections
  (from version 3.8 onward using the non-enveloped format). For even faster
  restoration with zero downtime, you can use _arangobackup_ for
  [Hot Backups](../operations/backup-and-restore.md/#hot-backups).

- **C# / .NET driver**:\
  The [arangodb-net-standard](https://github.com/ArangoDB-Community/arangodb-net-standard)
  driver is not an official ArangoDB driver anymore but may still be maintained
  by the community.

- **Leader/Follower Deployment Mode**:\
  The Leader/Follower deployment mode is deprecated and already removed from
  documentation. OneShard databases in clusters are a better alternative.

- **Skiplist and hash indexes**:\
  Skiplist and hash indexes have been deprecated in 3.9 and are removed in
  ArangoDB v4.0. They were merely aliases for the
  [`persistent` index type](../indexes-and-search/indexing/basics.md#persistent-index)
  with the RocksDB storage engine.

- **Bundled NPM modules**:\
  The bundled NPM modules `aqb`, `chai`, `dedent`, `error-stack-parser`,
  `graphql-sync`, `highlight.js`, `i` (inflect), `iconv-lite`, `joi`,
  `js-yaml`, `lodash`, `minimatch`, `qs`, `semver`, `sinon`, and `timezone`
  have been deprecated in 3.9 and will be removed in a future version of ArangoDB.

- **Batch Requests API**:\
  The batch request HTTP API with the `/_api/batch` endpoint was deprecated in
  v3.8.0 and has been removed in v3.12.3. Instead of using this API, please use the
  [HTTP interface for documents](../develop/http-api/documents.md#multiple-document-operations)
  that can insert, update, replace or remove arrays of documents.

- **PUT method in Cursor API**:\
  The HTTP API endpoint `PUT /_api/cursor/<cursor-id>` in the
  [Cursor HTTP API](../develop/http-api/queries/aql-queries.md) is deprecated and will be
  removed in a future version. Please use the drop-in replacement
  `POST /_api/cursor/<cursor-id>` instead. The POST endpoint is functionally
  equivalent to the PUT endpoint, but does not violate idempotency requirements
  prescribed by the [HTTP specification](https://tools.ietf.org/html/rfc7231#section-4.2).

- **Fulltext indexes**:\
  The fulltext index type was deprecated from version 3.10 onwards and is
  removed in ArangoDB v4.0. It is recommended to use
  [ArangoSearch](../indexes-and-search/arangosearch/_index.md)
  for advanced full-text search capabilities.

- **Simple Queries**:\
  Idiomatic interface in _arangosh_ to perform trivial queries, with
  corresponding endpoints on the server-side (`/_api/simple/*`).
  They are superseded by [AQL queries](../aql/_index.md), which can also
  be run in _arangosh_. AQL is a language on its own and way more powerful than
  Simple Queries could ever be. In fact, the still supported methods in the
  JavaScript API use AQL internally because of better performance and reduced
  maintenance complexity. The `/_api/simple/*` HTTP API endpoints have been
  removed in ArangoDB v4.0.

- **Accessing collections and Views by ID instead of by name**:\
  Referencing a collection or View by its internal `id` in an endpoint path
  like `/_api/collection/357` or `/_api/view/468` instead of by its name
  like `/_api/collection/coll` or `/_api/view/myView` was deprecated and is no
  longer supported in ArangoDB v4.0.

- **Old metrics HTTP API**:\
  The old metrics API under `/_admin/metrics` is deprecated and replaced by
  a new one under `/_admin/metrics/v2` from version 3.8.0 on. This step was
  necessary because the old API did not follow quite a few Prometheus
  guidelines for metrics.

- **Statistics HTTP API**:\
  The endpoints `/_admin/statistics`, `/_admin/statistics-description`,
  `/_admin/cluster/nodeStatistics`, and `/_admin/cluster/statistics`
  are deprecated and removed in ArangoDB 4.0 in favor of the new metrics API
  with the endpoint `GET /_admin/metrics`.
  The metrics API provides a lot more information than the statistics endpoints,
  so it is much more useful and uses the standard Prometheus format.

- **Database target version HTTP API**:\
  The `GET /_admin/database/target-version` endpoint is deprecated in favor of the
  more general version API with the endpoint `GET /_api/version`. The endpoint
  is removed in ArangoDB v4.0.

- **Replication logger-follow HTTP API**:\
  The endpoint `/_api/replication/logger-follow` is deprecated since 3.4.0 and
  removed in ArangoDB v3.12.10. Client applications should use the HTTP API 
  endpoint `/_api/wal/tail` instead, which is available since ArangoDB v3.3.

- **Replication HTTP API**:\
  Various endpoints related to asynchronous replication like the global applier
  have been removed in ArangoDB v3.12.10. These endpoints provided the low-level
  mechanisms for the user-managed Leader/Follower Replication and the
  Agency-managed Active Failover deployment modes, both for single servers.

  A few obsolete endpoints related to the write-ahead log have been removed, too.

  See [API changes in ArangoDB 4.0](version-4.x/api-changes-in-4-x.md#obsolete-replication-apis)
  for details.

- **Loading and unloading of collections**:\
  The JavaScript functions for explicitly loading and unloading collections,
  `db.<collection-name>.load()` and `db.<collection-name>.unload()` and their
  HTTP API endpoints `PUT /_api/collection/<collection-name>/load` and
  `PUT /_api/collection/<collection-name>/unload` were deprecated in 3.8 and are
  removed in ArangoDB v4.0. The load/unload functionality was only useful with
  the MMFiles storage engine, which is not available anymore since 3.7.

- **Actions**:\
  Snippets of JavaScript code on the server-side for minimal
  custom endpoints. Since the Foxx revamp in 3.0, it became really easy to
  write Foxx Microservices, which allowed you to define
  custom endpoints even with complex business logic.

  From v3.5.0 onward, the system collections `_routing` and `_modules` are not
  created anymore when the `_system` database is first created (blank new data
  folder). They are not actively removed, they remain on upgrade or backup
  restoration from previous versions.

- **Legacy geo-spatial AQL functions**:\
  The following AQL functions are deprecated since v3.4.0 and removed in
  ArangoDB v4.0:
  - `IS_IN_POLYGON`
  - `NEAR`
  - `WITHIN`
  - `WITHIN_RECTANGLE`

  See [Geo functions](../aql/functions/geo.md) for substitutes.

- **`bfs` option** in AQL graph traversal:\
  Using the *bfs* attribute inside
  traversal options is deprecated since v3.8.0
  and it is removed in ArangoDB v4.0. The preferred way to start a
  breadth-first traversal is by using the new `order` attribute, and setting it
  to a value of `bfs`.

- **`overwrite` option**:\
  The `overwrite` option for insert operations (either
  single document operations or AQL `INSERT` operations) is deprecated and
  removed in ArangoDB v4.0 in favor of the `overwriteMode` option, which
  provides more flexibility.

- **`minReplicationFactor` collection option**:\
  The `minReplicationFactor` option for collections has been renamed to
  `writeConcern`. You can no longer use `minReplicationFactor` as an alias for
  `writeConcern` from ArangoDB v4.0 onward.

- **Outdated startup options**:\
  The following _arangod_ startup options are deprecated and will be removed
  in a future version:
  - `--database.old-system-collections` (no need to use it anymore)
  - `--server.jwt-secret` (use `--server.jwt-secret-keyfile` or `--server.jwt-secret-folder`) 
  - `--arangosearch.threads` / `--arangosearch.threads-limit`
    (use the following options instead):
    - `--arangosearch.commit-threads`
    - `--arangosearch.commit-threads-idle`
    - `--arangosearch.consolidation-threads`
    - `--arangosearch.consolidation-threads-idle`
  - `--rocksdb.exclusive-writes` (was intended only as a stopgap measure to
    make porting applications from MMFiles to RocksDB easier)
  - `--network.protocol`: network protocol to use for cluster-internal 
    communication. The protocol will be auto-decided from version 3.9 onwards.
  - `--query.allow-collections-in-expressions`: allow full collections to be 
    used in AQL expressions. This option defaults to `false` from version 3.9
    onwards and will be removed in a future version. It is only useful to 
    enable it when migrating from older versions.

  The following options are deprecated for _arangorestore_:
  - `--default-number-of-shards` (use `--number-of-shards` instead)
  - `--default-replication-factor` (use `--replication-factor` instead)

  The following startup options are deprecated in _arangod_ and all client tools:
  - `--log` (use `--log.level` instead)
  - `--log.use-local-time` (use `--log.time-format` instead)
  - `--log.use-microtime` (use `--log.time-format` instead)
  - `--log.performance` (use `--log.level` instead)

- **Obsoleted startup options**:\
  Any startup options marked as obsolete can be
  removed in any future version of ArangoDB, so their usage is highly
  discouraged. Their functionality is already removed, but they still exist to
  prevent unknown startup option errors.

- **arangoimp** executable:\
  The _arangoimport_ client tool was originally named _arangoimp_.
  ArangoDB release packages and container images up to v3.12 include the
  _arangoimp_ executable or symlink as an alias for _arangoimport_.
  From ArangoDB v4.0, _arangoimp_ is no longer included and you need to use
  _arangoimport_.

- **HTTP and JavaScript traversal APIs**:\
  The HTTP traversal API as well as the
  `@arangodb/graph/traversal` JavaScript traversal module were deprecated since
  version 3.4.0 and have been removed in version 3.12.0. You can
  [traverse graphs with AQL](../aql/graph-queries/traversals.md) instead.

- **Specialized index creation methods in JavaScript API**:\
  The following JavaScript methods for creating indexes from the ArangoShell
  (_arangosh_) or from within Foxx are deprecated:
  - `collection.ensureHashIndex(...)`
  - `collection.ensureUniqueConstraint(...)`
  - `collection.ensureSkiplist(...)`
  - `collection.ensureUniqueSkiplist(...)`
  - `collection.ensureFulltextIndex(...)`
  - `collection.ensureGeoIndex(...)`
  - `collection.ensureGeoConstraint(...)`

  Instead of using these methods, you should use the generic
  `collection.ensureIndex(...)` method, which provides a superset of all the
  deprecated methods. Also see
  [Creating an index](../indexes-and-search/indexing/working-with-indexes/_index.md#creating-an-index).
