---
title: Incompatible changes in ArangoDB 3.12
menuTitle: Incompatible changes in 3.12
weight: 15
description: >-
  Check the following list of potential breaking changes **before** upgrading to
  this ArangoDB version and adjust any client applications if necessary
---
## License change

ArangoDB changes the licensing model for the ArangoDB source code and the
Community Edition, starting with version 3.12.

The Apache 2.0 license is replaced by the source-available
Business Source License 1.1 (BUSL-1.1). The full license text is available on
GitHub: <https://github.com/arangodb/arangodb/blob/3.12/LICENSE>

The official, prepackaged ArangoDB Community Edition binaries are now governed
by a new ArangoDB Community License, which limits deployments to a 100 GiB on
dataset size in production and you cannot use it for any commercial purposes,
only internal business purposes.

For details, see the [ArangoDB Community License](https://arango.ai/community-license/).

## Downgrading vector indexes

ArangoDB version 3.12.9 addresses an issue with vector indexes and the cluster
replication. You can upgrade normally, but any vector indexes created with
v3.12.9 or later cannot be downgraded to v3.12.8 or earlier v3.12.x versions.

Similarly, you cannot downgrade vector indexes created with v3.12.10 or later
to v3.12.9 or older versions because of a new format version that is not
backward compatible.

If you need to downgrade, drop the vector indexes first and recreate them after
the downgrade.

## Upgrading 3.12 Kubernetes deployments

To avoid potential issues when upgrading Kubernetes-managed ArangoDB deployments
from version 3.12.2 or 3.12.3 to 3.12.4, make sure to use the
ArangoDB Kubernetes Operator (`kube-arangodb`) version 1.2.47 or later for any
deployment that was previously on version 3.11.

## Access tokens should be recreated

In ArangoDB versions before 3.12.10-1, expired
[access tokens](../../develop/http-api/authentication.md#access-tokens) may have
been used to successfully request new access tokens for a user account. It is
recommended to upgrade to v3.12.10-1 or later and revoke all access tokens to
ensure that no user is in possession of non-expired access tokens who shouldn't
have them. New access tokens can then be created, with a lifetime of one week
by default (see [Access token lifetime](#access-token-lifetime)). Once expired,
they cannot be used to get new access tokens or access the system in general.

## Resolving known issues with versions prior to 3.12.4

Due to issues with the versions 3.12.0 through 3.12.3 and prior to 3.11.11,
please read the information below and follow the linked procedures to avoid a
potential problem. Not following these procedures can cause your deployment to
become read-only in rare cases.

{{< warning >}}
If you are a paying customer with a self-hosted deployment, contact the
Arango support for direct assistance.
Arango Managed Platform (AMP) customers do not need to take any action.
{{< /warning >}}

**Two issues have been discovered that require action:**

- [Issues with the comparison of large indexed numbers](#corrected-sorting-order-for-numbers-in-velocypack-indexes)
- [Issues with the sorting order of certain strings](#corrected-sorting-order-for-strings-in-velocypack-indexes)

**Who should check for a potential issue:**

- Deployments created with a version prior to 3.12.4

**Deployments not impacted:**

- Deployments created with 3.12.4 or later

**Overview of impact**

There is a risk of the RocksDB storage engine entering a state where no write operations are
possible anymore, should it discover index entries that are in an unexpected order.

This can occur at any time, even if a previous check reported no affected indexes,
as there is no protection against storing and indexing data that may cause issues.
To prevent RocksDB from becoming read-only at some point in the future, it is
essential to follow the linked procedures.

{{< tip >}}
It is recommended to schedule a maintenance time window for taking the ArangoDB
deployment offline to perform the upgrade procedure in the safest possible manner. 
{{< /tip >}}

**Paths to resolution:**

| Current version | Resolved version | Steps to take |
|-----------------|------------------|---------------|
| 3.11.10 (or older) | 3.11.11 (or newer 3.11.x) | Create a backup, upgrade normally (following the standard [Upgrade path](../../operations/upgrading/_index.md#upgrade-paths) all the way to the latest 3.11.x version), then check for [affected numbers in indexes](#corrected-sorting-order-for-numbers-in-velocypack-indexes) and fix them. |
| 3.11.11 (or newer 3.11.x) | 3.12.4 (or newer) | **Do not upgrade to version 3.12.0, 3.12.1, 3.12.2, or 3.12.3**. Create a backup, upgrade to the latest 3.11.x version first, then check for [affected numbers in indexes](#corrected-sorting-order-for-numbers-in-velocypack-indexes), fix them (if you haven't done so already or created the deployment with 3.11.11 or a later 3.11.x version), and finally upgrade to version 3.12.4 or later. |
| 3.12.0 or 3.12.1 | 3.12.4 (or newer) | **Do not upgrade to version 3.12.1, 3.12.2, or 3.12.3**. Create a backup, then upgrade to version 3.12.4 or later. Check for [affected strings in indexes](#corrected-sorting-order-for-strings-in-velocypack-indexes). If affected, create a new deployment using 3.12.4 or later and restore the backup. |
| 3.12.2 or 3.12.3 | 3.12.4 (or newer) | Create a backup, then check for [affected numbers in indexes](#corrected-sorting-order-for-numbers-in-velocypack-indexes) and fix them. Restore a backup to a **test deployment**, upgrade it to version 3.12.4 (or later), and check for [affected strings in indexes](#corrected-sorting-order-for-strings-in-velocypack-indexes). Drop affected indexes in the **production deployment** before you upgrade it. See the link for details. |

## Native Windows and macOS support removed

The native platform support for the Windows and macOS operating systems has been
removed and ArangoDB packages for Windows (installers, ZIP archives) and macOS
(_DMG_ packages, _tar.gz_ archives) are not provided anymore.

You can use the official [Docker images](https://hub.docker.com/_/arangodb/)
instead, to run ArangoDB in Linux containers, with
[Docker Desktop](https://www.docker.com/products/docker-desktop/), for instance.

The following Windows-specific startup options have been removed from _arangod_:

- `--start-service`
- `--install-service`
- `--uninstall-service`
- `--servicectl-start`
- `--servicectl-start-wait`
- `--servicectl-stop`
- `--servicectl-stop-wait`

Furthermore, the following _arangosh_ startup option has been removed:

- `--console.code-page`

The deprecated setting `5` (WinCrypt) for the `--random.generator` startup option
in the server and client tools has now been removed.

## Active Failover deployment mode removed

Running a single server with asynchronous replication to one or more passive
single servers for automatic failover is no longer supported from v3.12 onward.

You can use [cluster deployments](../../deploy/cluster/_index.md) instead, which
offer better resilience and synchronous replication. Also see the
[OneShard](../../deploy/oneshard.md) feature.

See [Single instance vs. Cluster deployments](../../deploy/single-instance-vs-cluster.md)
for details about how a cluster deployment differs and how to migrate to it.

## Datacenter-to-Datacenter Replication (DC2DC) removed

The _Datacenter-to-Datacenter Replication_ (DC2DC) for clusters including the
_arangosync_ tool is no longer supported from v3.12 onward.

## Pregel removed

The distributed iterative graph processing (Pregel) system is no longer supported
from v3.12 onward.

In detail, the following functionalities have been removed:
- All Pregel graph algorithms
- The `PREGEL_RESULT()` AQL function
- The `@arangodb/pregel` JavaScript API module
- The Pregel HTTP API (`/_api/control_pregel/*`)
- All `arangodb_pregel_*` metrics
- The `pregel` log topic
- The `--pregel.max-parallelism`, `--pregel.min-parallelism`, and
  `--pregel.parallelism` startup options

## LDAP authentication support removed

Support for ArangoDB user authentication with an LDAP server in the
Enterprise Edition has been removed.

- All `--ldap.*` and `--ldap2.*` startup options have been removed
- The `--server.local-authentication` startup option has been obsoleted and
  will be fully removed in a future version
- The `--server.authentication-timeout` startup option that mainly controlled
  the caching for LDAP authentication now only controls the cluster-internal
  authentication caching and shouldn't be touched
- The `ldap` log topic is no longer available and specifying it in the
  `--log.level` startup option raises a warning
- The `ERROR_LDAP_*` error codes with the numbers in the range from `1800`
  through `1820` have been removed

## Little-endian on-disk key format for the RocksDB storage engine unsupported

ArangoDB 3.12 does not support the little-endian on-disk key for the RocksDB
storage engine anymore.

The little-endian on-disk key format was used for deployments that were created
with either ArangoDB 3.2 or 3.3 when using the RocksDB storage engine.
Since ArangoDB 3.4, a big-endian on-disk key format is used for the RocksDB
storage engine, which is more performant than the little-endian format.

Deployments that were set up with the RocksDB storage engine using ArangoDB 3.2
or 3.3 and that have been upgraded since then still use the old format.
This should not affect many users because the default storage engine in ArangoDB
3.2 and 3.3 was the MMFiles storage engine.
Furthermore, deployments that have been recreated from a dump using _arangodump_
since ArangoDB 3.4 are not affected because restoring a dump into a fresh
deployment also makes ArangoDB use the big-endian on-disk format.

ArangoDB 3.11 logs a warning message during startup when the little-endian
on-disk format is in use, but it still supports using the little-endian key format
for almost all operations, with the following exceptions:
- Parallel index creation is disabled when the little-endian key format is used.
  Indexes are always created using a single thread.
- The experimental version of _arangodump_ (invocable via the `--use-experimental-dump` 
  startup option) does not work. You can still use the traditional
  _arangodump_ version, which is the default anyway.

ArangoDB 3.12 and later refuse to start when detecting that the little-endian
on-disk is in use, so users that still use this format
**must migrate to the big-endian on-disk key format before upgrading to 3.12**.

The migration can be performed as follows:

1. Create a full logical backup of the database using [arangodump](../../components/tools/arangodump/_index.md)
2. Stop the database servers in the deployment
3. Wipe the existing database directories
4. Restart the servers in the deployment
5. Restore the logical dump into the deployment using _arangodump_

It is not sufficient to take a hot backup of a little-endian deployment and
restore it because when restoring a hot backup, the original database format is
restored as it was at time of the backup.

## VelocyStream protocol removed

ArangoDB's own bi-directional asynchronous binary protocol VelocyStream is no
longer supported.

The server immediately closes the connection if you attempt to use the
VelocyStream protocol. If you specify any scheme starting with `vst` in the
`--server.endpoint` startup option of a client tool, the HTTP protocol is used
instead.

The following metrics related to VelocyStream have been removed:
- `arangodb_request_body_size_vst`
- `arangodb_vst_connections_total`

VelocyPack remains as ArangoDB's binary storage format and you can continue to
use it in transport over the HTTP protocol, as well as use JSON over the
HTTP protocol.

## Incompatibilities due to switch to glibc

From version 3.11.10 onward, ArangoDB uses the glibc C standard library
implementation instead of libmusl. Even though glibc is statically linked into
the ArangoDB server and client tool executables, it may load additional modules
at runtime that are installed on your system. Under rare circumstances, it is
possible that ArangoDB crashes when performing host name or address lookups.
This is only the case if all of the following conditions are true:

- You either use ArangoDB version 3.11.10 (non-hotfix) or 3.12.0, or you use a
  3.11 version from 3.11.10-1 onward respectively 3.12.1 or any later version
  with the `--honor-nsswitch` startup option enabled.
- You use an ArangoDB package on bare metal (not a Docker container)
- Your operating system uses glibc (like Ubuntu, Debian, RedHat, Centos, or
  most other Linux distributions, but not Alpine for instance)
- The glibc version of your system is different from the one used by ArangoDB,
  in particular if the system glibc is older than version 2.35
- The `libnss-*` dynamic libraries are installed
- The `/etc/nsswitch.conf` configuration file contains settings other than for
  `files` and `dns` in the `hosts:` line, or the `passwd:` and `group:` lines
  contain something other than `files`

If you are affected, consider using Docker containers, `chroot`, or change
`nsswitch.conf`.

## JavaScript Transactions deprecated

Server-side transactions written in JavaScript and executed via the
`db._executeTransaction()` method of the JavaScript API or the
`POST /_api/transaction` endpoint of the HTTP API are deprecated from v3.12.0
onward and will be removed in a future version.

You can use [Stream Transactions](../../develop/transactions/stream-transactions.md)
instead in most cases, and in some cases AQL can be sufficient.

## Default server language changed

ArangoDB initializes its storage (the so called database directory) when running
for the first time, typically when creating a new deployment. You can specify
a locale for the initialization with the `--icu-language` startup option (or with
the deprecated `--default-language` startup option). The server language that
you set this way affects the sorting and comparison behavior for text globally,
with a few exceptions like the [`collation` Analyzer](../../indexes-and-search/analyzers.md#collation).

If you don't specify a language using a startup option, the `LANG` environment
variable is checked. If it's not set or has an invalid value, the effective
fallback locale used to be `en_US` in ArangoDB v3.11 and older versions.
From v3.12.0 onward, the default is `en_US_POSIX` (also known as the C locale).
It has a slightly different sorting behavior compared to `en_US`.

When upgrading existing deployments to v3.12, the database directory is already
initialized and has the server language locked in. If the locale is `en_US`
before the upgrade, it is also `en_US` after the upgrade. Therefore, the sorting
behavior remains unchanged. However, new deployments use the `en_US_POSIX` locale
by default. If you, for instance, restore a v3.11 dump into a new v3.12 instance,
the sorting behavior may change. You may want to set a server language explicitly
when initializing the v3.12 instance to retain a specific sorting behavior.

## Incompatibilities with Unicode text between core and JavaScript

ArangoDB 3.12 uses the ICU library for Unicode handling in version 64 for its core
(ArangoSearch, AQL, RocksDB) but version 73 in [JavaScript contexts](../../develop/javascript-api/_index.md).
If you compare or sort string values with JavaScript and with the core, the values
may not match between the two or have a different order. This is due to changes
in the Unicode standard and the binary representation of strings for comparisons.

You can be affected if you use JavaScript-based features like Foxx microservices
or user-defined AQL functions (UDFs), compare or sort strings in them, and
Unicode characters for which the standard has changed between the two ICU versions
are involved.

## Stricter option validation when creating collections

Some invalid attributes and values that you can specify in the HTTP API when
creating collections are no longer allowed. Previous versions ignored these
invalid options. See [API Changes in ArangoDB 3.12](api-changes-in-3-12.md#collection-api)
for details.

## Control character escaping in audit log

The audit log feature of the Enterprise Edition previously logged query strings
verbatim. Control characters, in particular line breaks, can cause issues with
parsing the audit log. They are now escaped for query strings which often contain
line breaks.

## Higher reported memory usage for AQL queries

Due to the [improved memory accounting in v3.12](whats-new-in-3-12.md#improved-memory-accounting-and-usage),
certain AQL queries may now get aborted because they exceed the defined
memory limit but didn't get killed in previous versions. This is because of the
more accurate memory tracking that reports a higher (actual) usage now. It allows
ArangoDB to more reliably detect and kill queries that go over the per-query and
global query memory limit, potentially preventing out-of-memory crashes of
_arangod_ processes.

In particular, AQL queries that perform write operations now report a
significantly higher `peakMemoryUsage` than before. This is also
reflected in the `arangodb_aql_global_memory_usage` metric. Memory used for
ArangoSearch `SEARCH` operations is now also accounted for in the metric.

You may need to adjust affected queries to use less memory or increase the
per-query limit with the [`memoryLimit` query option](../../aql/how-to-invoke-aql/with-arangosh.md#memorylimit)
or its default using the `--query.memory-limit` startup option. You can adjust
the global limit with the `--query.global-memory-limit` startup option.

---

<small>Introduced in: v3.12.6</small>

The memory accounting for AQL queries has been extended to track the memory usage
of the `MERGE()` function, `RETURN DISTINCT`, and certain uses of the `COLLECT`
operation. More queries compared to previous 3.12 versions may get killed due to
exceeding the memory limit as a result of the improved tracking.

## Adjustable Stream Transaction size

[Stream Transactions](../../develop/transactions/stream-transactions.md) may
now be limited to smaller transaction sizes because the maximum transaction size
can now be configured with the `--transaction.streaming-max-transaction-size`
startup option. The default value remains 128 MiB (up to v3.12.3) but configuring
a lower limit can cause previously working Stream Transactions to fail.
From v3.12.4 onward, the default value is 512 MiB.

## Exit code adjustments

<small>Introduced in: v3.10.13, v3.11.7</small>

For some fatal errors like a required database upgrade or a failed version check,
_arangod_ set the generic exit code of `1`. It now returns a different, more
specific exit code in these cases.

## Validation of `smartGraphAttribute` in SmartGraphs

<small>Introduced in: v3.10.13, v3.11.7</small>

The attribute defined by the `smartGraphAttribute` graph property is not allowed to be
changed in the documents of SmartGraph node collections. This is now strictly enforced.
See [API Changes in ArangoDB 3.12](api-changes-in-3-12.md#validation-of-smartgraphattribute-in-smartgraphs)
for details and instructions on how to repair affected attributes.

## Dropping graph collections disallowed

Dropping a collection now strictly enforces that graph definitions remain intact.
Previously, it was allowed to drop collections that were part of an existing graph.
Trying to do so now results in the error `ERROR_GRAPH_MUST_NOT_DROP_COLLECTION`
with the number `1942`.

This may require changes in the client application code that drops individual
collections from graphs for clean-up purposes. You can drop an entire graph
and its collections along with it, as long as they aren't used in another graph.
To remove individual collections, update or remove edge definitions first to not
include the desired collections anymore. In case of node collections, they
become orphan collections that you need to remove from the graph definition as
well to drop the collections.

## Short-circuiting subquery evaluation

<small>Introduced in: v3.12.1</small>

Subqueries you use in ternary expressions are no longer executed unconditionally
before the condition is evaluated. Only the subquery of the branch that is taken
effectively executes.

Similarly, when you use subqueries as sub-expressions that are combined with
logical `AND` or `OR`, the subqueries are now evaluated lazily.

If you rely on the previous behavior of v3.12.0 or older, you need to rewrite
affected AQL queries so that the subqueries are executed first.

For example, the following query with a subquery in the false branch of a ternary
operator only creates a new document if the condition evaluates to false from
v3.12.1 onward:

```aql
RETURN RAND() > 0.5 ? "yes" : (INSERT {} INTO coll RETURN "no")[0]
```

To restore the behavior of v3.12.0 and older where the subquery is always executed,
pull the subquery out of the ternary operator expression and save the result to
a variable, then use this variable where the subquery used to be:

```aql
LET tmp = (INSERT {} INTO coll RETURN "no")[0]
RETURN RAND() > 0.5 ? "yes" : tmp
```

This also applies to expressions that are combined with logical `AND` or `OR`.
A subquery to the right-hand side of an `AND` is effectively only executed if
the expression to the left-hand side is truthy, and with an `OR`, the
right-hand side is effectively only executed if the left-hand side is falsy
from v3.12.1 onward.

```aql
RETURN RAND() > 0.5 && (INSERT {} INTO coll RETURN 42)[0]
```

To execute the subquery regardless of the left-hand side expression, execute
the subquery first:

```aql
LET tmp = (INSERT {} INTO coll RETURN 42)[0]
RETURN RAND() > 0.5 && tmp
```

Also see [What's New in 3.12](whats-new-in-3-12.md#short-circuiting-subquery-evaluation)
and [Evaluation of subqueries](../../aql/fundamentals/subqueries.md#evaluation-of-subqueries)
for more information.

## Corrected sorting order for numbers in VelocyPack indexes

<small>Introduced in: v3.11.11, v3.12.2</small>

- [Issues with the comparison of large indexed numbers](#issues-with-the-comparison-of-large-indexed-numbers)
- [Check if you are affected](#check-if-you-are-affected)
- [If the deployment is NOT affected](#if-the-deployment-is-not-affected)
- [If the deployment is affected](#if-the-deployment-is-affected)

### Issues with the comparison of large indexed numbers

If you store very large numeric values in ArangoDB – greater than/equal to
2<sup>53</sup> (9,007,199,254,740,992) or less than/equal to
-2<sup>53</sup> (-9,007,199,254,740,992) – and index them with an affected
index type, the values may not be in the correct order. This is due to how the
comparison is executed in versions before v3.11.11 and v3.12.2. If the numbers
are represented using different VelocyPack types internally, they are converted
to doubles and then compared. This conversion is lossy for integers with a very
large absolute value, resulting in an incorrect ordering of the values.

The possibly affected index types are the following that allow storing
VelocyPack data in them:
- `persistent` (including vertex-centric indexes)
- `mdi-prefixed` (but not `mdi` indexes; only available from v3.12.0 onward)
- `hash` (legacy alias for persistent indexes)
- `skiplist` (legacy alias for persistent indexes)

{{< warning >}}
The incorrect sort order in an index can lead to the RocksDB storage engine
discovering out-of-order keys and then refusing further write operations with
errors and warnings.
{{< /warning >}}

To prevent ArangoDB deployments from entering a read-only mode due to this issue,
please follow the below procedures to check if your deployment is affected and
how to correct it if necessary.

### Check if you are affected

The following procedure is recommended for every deployment unless it has been
created with v3.11.11, v3.12.2, or any later version.

1. Create a backup as a precaution. If you run the Enterprise Edition
   (or v3.12.5 or later of the Community Edition), you can
   create a Hot Backup. Otherwise, create a full dump with _arangodump_
   (including all databases and system collections).

2. If your deployment is on a 3.11.x version older than 3.11.11, upgrade to
   the latest 3.11 version that is available.

   If your deployment is on version 3.12.0 or 3.12.1, upgrade to the latest
   3.12 version that is available but be sure to also read about the string
   sorting issue in [Resolving known issues with versions prior to 3.12.4](#resolving-known-issues-with-versions-prior-to-3124)
   and the linked upgrade procedures.

3. Call the `GET /_admin/cluster/vpackSortMigration/check` endpoint to let
   ArangoDB check all indexes. As it can take a while for large deployments,
   it is recommended to run this operation as an asynchronous job
   (`x-arango-async: store` header) so that you can check the result later.

   The endpoint is available for all deployment modes, not only in clusters.
   In case of a cluster, send the request to one of the Coordinators.
   Example with ArangoDB running locally on the default port:

   ```shell
   curl --dump-header - -H "x-arango-async: store" http://localhost:8529/_admin/cluster/vpackSortMigration/check
   ```

4. Inspect the response to find the job ID in the `X-Arango-Async-Id` HTTP header.
   The job ID is `12345` in the following example:

   ```
   HTTP/1.1 202 Accepted
   X-Arango-Queue-Time-Seconds: 0.000000
   Strict-Transport-Security: max-age=31536000 ; includeSubDomains
   Expires: 0
   Pragma: no-cache
   Cache-Control: no-cache, no-store, must-revalidate, pre-check=0, post-check=0, max-age=0, s-maxage=0
   Content-Security-Policy: frame-ancestors 'self'; form-action 'self';
   X-Content-Type-Options: nosniff
   X-Arango-Async-Id: 12345
   Server: ArangoDB
   Connection: Keep-Alive
   Content-Type: text/plain; charset=utf-8
   Content-Length: 0
   ```

5. Call the `PUT /_api/job/12345` endpoint, substituting `12345` with your
   actual job ID. It returns nothing if the job is still ongoing. You can repeat
   this call every once in a while to check again.

   ```shell
   curl -XPUT http://localhost:8529/_api/job/12345
   ```

6. If there are no issues with your deployment, the check result reports an
   empty list of affected indexes and an according message.
   
   ```json
   {
     "error": false,
     "code": 200,
     "result": {
       "affected": [],
       "error": false,
       "errorCode": 0,
       "errorMessage": "all good with sorting order"
     }
   }
   ```

   If this is the case, continue with
   [If the deployment is NOT affected](#if-the-deployment-is-not-affected).

   If affected indexes are found, the check result looks similar to this:

   ```json
   {
     "error": false,
     "code": 200,
     "result": {
       "affected": [
         {
           "database": "_system",
           "collection": "coll",
           "indexId": 195,
           "indexName": "idx_1806192152446763008"
         }
       ],
       "error": true,
       "errorCode": 1242,
       "errorMessage": "some indexes have legacy sorted keys"
     }
   }
   ```

   If this is the case, continue with
   [If the deployment is affected](#if-the-deployment-is-affected).

### If the deployment is NOT affected

1. Make sure that no problematic values are written to or removed from an index
   between checking for affected indexes and completing the procedure.
   To be safe, you may want to stop all writes to the database system.

2. You can perform a regular in-place upgrade and mark the deployment as correct
   using a special HTTP API endpoint in the next step.

   That is, create a backup and upgrade your deployment to the
   latest bugfix version with the same major and minor version (e.g. from 3.11.x
   to at least 3.11.11 or from 3.12.x to at least 3.12.2).
   
3. Call the `PUT /_admin/cluster/vpackSortMigration/migrate` endpoint to mark
   the deployment as having the correct sorting order. This requires
   [superuser permissions](../../develop/http-api/authentication.md#jwt-superuser-tokens)
   unless authentication is disabled.

   ```shell
   curl -H "Authorization: bearer <superuser-token>" -XPUT http://localhost:8529/_admin/cluster/vpackSortMigration/migrate
   ```

   ```json
   {
     "error": false,
     "code": 200,
     "result": {
       "error": false,
       "errorCode": 0,
       "errorMessage": "VPack sorting migration done."
     }
   }
   ```

4. For the corrected sorting order to take effect, restart the ArangoDB server,
   respectively restart the DB-Servers of the cluster.

5. Complete the procedure by resuming writes to the database systems.

### If the deployment is affected

{{< info >}}
If you are a customer, please contact the Arango support to assist you with
the following steps.
{{< /info >}}

1. This step depends on the deployment mode:

   - **Single server**: Create a new server. Then create a full dump with
     [arangodump](../../components/tools/arangodump/_index.md) of the old server,
     using the `--all-databases` and `--include-system-collections` startup options
     and a user account with administrate access to the `_system` database and
     at least read access to all other databases to ensure all data including
     the `_users` system collection are dumped.
     
     Restore the dump to the new single server using at least v3.11.11 or v3.12.4
     (v3.12.2 only addresses this but not [another issue](../version-3.12/incompatible-changes-in-3-12.md#corrected-sorting-order-for-strings-in-velocypack-indexes)).
     You need to use a new database directory.

   - **Cluster**: Replace the DB-Server nodes until they all run at least
     v3.11.11 or v3.12.4 (rolling upgrade). Syncing new nodes writes the data in
     the correct order. This deployment mode and approach avoids downtimes.

     For each DB-Server, add a new DB-Server node to the cluster. Wait until all
     new DB-Servers are in sync, then clean out the old DB-Server nodes.

2. New instances using the fixed versions initialize the database directory
   with the sorting order marked as correct and also restore data from dumps
   correctly. There is no need to call the `.../vpackSortMigration/migrate`
   HTTP API endpoint like in the unaffected case.

3. If you revert to an older state with affected indexes by restoring a
   Hot Backup, you need to repeat the procedure.

## Changed JSON serialization and VelocyPack format for replication

<small>Introduced in: v3.11.12, v3.12.3</small>

While there is only one number type in JSON, the VelocyPack format that ArangoDB
uses supports different numeric data types. When converting between VelocyPack
and JSON, it was previously possible for precision loss to occur in edge cases.
This also affected creating and restoring dumps with _arangodump_ and _arangorestore_.

A double (64-bit floating-point) value `1152921504606846976.0` (2<sup>60</sup>)
used to be serialized to `1152921504606847000` in JSON, which deserializes back
to `1152921504606846976` when using a double. However, the serialized value got
parsed as an unsigned integer, resulting in an incorrect value of
`1152921504606847000`.

Numbers with an absolute value greater or equal to 2<sup>53</sup> and less than
2<sup>64</sup> (which always represents an integer) are now serialized faithfully
to JSON using an integer conversion routine and then `.0` is appended (e.g.
`1152921504606846976.0`) to ensure that they get parsed back to the exact same
double value. All other values are serialized as before, e.g. small integral
values don't get `.0` appended, and they get parsed back to integers with the
same numerical value.

Moreover, replication-related APIs such as the `/_api/wal/tail` endpoint now
support the VelocyPack format. The cluster replication has been changed to use
VelocyPack instead of JSON to avoid unnecessary conversions and avoiding any
risk of deviations due to the serialization.

## Corrected sorting order for strings in VelocyPack indexes

<small>Introduced in: v3.12.4</small>

- [Issues with the sorting order of certain strings](#issues-with-the-sorting-order-of-certain-strings)
- [Before the upgrade](#before-the-upgrade)
- [Upgrade an Enterprise Edition deployment](#upgrade-an-enterprise-edition-deployment)
- [Upgrade a Community Edition deployment](#upgrade-a-community-edition-deployment)
- [If the deployment is in read-only mode](#if-the-deployment-is-in-read-only-mode)

### Issues with the sorting order of certain strings

If you store certain non-ASCII characters in ArangoDB and index them with an affected
index type, the values may not be in the correct order. This is due to differences
in the sorting order between different versions of the Unicode standard and how
it is implemented in ArangoDB with the ICU library.

From ArangoDB version 3.12.1 onward, a legacy version of ICU is included for
compatibility so that you can upgrade from 3.11 or older to 3.12 and maintain
the same sorting order. However, it has been found that the order can differ
between 3.11 and 3.12 in certain edge cases. This has been corrected in 3.12.4,
but it is necessary to check existing indexes for entries in an invalid order
and follow a procedure for fixing the indexes.

The possibly affected index types are the following that allow storing
VelocyPack data in them:
- `persistent` (including vertex-centric indexes)
- `mdi-prefixed` (but not `mdi` indexes)
- `hash` (legacy alias for persistent indexes)
- `skiplist` (legacy alias for persistent indexes)

{{< warning >}}
The incorrect sort order in an index can lead to the RocksDB storage engine
discovering out-of-order keys and then refusing further write operations with
errors and warnings. See [If the deployment is in read-only mode](#if-the-deployment-is-in-read-only-mode)
if you are in this situation.
{{< /warning >}}

To prevent ArangoDB deployments from entering a read-only mode due to this issue,
please follow the below procedures. It is necessary to check if your deployment
is affected twice, before and after upgrading, and you may need to drop indexes
before the upgrade.

### Before the upgrade

The following procedure is recommended for every deployment unless it has been
created with v3.12.4 or any later version.

1. Create a backup as a precaution. If you run the Enterprise Edition
   (or v3.12.5 or later of the Community Edition), you can
   create a Hot Backup. Otherwise, create a full dump with _arangodump_
   (including all databases and system collections).

2. If your deployment is on a 3.11.x version, do not upgrade to 3.12.0, 3.12.1,
   3.12.2, or 3.12.3. See [Corrected sorting order for numbers in VelocyPack indexes](#corrected-sorting-order-for-numbers-in-velocypack-indexes)
   to address another issue, but upgrade to 3.12.4 or later.
   You are not affected by the string sorting issue with this upgrade path.

   If your deployment is on 3.12.0 or 3.12.1, you should upgrade to 3.12.4,
   see [Corrected sorting order for numbers in VelocyPack indexes](#corrected-sorting-order-for-numbers-in-velocypack-indexes),
   and continue with the next step.

   If your deployment is on 3.12.2 or 3.12.3, see
   [Corrected sorting order for numbers in VelocyPack indexes](#corrected-sorting-order-for-numbers-in-velocypack-indexes)
   unless you created it with either of these versions.
   Continue with the next step either way.
   Do not upgrade to 3.12.4 in the meantime.

3. Call the `GET /_admin/cluster/vpackSortMigration/check` endpoint to let
   ArangoDB check all indexes. As it can take a while for large deployments,
   it is recommended to run this operation as an asynchronous job
   (`x-arango-async: store` header) so that you can check the result later.

   The endpoint is available for all deployment modes, not only in clusters.
   In case of a cluster, send the request to one of the Coordinators.
   Example with ArangoDB running locally on the default port:

   ```shell
   curl --dump-header - -H "x-arango-async: store" http://localhost:8529/_admin/cluster/vpackSortMigration/check
   ```

4. Inspect the response to find the job ID in the `X-Arango-Async-Id` HTTP header.
   The job ID is `12345` in the following example:

   ```
   HTTP/1.1 202 Accepted
   X-Arango-Queue-Time-Seconds: 0.000000
   Strict-Transport-Security: max-age=31536000 ; includeSubDomains
   Expires: 0
   Pragma: no-cache
   Cache-Control: no-cache, no-store, must-revalidate, pre-check=0, post-check=0, max-age=0, s-maxage=0
   Content-Security-Policy: frame-ancestors 'self'; form-action 'self';
   X-Content-Type-Options: nosniff
   X-Arango-Async-Id: 12345
   Server: ArangoDB
   Connection: Keep-Alive
   Content-Type: text/plain; charset=utf-8
   Content-Length: 0
   ```

5. Call the `PUT /_api/job/12345` endpoint, substituting `12345` with your
   actual job ID. It returns nothing if the job is still ongoing. You can repeat
   this call every once in a while to check again.

   ```shell
   curl -XPUT http://localhost:8529/_api/job/12345
   ```

6. The check result may report an empty list of affected indexes and an
   according message. You may still be affected, however.
   
   ```json
   {
     "error": false,
     "code": 200,
     "result": {
       "affected": [],
       "error": false,
       "errorCode": 0,
       "errorMessage": "all good with sorting order"
     }
   }
   ```

   It may also find affected indexes, with the check result looking similar to this:

   ```json
   {
     "error": false,
     "code": 200,
     "result": {
       "affected": [
         {
           "database": "_system",
           "collection": "coll",
           "indexId": 195,
           "indexName": "idx_1806192152446763008"
         }
       ],
       "error": true,
       "errorCode": 1242,
       "errorMessage": "some indexes have legacy sorted keys"
     }
   }
   ```

7. Continue with the applicable procedure:
   - [Upgrade an Enterprise Edition deployment](#upgrade-an-enterprise-edition-deployment)
     (also for v3.12.5 or later of the Community Edition)
   - [Upgrade a Community Edition deployment](#upgrade-a-community-edition-deployment)

### Upgrade an Enterprise Edition deployment

1. Create a Hot Backup if you haven't done so already.

2. If the check result shows affected indexes, contact the Arango support
   immediately. Do not continue and refrain from upgrading.

3. If no affected indexes are reported, restore the Hot Backup to a new
   deployment using version 3.12.4 (or later). This deployment is for testing.

4. Call the `GET /_admin/cluster/vpackSortMigration/check` endpoint of the
   **test deployment** to let ArangoDB check all indexes in the new version.

   Example with the new ArangoDB running locally on port 9529:

   ```shell
   curl --dump-header - -H "x-arango-async: store" http://localhost:9529/_admin/cluster/vpackSortMigration/check
   ```

5. If no affected indexes are found, you can upgrade your **production deployment**
   and shut the test deployment down.
   
   If there are affected indexes, continue with the next step.

6. Drop the affected indexes in your **production deployment**, then trigger a full
   compaction using the [HTTP API](../../develop/http-api/administration.md#compact-all-databases),
   setting the `compactBottomMostLevel` option to `true`:

   ```shell
   curl --dump-header - -H "x-arango-async: store" -XPUT -d '{"compactBottomMostLevel":true}' http://localhost:8529/_admin/compact
   ```

   Using an asynchronous job is recommended because rewriting the data can take a while.

7. Inspect the response to find the job ID in the `X-Arango-Async-Id` HTTP header.

   Call the `PUT /_api/job/23456` endpoint, substituting `23456` with your
   actual job ID. It returns `HTTP/1.1 204 No Content` if the job is still ongoing.
   You can repeat this call every once in a while to check again.

   ```shell
   curl --dump-header - -XPUT http://localhost:8529/_api/job/12345
   ```

8. When the compaction is done, you see `HTTP/1.1 200 OK` and `{}` as the payload.

9. Verify that you dropped all affected indexes by creating a new Hot Backup,
   restoring it to another **test deployment** using version 3.12.4 (or later),
   and calling the `GET /_admin/cluster/vpackSortMigration/check` endpoint of
   this test deployment like you did before.

   If no affected indexes are reported, you can upgrade your
   **production deployment** to 3.12.4 (or later) and then recreate the indexes
   you dropped once the deployment is on the new version.

   If there are still affected indexes, contact the Arango support.

### Upgrade a Community Edition deployment

1. Create a full dump with _arangodump_ if you haven't done so already.

2. If the check result shows affected indexes, create a new deployment using
   version 3.12.4 (or later) and restore the dump.
   Make the new deployment your production deployment.

3. If there are no affected indexes, upgrade to version 3.12.4 (or later) and
   call the `GET /_admin/cluster/vpackSortMigration/check` endpoint again.

4. If affected indexes are reported after the upgrade, create a new deployment
   using version 3.12.4 (or later) and restore the dump.
   Make the new deployment your production deployment.

5. If there are no affected indexes, you can keep the existing deployment.

### If the deployment is in read-only mode

{{< info >}}
If you are a customer, please contact the Arango support to assist you with
the following steps.
{{< /info >}}

1. If you encounter the RocksDB "out-of-order keys" error and your deployment
   is thus in read-only mode, do not try to upgrade or replace servers of the
   deployment. In particular, do not restart DB-Servers of a cluster deployment
   with their volumes removed.

2. Create a full dump with _arangodump_ (including all databases and
   system collections) if you haven't done so already.

3. Create a new deployment using version 3.12.4 or later.

4. Restore the dump to the new deployment. You can directly move from any
   3.11 or 3.12 version to 3.12.4 (or later) this way.

## RocksDB upgrade

<small>Introduced in: v3.12.6</small>

The RocksDB library has been upgraded from version 7.2.0 to 9.5.0.

As part of this storage engine upgrade, the default values of the following
RocksDB-related startup options have been changed:

- `--rocksdb.pending-compactions-slowdown-trigger` has been changed from 128 KiB to 1 GiB.
- `--rocksdb.pending-compactions-stop-trigger` has been changed from 16 GiB to 32 GiB.
- `--rocksdb.throttle-slow-down-writes-trigger` has been obsoleted.
- `--rocksdb.partition-files-for-documents` has been changed from false to true.

{{< warning >}}
If the `--rocksdb.partition-files-for-documents` startup option is enabled, it
causes RocksDB to use separate `.sst` files for every collection/shard to store
document data. This can create a very large number of files and use the same
amount of file descriptors for deployments with many collections/shards and a
high write load.

It is recommended to disable the feature explicitly with
`--rocksdb.partition-files-for-documents false` in versions from 3.12.6 through
3.12.7 where it is enabled by default. From 3.12.7-1 and 3.12.8 onward, it is
again disabled by default.
{{< /warning >}}

## `PERCENTILE()` AQL function inclusive of lower end 

<small>Introduced in: v3.11.14-1, v3.12.6</small>

The `PERCENTILE()` AQL function is now inclusive on the lower end, which means
requesting the 0th percentile no longer raises a query warning. Moreover, when
using the `interpolation` method, a percentile greater than or equal to `0` now
returns the lowest number of the list where it would previously return `null`.

```aql
PERCENTILE( [1, 2, 3, 4],  0 ) // now 1 instead of null and a query warning
PERCENTILE( [1, 2, 3, 4],  0, "interpolation") // now 1 instead of null and a query warning
PERCENTILE( [1, 2, 3, 4], 10, "interpolation") // now 1 instead of null
PERCENTILE( [1, 2, 3, 4], 20, "interpolation") // 1 as before
```

## Optional elevation for GeoJSON Points

<small>Introduced in: v3.11.14-2, v3.12.6</small>

GeoJSON Point may now have three coordinates: `[longitude, latitude, elevation]`.
However, ArangoDB does not take any elevation into account in geo-spatial
calculations.

Points with an elevation do no longer fail the validation in the `GEO_POLYGON()`
and `GEO_MULTIPOLYGON()` functions. Moreover, GeoJSON with three coordinates is
now indexed by geo indexes and thus also matched by geo-spatial queries, which
means you may find more results than before.

Also see [Geo-spatial functions in AQL](../../aql/functions/geo.md).

## Additional validation by AQL GeoJSON functions

<small>Introduced in: v3.12.6</small>

The following AQL functions to construct GeoJSON objects now validate that the
provided input uses either two or three coordinates for every point
(`[longitude, latitude]` or `[longitude, latitude, elevation]`):

- `GEO_MULTIPOINT()`
- `GEO_LINESTRING()`
- `GEO_MULTILINESTRING()`

For example, the following function calls now fail to validate and raise a
warning because of invalid points in the data:

```aql
GEO_MULTIPOINT([[1], [2,3]])
GEO_LINESTRING([[1,2], []])
GEO_MULTILINESTRING([[[1,2,3,4],[5,6]],[[7,8],[9,0]]])
```

## Cosine similarity fix for vector indexes

<small>Introduced in: v3.12.6</small>

A normalization issue has been addressed for the experimental vector index type.
It was possible for the cosine similarity value returned by `APPROX_NEAR_COSINE()`
to be outside the expected range of `[-1, 1]`.

It is recommended to recreate all vector indexes that use the `cosine` metric
after upgrading to v3.12.6 or later.

## Added error reporting for invalid requests

<small>Introduced in: v3.12.6</small>

When _arangod_ parses HTTP requests and encounters an unexpected `Content-Length`
header or an invalid URL, it now sends a response with an error object instead
of closing the connection, e.g. that the URL is corrupt with an HTTP status code
of 400.

## Changed consolidation defaults for inverted indexes and `arangosearch` Views

<small>Introduced in: v3.12.6</small>

The default values for consolidating inverted indexes as well as
`arangosearch` Views have been changed. By consolidating less often and with
more data, less file descriptors are used.

- `consolidationIntervalMsec` increased from `1000` to `5000`
- `consolidationPolicy` (with `type` set to `tier`):
  - `segmentsMin` increased from `1` to `50`
  - `segmentsMax` increased from `10` to `200`
  - `segmentsBytesMax` increased from `5368709120` (5 GiB) to `8589934592` (8 GiB)
  - `segmentsBytesFloor` increased from `2097152` (2 MiB) to `25165824` (24 MiB)

## License management changes

<small>Introduced in: v3.12.6</small>

Enterprise Edition license keys are no longer issued directly. Customers receive
license credentials instead. You can use a command-line tool to either activate
deployments or generate license keys using these credentials. An internet
connection is required for both. A generated key can subsequently be applied to
an air-gapped deployment without internet access.

The activation and license keys are now typically short-lived and need to be
renewed periodically. Old license keys remain valid until their regular
expiration.

See [Enterprise Edition License Management](../../operations/administration/license-management.md)
for details.

## Added and removed consolidation options for inverted indexs and `arangosearch` Views

<small>Introduced in: v3.12.7</small>

The following options for consolidating inverted indexes as well as
`arangosearch` Views have been removed and are now ignored when specified in a request:

- `consolidationPolicy` (with `type` set to `tier`):
  - `segmentsMin`
  - `segmentsMax`
  - `segmentsBytesFloor`
  - `minScore`

The consolidation works differently now and uses the new `maxSkewThreshold` and
`minDeletionRatio` options together with the existing `segmentsBytesMax`. If you
previously used customized settings for the removed options, check if the default
values of the new options are acceptable or if you need to tune them according to
your workload.

For details, see:
- [HTTP interface for inverted indexes](../../develop/http-api/indexes/inverted.md)
- [`arangosearch` View properties](../../indexes-and-search/arangosearch/arangosearch-views-reference.md#view-properties)

## Rclone upgrades possibly requiring configuration changes

<small>Introduced in: v3.12.9-2</small>

Rclone is used by ArangoDB for uploading and downloading Hot Backups to and from
object storage, often using cloud provider services like AWS's S3 or S3-compatible
offerings.

To transfer Hot Backups this way, rclone requires a configuration file to
specify the provider, region, and so on. The configuration is typically
backwards compatible, but behavioral changes on the provider side or of
technical nature may require that you modify the configuration.

The version of the bundled rclone has been updated in the ArangoDB hotfix releases
3.12.9-2 and 3.12.9-4. These and later versions may therefore require action
regarding the rclone configuration:

| ArangoDB version | Rclone version    |
|:-----------------|:------------------|
| v3.12.9          | v1.65.2           |
| v3.12.9-1        | v1.65.2           |
| v3.12.9-2        | v1.73.5 (updated) |
| v3.12.9-3        | v1.73.5           |
| v3.12.9-4        | v1.74.3 (updated) |

You should check for the following things in particular:

- If you use AWS S3 and a region other than `us-east-1`, you need to either specify the
  region in the `location_constraint` (e.g. `"location_constraint": "eu-central-1"`),
  set `"no_check_bucket": "true"`, or both.

  Otherwise, rclone makes a check with an unspecified location constraint which
  AWS rejects (IllegalLocationConstraintException). This is caused by an upgrade
  to the AWS SDK v2 in rclone v1.68.0.

- If you use an S3-compatible provider like GCS, Ceph, MinIO, Wasabi, or older
  gateways, uploads may fail unless you set `"use_data_integrity_protections": "false"`.

  The upgrade to the AWS SDK v2 in rclone v1.68.0 changed the default algorithm
  for data integrity checksums to CRC32/CRC64. While this is supported by AWS,
  other S3-compatible providers may still expect MD5 and therefore fail. Later
  rclone versions may automatically account for this quirk for certain providers.

- If you use an S3-compatible provider, there may be quirks that rclone should
  automatically handle for known providers. For example, `use_x_id` is disabled
  for GCS. Other options that are auto-set per provider are `sign_accept_encoding`
  and `use_multipart_uploads`.

  You might need to force specific settings in case your provider is not known
  to rclone and therefore doesn't handle specific quirks on its own.

## Telemetrics removed

<small>Removed in: v3.12.10</small>

ArangoDB gathered anonymous information on its usage and feature utilization
since v3.11.0 unless disabled. These telemetrics have now been removed.

The `--server.telemetrics-api` and `--server.telemetrics-api-max-requests`
startup options are obsolete. They are still recognized but don't have any
effect anymore.

## String comparison in `FILTER` condition optimizations

<small>Introduced in: v3.12.10</small>

The `==` and `!=` operators as well as their array comparison variants compare
strings byte-wise. However, the AQL query optimizer used a Unicode-aware
comparison when it compared such conditions with each other while optimizing
`FILTER` operations. It could therefore treat two strings that are
Unicode-equivalent but encoded differently – like the NFC and NFD normalization
forms of the same text – as the same value, and remove a condition it considered
a duplicate. The optimizer now uses a byte-wise comparison as well, in line with
how the query evaluates these operators.

This can change the results of queries that use the `==` or `!=` operator, or
one of their array comparison variants, against strings which are
Unicode-equivalent but differently encoded. Such queries now return
what the unoptimized comparison would return. If you rely on comparing strings
in a Unicode-aware manner, normalize them to the same form, either before
storing them or in the query.

## Changed response for vector indexes that cannot be trained

<small>Introduced in: v3.12.10</small>

If you create a vector index with the `inBackground` option set to `false`, the
call blocks until the index training has finished. If the training fails
permanently, for example, because there is not enough training data or because
the training would exceed the memory limit, then the index is created
nevertheless but cannot be used for queries.

Up to v3.12.9, the index creation reports an error in this case, like
`ERROR_QUERY_VECTOR_INDEX_NOT_READY` (`1555`) or the underlying error such as
`ERROR_RESOURCE_LIMIT` (`32`). From v3.12.10 onward, the index creation is
reported as successful. The response has the `trainingState` set to `"unusable"`
and the reason for the failed training in the `errorMessage` attribute. This
affects the `POST /_api/index` endpoint as well as `db.<collection>.ensureIndex()`
in _arangosh_ and the equivalent driver methods.

If your application relies on an exception or an error response to detect that
the training of a synchronously created vector index failed, you need to check
the `trainingState` attribute of the successful response instead. Errors that
are not related to the training outcome, like a timeout while waiting for the
index or a server shutdown, are still reported as errors.

In cluster deployments, this can also affect index creation with `inBackground`
set to `true`. Up to v3.12.9, the request can fail if the training of a shard's
index fails while the Coordinator is still waiting for all shards to report the
new index. From v3.12.10 onward, it succeeds in this case, too.

See [Vector index properties](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#vector-index-properties)
for details.

## Corrected results for graph traversal path filters

<small>Introduced in: v3.12.11</small>

Two issues in the `optimize-traversals` query optimizer rule could make graph
traversals return incorrect results. Affected queries now return the same
results as they do with the optimizer rule disabled.

- Path filters using an array expansion with an
  [inline `FILTER`](../../aql/operators.md#inline-filter), like
  `FILTER p.edges[* FILTER CURRENT.validUntil != null].validUntil ALL > DATE_NOW()`,
  were applied to the paths after the traversal emitted them. In combination
  with the `uniqueVertices: "global"` traversal option, this could drop results.
  A node that the traversal first reached over an edge violating the condition
  counted as visited, and was therefore not reachable anymore over another path
  that satisfies the condition. Such conditions are now evaluated during the
  traversal, so a rejected edge is not followed in the first place. See
  [Traversal optimization for path filters with an inline `FILTER`](whats-new-in-3-12.md#traversal-optimization-for-path-filters-with-an-inline-filter).

- Path filters using the `AT LEAST (<number>)` array comparison operator, like
  `FILTER p.edges[*].weight AT LEAST (2) <= 10`, were moved into the traversal
  and checked for every edge or node of a path, effectively evaluating them like
  `ALL`. This rejected paths that satisfy the condition for at least the
  requested number of elements but not for all of them, and it accepted paths
  that are shorter than the requested number of elements. `AT LEAST (<number>)`
  cannot be checked per node or edge and the condition therefore remains a
  post-filter that is applied to the emitted paths.

## Validation of vector index factory strings

<small>Introduced in: v3.12.12</small>

The optional `factory` string of
[vector indexes](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#vector-index-properties)
is now validated when you create the index. Requests to
[create a vector index](../../develop/http-api/indexes/vector.md) fail with an
HTTP `400 Bad Request` error and the `ERROR_BAD_PARAMETER` (`10`) error number
in the following cases:

- The factory string cannot be parsed by the Faiss library.
- It doesn't describe an inverted file (IVF) index.
- It isn't compatible with the `dimension`.
- It fixes a number of centroids that conflicts with the `nLists` value.

Up to v3.12.11, such index definitions are accepted. The problem only surfaces
during the training of the index, leaving behind an index with a
`trainingState` of `"unusable"`.

A consequence of the stricter validation is that a factory string with a fixed
number of centroids like `"IVF100,Flat"` now requires you to set `nLists` to the
same number. You cannot combine it with a scaling specification for `nLists`
anymore, not even if the specification resolves to a matching number. As
`nLists` defaults to a scaling specification from v3.12.10 onward, you need to
set it explicitly in this case. Alternatively, use the `{}` placeholder as in
`"IVF{},Flat"` to let the number of centroids be substituted.

## Sessions of deactivated user accounts

<small>Introduced in: v3.12.12</small>

If you deactivate a user account, the
[JWT session tokens](../../develop/http-api/authentication.md#jwt-session-tokens)
and [user tokens](../../develop/http-api/authentication.md#jwt-user-tokens) of
this user account are now rejected. Requests that
authenticate with such a token fail with an HTTP `401 Unauthorized` error.

## Case mapping of `UPPER()` and `LOWER()`

<small>Introduced in: v3.12.13</small>

The [`UPPER()`](../../aql/functions/string.md#upper) and
[`LOWER()`](../../aql/functions/string.md#lower) AQL functions now apply the
case mapping rules of the configured server language (`--icu-language` or
`--default-language` startup option) instead of the locale of the server
process. This can change the results for Greek, Turkish, Azeri, and Lithuanian
text. For example, `UPPER("i")` returns `"İ"` (capital I with dot above) with a
Turkish server language.

## `SUBSTITUTE()` with an empty search string

<small>Introduced in: v3.12.13</small>

The [`SUBSTITUTE()`](../../aql/functions/string.md#substitute) AQL function now
treats an empty search string as a match at every character position, including
the start and end of the string. For example, `SUBSTITUTE("abc", "", "_")` now
returns `"_a_b_c_"`. Up to v3.12.12, the function returns `null` and raises a
warning in this case.

## Stricter evaluation of `AT LEAST`

<small>Introduced in: v3.12.13</small>

The [`AT LEAST (<number>)`](../../aql/operators.md#array-comparison-operators)
array comparison operator now evaluates to `false` if the number is greater than
the length of the array. Up to v3.12.12, it can evaluate to `true` in this case
if all array elements satisfy the condition, including for empty arrays. For
example, `[] AT LEAST (1) == 1` and `[ 1, 2 ] AT LEAST (3) > 0` return `true` in
these versions.

Furthermore, the query now raises a warning
(`ERROR_QUERY_INVALID_ARITHMETIC_VALUE`, `1561`) if the number is negative, not
numeric, or not an integer. As before, negative and non-numeric values are
treated as `0` and fractional numbers are truncated.

## `REGEX_MATCHES()` evaluates the expression for empty input strings

<small>Introduced in: v3.12.13</small>

The [`REGEX_MATCHES()` AQL function](../../aql/functions/string.md#regex_matches)
now applies the regular expression to an empty input string as to any other
input string.

Up to v3.12.12, it returns `[ "" ]` for an empty input string and a non-empty
regular expression, without evaluating the expression at all. An expression that
can match an empty string still returns `[ "" ]`, but one that cannot match an
empty string now returns `null` like for any other input it doesn't match:

```aql
REGEX_MATCHES("", "^$")        // [ "" ] as before
REGEX_MATCHES("", "^[a-z]+$")  // now null instead of [ "" ]
```

## `REVERSE()` AQL function keeps characters above U+FFFF intact

<small>Introduced in: v3.12.13</small>

The [`REVERSE()` AQL function](../../aql/functions/string.md#reverse) now
reverses strings by Unicode code point, keeping characters above U+FFFF like
most emoji intact.

```aql
REVERSE("We 🥑 avocado!") // now "!odacova 🥑 eW" instead of "!odacova �� eW"
```

Up to v3.12.12, every code point above U+FFFF is turned into two U+FFFD
replacement characters, and everything before a U+FFFF character in the input
is dropped.

## Range filters on `_key` and `_id` with floating-point numbers

<small>Introduced in: v3.12.14</small>

AQL range filters on the `_key` or `_id` attribute that compare against a
floating-point number, like `FILTER doc._key < 1.5`, now return results instead
of failing with an internal error. Up to v3.12.13, such filters only support
`null`, Booleans, and integer numbers as comparison values.

Document keys and identifiers are strings, and numbers sort before strings in
[AQL's type order](../../aql/fundamentals/type-and-value-order.md). Therefore,
filters with `<`, `<=`, and `==` match no documents, and filters with `>` and
`>=` match all documents. The primary index is used in either case.

```aql
FOR doc IN coll FILTER doc._key < 1.5 RETURN doc  // no documents
FOR doc IN coll FILTER doc._key > 1.5 RETURN doc  // all documents
```

## Sorted `COLLECT` reuses `SORT` only if it starts with the group variables

<small>Introduced in: v3.12.14</small>

If a [`COLLECT` operation](../../aql/high-level-operations/collect.md) uses the
`sorted` method, the AQL optimizer no longer reuses a preceding `SORT` operation
unless the group variables are the leading sort keys of it. Otherwise, it adds
a `SORT` on the group variables, the same as if there was no preceding `SORT`.
The order and direction of the leading sort keys don't matter.

Up to v3.12.13, the optimizer reuses a preceding `SORT` if the group variables
appear anywhere among its sort keys. The rows of a group are then not
necessarily adjacent, and a query like the following can return the same group
multiple times, with the counts and aggregated values split across the
duplicates:

```aql
FOR d IN coll
  SORT d.a, d.b
  COLLECT b = d.b WITH COUNT INTO count
  RETURN { b, count }
```

Such queries now return each group once.

## `REPEAT()` counts separators towards the output limit

<small>Introduced in: v3.12.14</small>

The [`REPEAT()` AQL function](../../aql/functions/string.md#repeat) now includes
the separators when checking the size of the output string against the limit of
16 MB. Up to v3.12.13, the separators can make the output string exceed this
limit.

## `LIMIT` is no longer applied before `WINDOW` if more rows are needed

<small>Introduced in: v3.12.15</small>

The AQL optimizer now keeps a `LIMIT` operation after a
[`WINDOW` operation](../../aql/high-level-operations/window.md) if the window
needs following rows, or if the `LIMIT` has an offset and the window needs
preceding rows. Up to v3.12.14, the optimizer could move the `LIMIT` before the
`WINDOW`, causing the window to aggregate incomplete input.

## `DATE_TRUNC()` with timezones and daylight saving time

<small>Introduced in: v3.12.15</small>

The [`DATE_TRUNC()` AQL function](../../aql/functions/date.md#date_trunc) no
longer throws an error if you specify a timezone and the truncated local time is
ambiguous or skipped due to a daylight saving time transition. The results now
match those of PostgreSQL's `date_trunc()` function.

If the truncated local time is skipped, the UTC offset before the transition is
used. If it exists twice, the offset after the transition is used. For units
smaller than a day, the UTC offset of the input date is kept.

## Validation of vector attributes during the index build

<small>Introduced in: v3.12.15</small>

Documents with a missing or malformed vector attribute are now rejected while a
[vector index](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md)
is ingesting documents. Up to v3.12.14, such documents were accepted and made
the index build fail.

If the vector index is sparse, documents without the attribute are accepted.

## HTTP API

### JavaScript-based traversal using `/_api/traversal` removed

The long-deprecated JavaScript-based traversal functionality has been removed
in v3.12.0, including the HTTP API endpoint `/_api/traversal`.

The functionality provided by this API was deprecated and unmaintained since
v3.4.0. JavaScript-based traversals have been replaced with AQL traversals in
v2.8.0. Additionally, the JavaScript-based traversal HTTP API could not handle
larger amounts of data and was thus very limited.

Users of the `/_api/traversal` HTTP API should use
[AQL traversal queries](../../aql/graph-queries/traversals.md) instead.

### HTTP server behavior

The following long-deprecated features have been removed from ArangoDB's HTTP
server:

- overriding the HTTP method by setting one of the HTTP headers:
  - `x-http-method`
  - `x-http-method-override`
  - `x-method-override`
 
   This functionality posed a potential security risk and was thus removed.
   Previously, it was only enabled when explicitly starting the 
   server with the `--http.allow-method-override` startup option.
   The functionality has now been removed and setting the startup option does
   nothing.

- optionally hiding ArangoDB's `server` response header. This functionality
  could optionally be enabled by starting the server with the startup option
  `--http.hide-product-header`.
  The functionality has now been removed and setting the startup option does
  nothing.

### Graph API (Gharial) behavior

- The `PATCH /_api/gharial/{graph}/edge/{collection}/{edge}` endpoint to update
  edges in named graphs now validates the referenced node when modifying either
  the `_from` or `_to` edge attribute. Previously, the validation only occurred if
  both were set in the request.

- A new error code `1949` with the name `TRI_ERROR_GRAPH_VERTEX_COLLECTION_NOT_USED`
  has been added is now returned instead of `TRI_ERROR_GRAPH_REFERENCED_VERTEX_COLLECTION_NOT_USED`
  with the code `1947` if you attempt to read from or write to a node collection
  through the graph API but the collection is not part of the graph definition.

- The error code `1947` with the name `TRI_ERROR_GRAPH_REFERENCED_VERTEX_COLLECTION_NOT_USED`
  has been renamed to `ERROR_GRAPH_REFERENCED_VERTEX_COLLECTION_NOT_PART_OF_THE_GRAPH`.
  This error is (now only) raised if you attempt to reference a document in the
  `_from` or `_to` attribute of an edge but the document's collection is not
  part of the graph definition.

### Batch request endpoint removed

<small>Removed in: v3.12.3</small>

The `/_api/batch` endpoints that let you send multiple operations in a single
HTTP request was deprecated in v3.8.0 and has now been removed.

To send multiple documents at once to an ArangoDB instance, please use the
[HTTP interface for documents](../../develop/http-api/documents.md#multiple-document-operations)
that can insert, update, replace, or remove arrays of documents.

### Obsolete replication APIs removed

<small>Removed in: v3.12.10</small>

Various endpoints related to replication functionality that is no longer
used have been removed.

This includes endpoints related to asynchronous replication like the
global applier that provided the low-level mechanisms for the user-managed
Leader/Follower Replication and the Agency-managed Active Failover
deployment modes, both for single servers.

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

### Permission checks for Stream Transactions in cluster

<small>Introduced in: v3.12.10-1</small>

Operations that you execute as part of a
[Stream Transaction](../../develop/http-api/transactions/stream-transactions.md)
by setting the `x-arango-trx-id` header now explicitly check whether you have
the required
[collection access level](../../operations/administration/user-management/_index.md#actions-and-access-levels).
This closes a gap in cluster deployments for collections that are not declared
in the `collections` attribute when beginning the transaction. It affects the
following operations:

- All operations of the [Document API](../../develop/http-api/documents.md)
- Getting the document count and truncating a collection via the
  [Collection API](../../develop/http-api/collections.md)

If you don't have the required access level for the collection, these requests
now fail with an HTTP `403 Forbidden` error and the `ERROR_FORBIDDEN` (`11`)
error number. Previously, Coordinators didn't check the access level for
undeclared collections:

- Write operations failed with an HTTP `400 Bad Request` error and the
  `ERROR_TRANSACTION_UNREGISTERED_COLLECTION` (`1652`) error number.
- Reading a single document by key as well as getting the document count
  succeeded.

Single servers are unaffected. They check the access level when they add an
undeclared collection to a running transaction and therefore already reject
such requests with an HTTP `403 Forbidden` error. Operations outside of
Stream Transactions as well as AQL queries are unaffected, too.

### Access token lifetime

<small>Introduced in: v3.12.10-1</small>

When requesting a personal access token via the
[`POST /_api/token/{user}` endpoint](../../develop/http-api/authentication.md#access-tokens),
the server may not honor the requested `valid_until` timestamp and issue the
access token with a shorter validity. The maximum lifetime (in seconds) is
controlled by the new `--auth.maximal-access-token-expiry-time` _arangod_
startup option. The default is `604800` (1 week).

### Refactored authorization system

<small>Introduced in: v3.12.11</small>

The authorization system has been refactored to support
[Role-Based Access Control (RBAC)](whats-new-in-3-12.md#external-service-for-rbac).
The following behavior changes are side effects of this refactoring. They
specifically apply to the classic authorization system, so when not using RBAC.

Note that enabling RBAC changes the behavior more significantly because
different permissions are needed, and the API under RBAC is designed to not
disclose whether a resource exists if a user has no permission to access it.

#### Error number for write operations in read-only mode

Nearly every endpoint that writes something refuses to perform the operation if
the server is in read-only mode. For those that require write access to a
collection, the HTTP status code remains `403 Forbidden`, but the reported error
number has intentionally been changed from `ERROR_FORBIDDEN` (`11`) to
`ERROR_ARANGO_READ_ONLY` (`1004`).

This only affects requests where the user account you authenticate with actually
**has** read/write access to the collection but the read-only mode prevents the
write. If the access level is insufficient, the error number remains `11`.
The superuser is not restricted by the read-only mode.

#### Access token management in read-only mode

The following endpoints for managing
[access tokens](../../develop/http-api/authentication.md#access-tokens) now
respect the read-only mode of the server:

- `POST /_api/token/{user}`
- `DELETE /_api/token/{user}/{token-id}`

Up to v3.12.10, they allowed creating and deleting access tokens even if the
server was in read-only mode, provided that the user account you authenticate
with has read/write access to the `_system` database. Now, such requests fail
with an HTTP `403 Forbidden` error and the `ERROR_ARANGO_READ_ONLY` (`1004`)
error number. The superuser can still create and delete access tokens in
read-only mode.

#### Permission checks for the AQL query results cache API

The following endpoints of the
[AQL query results cache API](../../develop/http-api/queries/aql-query-results-cache.md)
now require at least read access to the `_system` database, in addition to the
read access to the specified database that was already required before:

- `PUT /_api/query-cache/properties`
- `DELETE /_api/query-cache`

Up to v3.12.10, they didn't check the access level for the `_system` database.
If you don't have the required access level, these requests now fail with an
HTTP `403 Forbidden` error.

#### Error response for inaccessible databases in the Activities API

If the user account you authenticate with has no access to the database you
target with the experimental
[`GET /_arango/experimental/_admin/activities` endpoint](../../develop/http-api/monitoring/activities.md),
the request now fails with an HTTP `404 Not Found` error and the
`ERROR_ARANGO_DATABASE_NOT_FOUND` (`1228`) error number. Up to v3.12.10, the
request failed with an HTTP `401 Unauthorized` error and the `ERROR_FORBIDDEN`
(`11`) error number.

### Per-user scoping of the query tracking API

<small>Introduced in: v3.12.13</small>

Listing and killing AQL queries is now limited to the queries of the user account
you authenticate with. Previously, any user account with at least `ro` access
to a database could list all running and slow queries of that database,
including the query strings and bind variables of other users, and kill any of
them.

This affects the following endpoints of the
[AQL query API](../../develop/http-api/queries/aql-queries.md#track-queries):

- `GET /_api/query/current` and `GET /_api/query/slow` only return your own
  queries.
- `DELETE /_api/query/slow` only removes your own entries from the list of slow
  queries.
- `DELETE /_api/query/{query-id}` only kills your own queries. Requests to
  kill a query of another user fail with an HTTP `403 Forbidden` error.

Administrators can still list and kill the queries of all users and clear the
entire list of slow queries. This requires `rw` access to the `_system`
database (classic authorization) or the `coredb-admin` role (RBAC).
Requests with a
[superuser JWT](../../develop/http-api/authentication.md#jwt-superuser-tokens)
are not affected.

Using the `all` query parameter to target all databases remains unchanged and
still requires a superuser JWT in the `_system` database.

### Permission checks for the query tracking properties

<small>Introduced in: v3.12.13</small>

Changing the query tracking properties of a database via the
[`PUT /_api/query/properties` endpoint](../../develop/http-api/queries/aql-queries.md#update-the-aql-query-tracking-configuration)
now requires `rw` access to the database the request targets (classic
authorization). Previously, any user account with at least `ro` access to the
database could change the properties, for example, to enable the tracking of
bind variables.

With RBAC, none of the predefined roles grants the permission to change the
query tracking properties. Only requests with a
[superuser JWT](../../develop/http-api/authentication.md#jwt-superuser-tokens)
can change them.

Changing the properties is also no longer possible in read-only mode, except
with a superuser JWT.

If you lack the required permission or if the server is in read-only mode,
the request fails with an HTTP `403 Forbidden` error.

### Permission checks for reading index definitions

<small>Introduced in: v3.12.13</small>

Reading index definitions via the
[`GET /_api/index` endpoint](../../develop/http-api/indexes/_index.md#list-all-indexes-of-a-collection)
and the [`GET /_api/index/{index-id}` endpoint](../../develop/http-api/indexes/_index.md#get-an-index)
now consistently requires at least `ro` access to the collection in all
deployment modes. The index definitions include the names of the indexed
attributes. Previously, Coordinators in cluster deployments didn't check the
access level for all requests. Single servers are unaffected because they
already enforced the check.

This applies to both classic authorization and RBAC. If the user account you
authenticate with has the `none` access level for the collection, the request
fails with an HTTP `403 Forbidden` error.

## JavaScript API

### `@arangodb/graph/traversal` module removed

The long-deprecated JavaScript-based traversal functionality has been removed in
v3.12.0, including the bundled `@arangodb/graph/traversal` JavaScript module.

The functionality provided by this traversal module was deprecated and
unmaintained since v3.4.0. JavaScript-based traversals have been replaced with
AQL traversals in v2.8.0. Additionally, the JavaScript-based traversals could
not handle larger amounts of data and were thus very limited.

Users of the JavaScript-based traversal API should use
[AQL traversal queries](../../aql/graph-queries/traversals.md) instead.

### Graph compatibility functions removed

The following long-deprecated compatibility graph functions have been removed
in ArangoDB 3.12. These functions were implemented as JavaScript user-defined 
AQL functions since ArangoDB 3.0:
  - `arangodb::GRAPH_EDGES(...)`
  - `arangodb::GRAPH_VERTICES(...)`
  - `arangodb::GRAPH_NEIGHBORS(...)`
  - `arangodb::GRAPH_COMMON_NEIGHBORS(...)`
  - `arangodb::GRAPH_COMMON_PROPERTIES(...)`
  - `arangodb::GRAPH_PATHS(...)`
  - `arangodb::GRAPH_SHORTEST_PATH(...)`
  - `arangodb::GRAPH_DISTANCE_TO(...)`
  - `arangodb::GRAPH_ABSOLUTE_ECCENTRICTIY(...)`
  - `arangodb::GRAPH_ECCENTRICTIY(...)`
  - `arangodb::GRAPH_ABSOLUTE_CLOSENESS(...)`
  - `arangodb::GRAPH_CLOSENESS(...)`
  - `arangodb::GRAPH_ABSOLUTE_BETWEENNESS(...)`
  - `arangodb::GRAPH_BETWEENNESS(...)`
  - `arangodb::GRAPH_RADIUS(...)`
  - `arangodb::GRAPH_DIAMETER(...)`

These functions were only available previously after explicitly calling the
`_registerCompatibilityFunctions()` function from any of the JavaScript graph
modules.
The `_registerCompatibilityFunctions()` exports have also been removed from
the JavaScript graph modules.

## Startup options

The following list describes miscellaneous changes to ArangoDB server (_arangod_)
startup options that are independent of larger changes like feature removals
already covered above.

### `--database.extended-names` enabled by default

The `--database.extended-names` startup option is now enabled by default.
This allows you to use Unicode characters inside database names, collection names,
view names and index names by default, unless you explicitly turn off the
functionality.

Note that once a server in your deployment has been started with the flag set to
`true`, it stores this setting permanently. Switching the startup option back to
`false` raises a warning about the option change at startup, but it is not
blockig the startup.

Existing databases, collections, views and indexes with extended names can still
be used even with the option set back to `false`, but no new database objects
with extended names can be created with the option disabled. This state is only
meant to facilitate downgrading or reverting the option change. When the option
is set to `false`, all database objects with extended names that were created
in the meantime should be removed manually.

### Changed TTL index removal default

The default value of the `--ttl.max-collection-removes` startup option has been
lowered from 1 million to 100,000. The background thread for time-to-live indexes
now removes fewer documents from a collection in each iteration to give other
collections a chance of being cleaned up as well.

### Increased RocksDB block cache usage

The following startup options are now enabled by default:

  - `--rocksdb.reserve-table-builder-memory`
  - `--rocksdb.reserve-table-reader-memory`
  - `--rocksdb.reserve-file-metadata-memory`

This makes the memory accounting for RocksDB more accurate and helps to not
allocate more memory than is configured by tracking the memory use for
table building, tabling reading, file metadata, flushes and compactions and
including it in the existing `rocksdb_block_cache_usage` metric.

This slightly decreases performance due to using the block cache for additional
things, and you may need to allow ArangoDB to use more memory for the RocksDB
block cache than before with the `--rocksdb.block-cache-size` startup option.

### `mmap` log topic removed

<small>Introduced in: v3.12.1</small>

The `mmap` log topic for logging information related to memory mapping has been
unused since v3.12.0 and has now been removed. Attempts to set the log level for
this topic logs a warning, for example, using a startup option like
`--log.level mmap=trace`.

### Daily RocksDB background compactions

<small>Introduced in: v3.12.5</small>

The default value of the `--rocksdb.periodic-compaction-ttl` startup option has
been changed from 30 days to 24 hours.

Certain deleted keys ranges in RocksDB may only get compacted by periodic
background compactions. The changed default ensures this cleanup to happen more
frequently. Compactions can potentially lead to spikes in CPU, memory, and I/O
usage. You may now observe this daily instead of monthly.

### RocksDB transaction lock timeout controlled internally

<small>Deprecated in: v3.12.6</small>

The `--rocksdb.transaction-lock-timeout` startup option has been deprecated.
It was supposed to let you configure the wait timeout in milliseconds for
locking a document in a transaction. However, the lock timeout is actually set
to differnet values internally, depending on what is a meaningful timeout for
a given case.

### Stricter JavaScript security defaults

<small>Introduced in: v3.12.9</small>

Up to v3.12.8, the default access for server-side JavaScript code like Foxx,
user-defined AQL functions (UDFs), and JavaScript Transactions was to **allow**
everything. This included reading and writing arbitrary files, accessing
environment variables, reading startup configuration values, and making outbound
HTTP requests from within the server process.

From v3.12.9 onward, each of the following _arangod_ startup options now
defaults to **disallow** access to the respective resource unless configured
otherwise, as if the given allowlist was set to `'^$'`:

- `--javascript.files-allowlist`
- `--javascript.environment-variables-allowlist`
- `--javascript.startup-options-allowlist`
- `--javascript.endpoints-allowlist`

If you set denylist startup options, access is granted for everything except
what matches the denylist of the respective resource, overwriting the default
of disallowing everything:

- `--javascript.environment-variables-denylist`
- `--javascript.startup-options-denylist`
- `--javascript.endpoints-denylist`

Up to v3.12.9, file access is exclusively controlled by
`--javascript.files-allowlist` with no corresponding denylist. A
`--javascript.files-denylist` option was added in v3.12.10.

### No storage engine selection

<small>Introduced in: v3.12.10</small>

The `--server.storage-engine` startup option is now obsolete. ArangoDB supports
RocksDB as the only storage engine since v3.7.0 and therefore this option is not
useful.

The option no longer has an effect but it's still recognized to avoid causing a
fatal error on startup if you specify it.

### JavaScript endpoint access validated against request URLs only

<small>Introduced in: v3.12.10</small>

The `--javascript.endpoints-allowlist` and `--javascript.endpoints-denylist`
startup options are now exclusively matched against the full request URL as
used in the JavaScript code, like `http://example.com:8000/path?query=1`.

Up to v3.12.8, a request was also permitted if the normalized endpoint of the
request matched instead, using a `tcp://host:port` respectively
`ssl://host:port` notation with the default port added if not specified in the
URL. This was supported for backward compatibility. In v3.12.9, the request URL
**and** the normalized endpoint had to match, which could unexpectedly deny
requests.

If your patterns are written for the endpoint notation, you need to change them
to match request URLs, for instance `^tcp://example\.com:80$` to
`^http://example\.com(:80)?/`. If you use v3.12.9, you can specify both patterns
until you upgrade to v3.12.10 or later, to work around the issue of having to
match both the normalized endpoint and full request URL.

See [JavaScript security options](../../components/tools/arangodb-shell/details.md#url-access)
for detailed examples.

### Replication startup option obsolete

<small>Removed in: v3.12.11</small>

The `--replication.auto-start` startup option related to the unused replication
functionality that has been removed in v3.12.10 is now obsolete. You can still
specify the option without raising an error, but it no longer has any effect.

## Client tools

### arangodump

This following startup options of _arangodump_ are obsolete from ArangoDB 3.12 on:

#### Obsolete envelope and tick startup options

- `--envelope`: setting this option to `true` previously wrapped every dumped 
  document into a `{data, type}` envelope. 
  This was useful for the MMFiles storage engine, where dumps could also include 
  document removals. With the RocksDB storage engine, the envelope only caused 
  overhead and increased the size of the dumps. The default value of `--envelope`
  was changed to false in ArangoDB 3.9 already, so by default all _arangodump_ 
  invocations since then created non-envelope dumps. With the option being removed 
  now, all _arangodump_ invocations will unconditionally create non-envelope dumps.
- `--tick-start`: setting this option allowed to restrict the dumped data to some 
  time range with the MMFiles storage engine. It had no effect for the RocksDB 
  storage engine and so it is removed now.
- `--tick-end`: setting this option allowed to restrict the dumped data to some 
  time range with the MMFiles storage engine. It had no effect for the RocksDB 
  storage engine and so it is removed now.

### arangoimport

#### Maximum number of import errors

The new `--max-errors` startup option limits the amount of errors displayed by
_arangoimport_, and the import is stopped when this value is reached.
The default value is `20`.

Previously, the import would continue even when there were many errors. To
achieve a similar behavior with the new version, set the value of `--max-errors`
to a high value.

#### Automatic file format detection

_arangoimport_ now automatically detects the type of the import file based on
the file extension. The default value of the `--type` startup option has been
changed from `json` to `auto`. You might need to explicitly specify the `--type`
in exceptional cases now whereas it was not necessary to do so previously.

#### Decreased default batch size

<small>Introduced in: v3.12.4</small>

The default value of the `--batch-size` startup option has been lowered from
8 MiB to 4 MiB to avoid potential resource limits, in particular when importing
to smart edge collections.

### jslint feature in *arangosh* removed

The `--jslint` startup option and all of the underlying functionality has been
removed from _arangosh_. The feature was mainly for internal purposes.

### arangobench

#### Batch size option removed

<small>Removed in: v3.12.3</small>

The `--batch-size` startup option is now ignored by _arangobench_ and no longer
has an effect. It allowed you to specify the number of operations to issue in
one batch but the batch request API has been removed on the server-side.
