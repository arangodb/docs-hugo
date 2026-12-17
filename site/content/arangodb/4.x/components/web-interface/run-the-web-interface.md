---
title: Run the web interface alongside ArangoDB
menuTitle: Run the web interface
weight: 5
description: >-
  Start the `arangodb/arangodb-ui` container image and point it to your
  ArangoDB single server or the Coordinator of a cluster
---
The [web interface](_index.md) is provided as the `arangodb/arangodb-ui`
container image. A container of this image serves the web interface on port
`8080` and forwards the requests of the web interface to an ArangoDB server
that you specify with the `ARANGO_URL` environment variable.

The browser only talks to the web interface container. The container needs to
be able to reach the ArangoDB server, but the server doesn't need to be
reachable from the browser.

## Run the web interface with ArangoDB in a container

If you run ArangoDB in a container of the `arangodb/core` image, create a
container network and attach both the server container and the web interface
container to it. The web interface container can then reach the server by the
name of its container.

1. Create a network, unless it already exists:

   ```sh
   docker network create arangodb-net
   ```

2. Start ArangoDB in the network. Set a password for the `root` user with the
   `ARANGO_ROOT_PASSWORD` environment variable, or choose another
   [authentication method](../../operations/installation/docker.md#choosing-an-authentication-method):

   ```sh
   docker run -d --name arangodb-instance --network arangodb-net \
     -p 8529:8529 -e ARANGO_ROOT_PASSWORD=changeme arangodb/core:4.0.0
   ```

   Publishing the server port with `-p 8529:8529` is only necessary if you want
   to reach the server from your host machine with other clients, too.

3. Start the web interface in the same network and set `ARANGO_URL` to the
   container name and port of the server:

   ```sh
   docker run -d --name arangodb-ui --network arangodb-net \
     -p 8080:8080 -e ARANGO_URL=http://arangodb-instance:8529 arangodb/arangodb-ui:latest
   ```

4. Open `http://localhost:8080/` in your browser and
   [log in](_index.md#log-in) as the `root` user with the password you set.

If you already have a server container that isn't attached to a network, you can
connect it to the network without restarting it, for example, with
`docker network connect arangodb-net arangodb-instance`.

## Run the web interface for a cluster

For an ArangoDB cluster, point the web interface to one of the Coordinators.
Coordinators are the cluster nodes that handle client requests, and the
web interface shows information about the entire cluster via any of them.

If you run the Coordinators in containers, attach the container of a Coordinator
to the network of the web interface and set `ARANGO_URL` to the container name
and port of the Coordinator. For example, if the container of the Coordinator is
named `coordinator1` and the Coordinator listens on port `8529`, set
`ARANGO_URL` to `http://coordinator1:8529`.

## Run the web interface with ArangoDB on the host machine

If the ArangoDB server doesn't run in a container but directly on your host
machine, you can let the web interface container reach the host with the
special `host.docker.internal` hostname:

```sh
docker run -d --name arangodb-ui -p 8080:8080 \
  --add-host=host.docker.internal:host-gateway \
  -e ARANGO_URL=http://host.docker.internal:8529 arangodb/arangodb-ui:latest
```

The server needs to listen on a network interface that is reachable from the
container, not only on `localhost` (`127.0.0.1`). See the
[`--server.endpoint` startup option](../arangodb-server/options.md#--serverendpoint).

## Connect to a server with TLS

To connect the web interface to a server that uses TLS encryption, use `https`
as the scheme in `ARANGO_URL`, for example,
`https://arangodb.example.com:8529`. The web interface verifies the server
certificate.

If the certificate is signed by a private certificate authority (CA), mount
the certificate of the CA in PEM format into the container and set the
`ARANGO_DEPLOYMENT_CA` environment variable to its path:

```sh
docker run -d --name arangodb-ui -p 8080:8080 \
  -v ./ca.pem:/certs/ca.pem:ro \
  -e ARANGO_DEPLOYMENT_CA=/certs/ca.pem \
  -e ARANGO_URL=https://arangodb.example.com:8529 arangodb/arangodb-ui:latest
```

{{< warning >}}
The web interface container serves the web interface via unencrypted HTTP.
Credentials that you enter in the browser are therefore transmitted without
encryption between the browser and the container. If you make the web interface
available to other machines, put a reverse proxy that terminates TLS in front of
it.
{{< /warning >}}

## Environment variables

You can configure the web interface container with the following environment
variables:

| Variable | Description |
|:---------|:------------|
| `ARANGO_URL` | The address of the ArangoDB single server or Coordinator in the form `scheme://host:port`, for example, `http://arangodb-instance:8529`. It must not contain a path, not even a trailing slash. If you omit the port, the default port of the scheme is used (`80` for `http`, `443` for `https`). Default: `http://host.docker.internal:8529` |
| `ARANGO_DEPLOYMENT_CA` | The path of a CA certificate in PEM format inside the container. The web interface trusts server certificates signed by this CA. Only applies if `ARANGO_URL` uses `https`. |
| `ARANGO_TLS_INSECURE` | Set to `true` to skip the verification of the server certificate, for example, for a self-signed certificate during development. Only applies if `ARANGO_URL` uses `https`. Do not use this in production. |
