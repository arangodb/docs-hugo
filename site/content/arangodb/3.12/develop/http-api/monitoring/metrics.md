---
title: Metrics HTTP API
menuTitle: Metrics
weight: 15
description: >-
  You can use ArangoDB server metrics to monitor the healthiness and performance
  of the system
pageToc:
  maxHeadlineLevel: 3
---
_arangod_ exports metrics in the
[Prometheus format](https://prometheus.io/docs/instrumenting/exposition_formats/).
The thresholds for alerts are described for relevant metrics.

{{< warning >}}
The list of exposed metrics is subject to change in every minor version.
While they should stay backwards compatible for the most part, some metrics are
coupled to specific internals that may be replaced by other mechanisms in the
future.
{{< /warning >}}

## Metrics API

### Get the metrics

```openapi
paths:
  /_db/{database-name}/_admin/metrics:
    get:
      operationId: getMetrics
      description: |
        Returns the instance's current metrics in Prometheus format.

        Whether the endpoint is available depends on the setting of
        the [`--server.export-metrics-api` startup option](../../../components/arangodb-server/options.md#--serverexport-metrics-api).
        For additional document read and write metrics, the
        [`--server.export-read-write-metrics` startup option](../../../components/arangodb-server/options.md#--serverexport-read-write-metrics)
        needs to be enabled.

        The returned document collects all instance metrics, which are measured
        at any given time and exposes them for collection by Prometheus.

        The document contains different metrics and metrics groups dependent
        on the role of the queried instance. All exported metrics are
        published with a `arangodb_` or `rocksdb_` prefix to distinguish them
        from other collected data.

        The API then needs to be added to the Prometheus configuration file
        for collection.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitoring
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database. If the `--server.harden` startup option is enabled,
            `rw` access to the `_system` database is required.
          schema:
            type: string
        - name: serverId
          in: query
          required: false
          description: |
            Returns metrics of the specified server. If no serverId is given, the asked
            server will reply. This parameter is only meaningful on Coordinators.
          schema:
            type: string
      responses:
        '200':
          description: |
            Metrics were returned successfully.
          content:
            'text/plain; charset=utf-8':
              schema:
                description: |
                  The metrics in the Prometheus text exposition format.
                  It is line-based. Each metric family is introduced by a
                  `# HELP <name> <description>` and a `# TYPE <name> <type>`
                  comment line, where the type is `counter`, `gauge`,
                  `histogram`, `summary`, or `untyped`. They are followed by
                  one or more sample lines in the form
                  `<name>{<label>="<value>",...} <value>`. The labels are
                  optional. Histograms consist of multiple series with the
                  `_bucket` (with an `le` label for the upper bound),
                  `_sum`, and `_count` suffixes.
                type: string
        '404':
          description: |
            The metrics API may be disabled using `--server.export-metrics-api false`
            setting in the server. In this case, the result of the call indicates the API
            to be not found.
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
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Monitoring
```

```curl
---
description: |
  Get the metrics in the Prometheus format:
name: RestAdminMetrics
---
var url = "/_admin/metrics";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logPlainResponse(response);
```

{{% metrics %}}

## Get the usage metrics

```openapi
paths:
  /_db/{database-name}/_admin/usage-metrics:
    get:
      operationId: getUsageMetrics
      description: |
        Returns detailed shard usage metrics on DB-Servers.

        Whether the endpoint is available depends on the setting of
        the [`--server.export-metrics-api` startup option](../../../components/arangodb-server/options.md#--serverexport-metrics-api),
        which needs to be enabled.

        The shard usage metrics can be enabled by setting the
        [`--server.export-shard-usage-metrics` startup option](../../../components/arangodb-server/options.md#--serverexport-shard-usage-metrics)
        to `enabled-per-shard` to make DB-Servers collect per-shard
        usage metrics, or to `enabled-per-shard-per-user` to make DB-Servers collect
        usage metrics per shard and per user whenever a shard is accessed.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitoringInternal
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database. If the `--server.harden` startup option is enabled,
            `rw` access to the `_system` database is required.
          schema:
            type: string
        - name: serverId
          in: query
          required: false
          description: |
            Returns the usage metrics of the specified server (`PRMR-...`).
            If no `serverId` is specified, the asked server replies.
            This parameter is only meaningful on Coordinators.
          schema:
            type: string
      responses:
        '200':
          description: |
            Metrics were returned successfully.

            This is also the case if the collection of shard usage metrics is
            disabled via the `--server.export-shard-usage-metrics` startup option.
            The response doesn't contain any shard usage metrics then.
          content:
            'text/plain; charset=utf-8':
              schema:
                description: |
                  The metrics in the Prometheus text exposition format.
                  It is line-based. Each metric family is introduced by a
                  `# HELP <name> <description>` and a `# TYPE <name> <type>`
                  comment line, where the type is `counter`, `gauge`,
                  `histogram`, `summary`, or `untyped`. They are followed by
                  one or more sample lines in the form
                  `<name>{<label>="<value>",...} <value>`. The labels are
                  optional. Histograms consist of multiple series with the
                  `_bucket` (with an `le` label for the upper bound),
                  `_sum`, and `_count` suffixes.
                type: string
        '404':
          description: |
            The metrics API may be disabled using `--server.export-metrics-api false`
            setting in the server. In this case, the result of the call indicates the API
            to be not found.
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
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Monitoring
```

## Metrics API v2

### Get the metrics (deprecated)

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_admin/metrics/v2:
    get:
      operationId: getMetricsV2
      deprecated: true
      description: |
        {{</* warning */>}}
        The `GET /_admin/metrics` and `GET /_admin/metrics/v2` endpoints return
        the same metrics since ArangoDB v3.10.0. The latter is deprecated and
        removed in v4.0.
        {{</* /warning */>}}

        Returns the instance's current metrics in Prometheus format.

        Whether the endpoint is available depends on the setting of
        the [`--server.export-metrics-api` startup option](../../../components/arangodb-server/options.md#--serverexport-metrics-api).
        For additional document read and write metrics, the
        [`--server.export-read-write-metrics` startup option](../../../components/arangodb-server/options.md#--serverexport-read-write-metrics)
        needs to be enabled.

        The returned document collects all instance metrics, which are measured
        at any given time and exposes them for collection by Prometheus.

        The document contains different metrics and metrics groups dependent
        on the role of the queried instance. All exported metrics are
        published with a `arangodb_` or `rocksdb_` prefix to distinguish them
        from other collected data.

        The API then needs to be added to the Prometheus configuration file
        for collection.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitoring
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database. If the `--server.harden` startup option is enabled,
            `rw` access to the `_system` database is required.
          schema:
            type: string
        - name: serverId
          in: query
          required: false
          description: |
            Returns metrics of the specified server. If no serverId is given, the asked
            server will reply. This parameter is only meaningful on Coordinators.
          schema:
            type: string
      responses:
        '200':
          description: |
            Metrics were returned successfully.
          content:
            'text/plain; charset=utf-8':
              schema:
                description: |
                  The metrics in the Prometheus text exposition format.
                  It is line-based. Each metric family is introduced by a
                  `# HELP <name> <description>` and a `# TYPE <name> <type>`
                  comment line, where the type is `counter`, `gauge`,
                  `histogram`, `summary`, or `untyped`. They are followed by
                  one or more sample lines in the form
                  `<name>{<label>="<value>",...} <value>`. The labels are
                  optional. Histograms consist of multiple series with the
                  `_bucket` (with an `le` label for the upper bound),
                  `_sum`, and `_count` suffixes.
                type: string
        '404':
          description: |
            The metrics API may be disabled using `--server.export-metrics-api false`
            setting in the server. In this case, the result of the call indicates the API
            to be not found.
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
                    example: 404
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Monitoring
```

```curl
---
description: |
  Get the metrics in the Prometheus format:
name: RestAdminMetricsV2
---
var url = "/_admin/metrics/v2";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logPlainResponse(response);
```
