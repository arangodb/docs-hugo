---
title: ArangoDB Starter Options
menuTitle: Options
weight: 5
description: >-
  The Starter provides options to control various aspects of a cluster or other
  deployment you want to run
---
## Common options

- `--starter.data-dir=path`

`path` is the directory in which all data is stored. (default "./")

In the directory, a `setup.json` file is created, which is used for restarts,
as well as a directory for each instance that runs on this machine.
Different instances of `arangodb` must use different data directories.

- `--configuration=path`, `-c path`

`path` is the configuration file to read Starter options from
(default `arangodb-starter.conf` in the current working directory).
Use `none` to not load any configuration file.
See [Starter configuration file](architecture.md#starter-configuration-file)
for details.

- `--starter.join=address`

Join a cluster with the leader (_master_) Starter at address `address` (default "").
You can also point to any other Starter that is connected to the initial Starter.
The address can be a host address or name, optionally followed by a port number
to match another Starter's `--starter.port` if it is not the default `8528`.

These are valid arguments, for example:

```bash
--starter.join=localhost
--starter.join=localhost:5678
--starter.join=192.168.23.1:8528
--starter.join=192.168.23.1
```

You can also supply multiple addresses.
See [Using multiple join arguments](../../../deploy/cluster/deployment/using-the-arangodb-starter.md#using-multiple-join-arguments)
for details.

- `--starter.local`

Start a local (test) cluster. Since all servers are running on a single machine
this is really not intended for production setups.

- `--starter.mode=cluster|single`

Select what kind of database configuration you want.
This can be a `cluster` configuration (which is the default) or a
`single` server configuration.

Note that when running a `single` server configuration you lose all
high availability features that a cluster provides you.

- `--cluster.agency-size=int`

number of Agents in Agency (default 3).

This number has to be positive and odd, and anything beyond 5 probably
does not make sense. The default 3 allows for the failure of one Agent.

- `--starter.address=addr`

`addr` is the address under which this server is reachable from the
outside.

Use this option only in the case that `--cluster.agency-size` is set to 1. 
In a single Agent setup, the sole starter has to start on its own with
no reliable way to learn its own address. Using this option, the leader (_master_)
Starter knows under which address it can be reached from the outside. If you specify
`localhost` here, then all instances must run on the local machine.

- `--starter.host=addr`

`addr` is the address to which this server binds. (default "0.0.0.0")

Usually there is no need to specify this option.
Only when you want to bind the starter to specific network device,
would you set this.
Note that setting this option to `127.0.0.1` makes this starter
unreachable for other starters, which is only allowed for
`single` server deployments or when using `--starter.local`.

- `--cluster.advertised-endpoint=endpoint`

`endpoint` is an external endpoint under which clients can reach the deployment,
for example, the address of a load balancer (default "").
The Starter sets it as the `--cluster.my-advertised-endpoint` startup option of
the Coordinator it starts.

- `--docker.image=image`

`image` is the name of a Docker image to run instead of the normal
executable. For each started instance a Docker container is launched.
For ArangoDB 4.x, use an `arangodb/core` Docker image, like
`arangodb/core:4.0.0`.

- `--docker.container=containerName`

`containerName` is the name of a Docker container that is used to run the
executable. If you do not provide this argument but run the starter inside
a Docker container, the starter auto-detects its container name.

## Authentication options

The arango starter by default creates a cluster that uses no authentication.

To create a cluster that uses authentication, create a file containing a random
JWT secret (single line) and pass it through the `--auth.jwt-secret` option.

For example:

```bash
arangodb create jwt-secret --secret=jwtSecret
arangodb --auth.jwt-secret=./jwtSecret
```

All starters used in the cluster must have the same JWT secret.

To use a JWT secret to access the database, use `arangodb auth header`.
See [Using authentication tokens](security.md#using-authentication-tokens)
for details.

## SSL options

The ArangoDB Starter creates a cluster that uses unencrypted connections by
default (no SSL/TLS).

To create a cluster that uses encrypted connections, you can use an existing
server key file (`.pem` format) or let the starter create one for you.

To use an existing server key file use the `--ssl.keyfile` option like this:

```bash
arangodb --ssl.keyfile=myServer.pem
```

Use [`arangodb create tls keyfile`](security.md) to create a
server key file.

To let the starter created a self-signed server key file, use the
`--ssl.auto-key` option like this:

```bash
arangodb --ssl.auto-key
```

All starters used to make a cluster must be using SSL or not.
You cannot have one starter using SSL and another not using SSL.

If you start a starter using SSL, its own HTTP server (see API) also
uses SSL.

Note that all starters can use different server key files.

Additional SSL options:

- `--ssl.cafile=path`

Configure the servers to require a client certificate in their communication to
the servers using the CA certificate in a file with given path.

- `--ssl.auto-server-name=name`

The name of the server that is used in the self-signed certificate created by
the `--ssl.auto-key` option.

- `--ssl.auto-organization=name`

The name of the organization that is used in the self-signed certificate created
by the `--ssl.auto-key` option (default "ArangoDB").

## Encryption at rest options

To encrypt the data that the servers store on disk, supply an encryption key
using one of the following Starter options. You need to do this the very first
time you start the deployment. See
[Encryption at Rest](../../../operations/security/encryption-at-rest.md) for
the requirements and how to create a key.

- `--rocksdb.encryption-keyfile=path`

The path to a file that contains the encryption key.

- `--rocksdb.encryption-key-generator=path`

The path to a program that prints the encryption key to the standard output.

## Passing through other database options

Options for _arangod_ that are not supported by the starter can still be passed to
the DB-Servers using a pass through option.
Every option that start with a pass through prefix is passed through to the
command-line of one or more server instances.

- `--args.all.<section>.<key>=<value>` is passed as
  `--<section>.<key>=<value>` to all servers started by this starter.
- `--args.coordinators.<section>.<key>=<value>` is passed as
  `--<section>.<key>=<value>` to all Coordinators started by this starter.
- `--args.dbservers.<section>.<key>=<value>` is passed as
  `--<section>.<key>=<value>` to all DB-Servers started by this starter.
- `--args.agents.<section>.<key>=<value>` is passed as
  `--<section>.<key>=<value>` to all Agents started by this starter.

Example:

To activate HTTP request logging at debug level for all Coordinators, use a
command like this:

```bash
arangodb --args.coordinators.log.level=requests=debug
```

### Options you cannot pass through

Some _arangod_ options are essential to the function of the Starter.
If you try to pass them through, the Starter refuses to start with an error like
`option --database.directory is essential to the starters behavior and cannot be overwritten`.

You can control many of these settings with options of the Starter instead.
Note that they can have different names:

| _arangod_ option | Starter option to use instead |
|:-----------------|:------------------------------|
| `--agency.activate` | `--cluster.start-agent` |
| `--agency.endpoint` | None, determined from the Starters that [join](#common-options) the cluster (`--starter.join`) |
| `--agency.my-address` | `--starter.address` for the host, `--starter.port` for the port (indirectly) |
| `--agency.size` | `--cluster.agency-size` |
| `--agency.supervision` | None, always enabled for Agents |
| `--cluster.agency-endpoint` | None, determined from the Starters that [join](#common-options) the cluster (`--starter.join`) |
| `--cluster.my-address` | `--starter.address` for the host, `--starter.port` for the port (indirectly) |
| `--cluster.my-role` | `--cluster.start-coordinator` and `--cluster.start-dbserver` to select which servers to start |
| `--database.directory` | `--starter.data-dir` for the parent directory |
| `--javascript.app-path` | None required, the option is obsolete in _arangod_ |
| `--javascript.startup-directory` | None required, the option is obsolete in _arangod_ |
| `--log.file` | `--log.dir` for the directory. The `--log.file` option of the Starter is unrelated. It toggles the log file of the Starter itself |
| `--rocksdb.encryption-keyfile` | `--rocksdb.encryption-keyfile` |
| `--server.authentication` | `--auth.jwt-secret`, enables authentication if set |
| `--server.endpoint` | `--starter.port` for the port (indirectly), `--starter.disable-ipv6` for the bind address |
| `--server.jwt-secret` (removed in ArangoDB 4.0) | `--auth.jwt-secret`, expects the path to a file and not the secret itself |
| `--server.storage-engine` | `--server.storage-engine`, but RocksDB is the only storage engine |
| `--ssl.cafile` (old name of `--tls.cafile`) | `--ssl.cafile` |
| `--ssl.keyfile` (old name of `--tls.keyfile`) | `--ssl.keyfile` or `--ssl.auto-key` |

The ports of the servers are derived from the port of the Starter. See
[`--starter.port`](#miscellaneous-options).

In ArangoDB 4.x, the `--ssl.*` startup options of _arangod_ are called `--tls.*`
but the Starter options are still called `--ssl.*`. The Starter does not reject
`--args.<group>.tls.keyfile` and `--args.<group>.tls.cafile`, but you should use
`--ssl.keyfile` and `--ssl.cafile` instead because the Starter needs to know
whether the servers use encrypted connections.

The Starter does not reject the following _arangod_ options, but it has its own
options for these settings that you should use instead of passing them through:

| _arangod_ option | Starter option to use instead |
|:-----------------|:------------------------------|
| `--cluster.my-advertised-endpoint` | `--cluster.advertised-endpoint` |
| `--rocksdb.encryption-key-generator` | `--rocksdb.encryption-key-generator` |
| `--server.jwt-secret-keyfile`, `--server.jwt-secret-folder` | `--auth.jwt-secret` |

{{< info >}}
The Starter writes the settings for the endpoint, authentication, TLS/SSL, and
encryption at rest to the `arangod.conf` file of a server when it starts the
server for the first time. It does not update the file afterwards. Changing the
corresponding Starter options later has no effect on the configuration files of
existing servers.
{{< /info >}}

## Passing environment variables

By default, environment variables from the _arangodb_ process are passed through.
You can override them using _arangodb_ command-line options.

- `--envs.<group>.<env name>=<value>`
- `--envs.all.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=2G` sets
  `ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=2G` for all instances started by this starter.
- `--envs.coordinators.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=4G` sets
  `ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=4G` for all Coordinators started by this starter.
- `--envs.dbservers.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=8G` sets
  `ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=8G` for all DB-Servers started by this starter.
- `--envs.agents.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=1G` sets
  `ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=1G` for all Agents started by this starter.

Example:

```bash
arangodb --envs.all.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=2G --envs.coordinators.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=4G --envs.dbservers.ARANGODB_OVERRIDE_DETECTED_TOTAL_MEMORY=8G ...
```

## Miscellaneous options

- `--version`

Show the version of the starter.

- `--starter.port=int`

The network port for the Starter (default 8528).
This is the port used for communication of the `arangodb` instances
amongst each other.

The Starter uses the subsequent ports for the _arangod_ processes it starts.

- `--starter.id=string`

A unique identifier for this Starter. If you don't specify one, a random
identifier is generated. It is stored in the `setup.json` file when the Starter
is started for the first time, and the stored identifier is used for restarts.

- `--starter.instance-up-timeout=duration`

How long to wait for a started server instance to become available
(default `5m`).

- `--starter.disable-ipv6=bool`

If disabled, the starter configures the _arangod_ servers
to bind to address `0.0.0.0` (all IPv4 interfaces)
instead of binding to `[::]` (all IPv4 and all IPv6 interfaces).

This is useful when IPv6 has actively been disabled on your machine.

- `--server.arangod=path`

The path to the _arangod_ executable (default varies from platform to
platform, an executable is searched in various places).

This option only has to be specified if the standard search fails.

- `--server.js-dir=path`

The path to JavaScript library directory (default varies from platform to platform,
this is coupled to the search for the executable).

This option is deprecated. It has no effect in ArangoDB 4.x because server-side
JavaScript has been removed from _arangod_.

- `--server.storage-engine=rocksdb`

Sets the storage engine used by the _arangod_ servers.
Defaults to `rocksdb`, which is also the only available option for
ArangoDB v3.7 and above.

- `--server.threads=int`

Sets the `--server.threads` startup option of the _arangod_ servers, which is
obsolete and has no effect. To limit the number of request handling threads, use
`--args.all.server.maximal-threads` instead.

- `--cluster.start-agent=bool`

This indicates whether or not an Agent instance should be started.
By default, as many Starters as specified by `--cluster.agency-size` start an
Agent in `cluster` mode.

- `--cluster.start-coordinator=bool`

This indicates whether or not a Coordinator instance should be started
(default true).

- `--cluster.start-dbserver=bool`

This indicates whether or not a DB-Server instance should be started
(default true).

- `--server.rr=path`

The path to the `rr` executable to use if non-empty (default ""). Expert and
debugging only.

- `--log.color=bool`

If set to `true`, console log output is colorized.
The default is `true` when a terminal is attached to stdin,
`false` otherwise.

- `--log.console=bool`

If set to `true`, log output is written to the console (default `true`).

- `--log.file=bool`

If set to `true`, log output is written to the file (default `true`).
The log file, called `arangodb.log`, can be found in the directory
specified using `--log.dir` or if that is not set, the directory
specified using `--starter.data-dir`.

- `--log.verbose=bool`

show more information (default `false`).

- `--log.time-format=local-datestring|utc-datestring`

Whether to use the local time or UTC for the timestamps in the log output of the
Starter (default `local-datestring`).

- `--log.dir=path`

Set a custom directory to which all log files are written to.
When using the Starter in docker, make sure that this directory is
mounted as a volume for the Starter.

Note: When using a custom log directory, all DB-Server files are named like
`arangod-<role>-<port>.log`. The log for the starter itself is still called
`arangodb.log`.

- `--log.rotate-files-to-keep=int`

Set the number of old log files to keep when rotating log files of server
components (default 5).

- `--log.rotate-interval=duration`

Set the interval between rotations of log files of server components (default `24h`).
Use a value of `0` to disable automatic log rotation.

Note: The starter always performs log rotation when it receives a `HUP` signal.

- `--starter.unique-port-offsets=bool`

If set to `true`, all port offsets (of follower Starters) are made globally unique.
By default, the value is `false` and port offsets are unique per follower address only.

- `--docker.user=user`

`user` is an expression to be used for `docker run` with the `--user`
option. One can give a user id or a user id and a group id, separated
by a colon. The purpose of this option is to limit the access rights
of the process in the Docker container.

- `--docker.endpoint=endpoint`

`endpoint` is the URL used to reach the docker host. This is needed to run
the executable in docker. The default value is "unix:///var/run/docker.sock".

- `--docker.imagePullPolicy=Always|IfNotPresent|Never`

`docker.imagePullPolicy` determines if the Docker image is being pulled from
Docker Hub.

- If set to `Always`, the image is always pulled and an error causes the starter to fail.
- If set to `IfNotPresent`, the image is not pull if it is always available locally.
- If set to `Never`, the image is never pulled (when it is not available locally an error occurs).

The default value is `Always` is the `docker.image` has the `:latest` tag or `IfNotPresent` otherwise.

- `--docker.gc-delay=duration`

How long to wait before the Starter removes stopped Docker containers that it
created (default `10m`).

- `--docker.net-mode=mode`

If `docker.net-mode` is set, all Docker container are started
with the `--net=<mode>` option.

- `--docker.net-host=bool`

This option is deprecated. Use `--docker.net-mode=host` instead.

- `--docker.privileged=bool`

If `docker.privileged` is set, all Docker containers are started
with the `--privileged` option turned on.

- `--docker.tty=bool`

If `docker.tty` is set, all Docker containers are started with a TTY.
If the starter itself is running in a docker container without a TTY
this option is overwritten to `false`.

- `--starter.debug-cluster=bool`

If `starter.debug-cluster` is set, the starter records the status codes it receives
upon "server ready" requests to the log. This option is mainly intended for internal testing.

## Starting and stopping in detached mode

If you want the starter to detach and run as a background process, use the `start`
command. This is typically used by developers running tests only.

```bash
arangodb start --starter.local=true [--starter.wait]
```

This command makes the Starter run another starter process in the background
(that starts all ArangoDB servers), wait for its HTTP API to be available and
then exit. The Starter that was started in the background keeps running until
you stop it.

The `--starter.wait` option makes the `start` command wait until all ArangoDB
servers are really up before ending the process of the leader Starter.

To stop a Starter, use this command:

```bash
arangodb stop
```

Make sure to match the arguments given to start the Starter
(`--starter.port` & `--ssl.*`).

## Environment variables

It is possible to replace all command-line arguments for the starter itself with
environment variables (but not any `--args.*` pass-through options for the
ArangoDB server). To do so, set an environment variable named
`ARANGODB_` + `<name of command line option in uppercase>`, where all dashes,
underscores and dots are replaced with underscores.

For example,

```bash
ARANGODB_DOCKER_TTY=true arangodb
```

is equal to:

```bash
arangodb --docker.tty=true
```
