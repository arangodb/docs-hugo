---
title: Encryption in transit
menuTitle: Encryption in Transit
weight: 12
description: >-
  Protect the connections to and between ArangoDB servers with TLS, including
  post-quantum key exchange and CNSA 2.0 settings
keywords:
  - TLS
  - SSL
  - HTTPS
  - certificate
  - SNI
---
Encryption in transit protects data while it travels over the network, between
clients and ArangoDB, and between the servers of a cluster. ArangoDB uses
**TLS** (Transport Layer Security) for this, the same protocol that secures
HTTPS websites. TLS provides the following:

- **Confidentiality**: Others cannot read the data on the network.
- **Integrity**: Others cannot change the data without being noticed.
- **Server authentication**: Clients can check that they talk to the
  right server and not an impostor.

ArangoDB doesn't use TLS by default. You enable it by letting the server listen
on an `https://` endpoint and providing a certificate.

## Concepts

### Certificates and keys

A TLS server needs a **private key** and a **certificate**. The private key is
secret and only stored on the server. The certificate contains the matching
public key, the names of the server, and a validity period. It is signed by a
**Certificate Authority (CA)**.

Clients trust a server certificate if it is signed by a CA they trust. This can
be a public CA, the CA of your organization, or a private CA that you create
yourself. A **self-signed certificate** is signed by its own key, so clients
need to trust the certificate itself. This is fine for testing, but a private CA
is easier to manage once you have more than one server.

The certificate needs to list every host name and IP address that clients use
to connect to the server in its **Subject Alternative Name (SAN)** extension.
Clients reject certificates for other names. Most clients ignore the Common Name
(CN) of the certificate.

ArangoDB expects the certificate and the private key in one PEM-formatted file,
called **keyfile**:

```
-----BEGIN CERTIFICATE-----
(server certificate)
-----END CERTIFICATE-----
-----BEGIN CERTIFICATE-----
(intermediate CA certificate, if any)
-----END CERTIFICATE-----
-----BEGIN PRIVATE KEY-----
(private key)
-----END PRIVATE KEY-----
```

### Protocol versions

ArangoDB accepts TLS 1.2 and TLS 1.3 by default and uses the highest version
that the client supports. The older versions TLS 1.0 and 1.1 are insecure and
rejected. You can restrict the server to TLS 1.3 with
[`--tls.protocol 6`](../../components/arangodb-server/options.md#--tlsprotocol).

### Key exchange and signatures

A TLS handshake uses two kinds of public key cryptography:

- The **key exchange** lets client and server agree on a secret key that
  encrypts the connection. Every connection uses a new key pair, so recorded
  traffic stays secret even if the server's private key leaks later
  (forward secrecy). The algorithms for this are called **groups**, like the
  elliptic curves P-256 and X25519.
- The **signature** proves that the server owns the private key of its
  certificate. The algorithm depends on the key type of the certificate, like
  ECDSA, RSA, or ML-DSA.

Both matter for [post-quantum encryption](#post-quantum-encryption).

### Server Name Indication and client certificates

If a server is reachable under different names, it can present a different
certificate depending on the name the client asks for. This is called
**Server Name Indication (SNI)**, see
[`--tls.server-name-indication`](../../components/arangodb-server/options.md#--tlsserver-name-indication).

With **mutual TLS**, the server also requires a certificate from every client,
see [`--tls.require-peer-certificate`](../../components/arangodb-server/options.md#--tlsrequire-peer-certificate).
Client certificates are an additional check. They don't replace the
authentication with user accounts. The server doesn't check whether client
certificates are revoked. A client certificate stays valid until it expires or
until you stop trusting its CA.

## Create certificates

The following example uses the `openssl` command-line tool (version 3.0 or
later) to create a private CA and a server certificate signed by it. Run it on
a trusted machine, not necessarily on the database server.

```bash
# 1. Create the CA: private key "ca.key" and certificate "ca.crt"
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc \
  -keyout ca.key -out ca.crt -days 3650 -subj "/CN=ArangoDB CA" \
  -addext "keyUsage=critical,keyCertSign,cRLSign"

# 2. Create the server's private key and a certificate signing request (CSR)
#    with all host names and IP addresses of the server
openssl req -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc \
  -keyout server.key -out server.csr -subj "/CN=db1.example.com" \
  -addext "subjectAltName=DNS:db1.example.com,DNS:localhost,IP:127.0.0.1"

# 3. Sign the CSR with the CA, creating the server certificate "server.crt"
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key \
  -days 365 -copy_extensions copy -out server.crt

# 4. Combine certificate and key into the keyfile "server.pem"
cat server.crt server.key > server.pem
```

- Keep `ca.key` in a safe place. Anyone with this file can create certificates
  that your clients trust.
- Distribute `ca.crt` to clients so that they can verify the server.
- Keep the `keyUsage` extension of the CA certificate. Some clients reject CA
  certificates without it, for example, Python 3.13 and later.
- Create the private keys without a passphrase (`-noenc`). The server cannot
  start without a terminal to enter a passphrase.
- To use RSA instead of ECDSA, replace `-newkey ec -pkeyopt ec_paramgen_curve:P-256`
  with `-newkey rsa:3072`.

If you use the ArangoDB Starter, you can also create a CA and keyfiles with its
[`create` commands](../../components/tools/arangodb-starter/security.md).

## Set up the server

### Store the keyfile

The keyfile contains the private key, so only the operating system user that
runs `arangod` should be able to read it. The examples on this page use the
directory `/srv/arangodb/tls`, but you can use any directory.

- **Container images**: `arangod` runs as `root` inside the container by
  default, or as the user you specify with `--user`. Store the keyfile on the
  host so that only this user can read it, and mount the directory read-only:

  ```bash
  sudo install -d -m 700 /srv/arangodb/tls
  sudo install -m 600 server.pem /srv/arangodb/tls/server.pem

  docker run -v /srv/arangodb/tls:/tls:ro ... \
    arangodb/core:4.0.0 \
    --server.endpoint https://0.0.0.0:8529 \
    --tls.keyfile /tls/server.pem
  ```

  With rootless Docker or Podman, or with `--user`, the file needs to be
  readable by the user ID that `arangod` has inside the container.

- **Archive packages (`.tar.gz`)**: `arangod` runs as the user who starts it.
  Make this user the owner of the keyfile and remove the access for everyone
  else:

  ```bash
  install -d -m 700 /srv/arangodb/tls
  install -m 600 server.pem /srv/arangodb/tls/server.pem
  ```

### Start the server

Set an `https://` endpoint and the keyfile:

```bash
arangod \
  --server.endpoint https://0.0.0.0:8529 \
  --tls.keyfile /srv/arangodb/tls/server.pem \
  ...
```

Or in the configuration file:

```conf
[server]
endpoint = https://0.0.0.0:8529

[tls]
keyfile = /srv/arangodb/tls/server.pem
```

The server log confirms that the endpoint uses TLS:

```
INFO [6ea38] {general} using endpoint 'http+ssl://0.0.0.0:8529' for TLS-encrypted requests
```

The server doesn't support TLS if FIPS mode is enabled with
[`--server.fips-enable`](../../components/arangodb-server/options.md#--serverfips-enable).
It refuses to start if you configure an `https://` endpoint. To encrypt the
connections in this case, terminate TLS outside of the server, for example, in a
proxy or service mesh. This also applies to the communication between the
servers of a cluster. To stay FIPS-compliant, the proxy or service mesh needs to
use FIPS-validated cryptography, too.

### Check the connection

Use `openssl s_client` to see what the server presents and negotiates:

```bash
openssl s_client -connect db1.example.com:8529 -CAfile ca.crt -brief </dev/null
```

With the default settings and an ECDSA certificate as described above, the
output looks like this:

```
Connecting to 192.0.2.10
CONNECTION ESTABLISHED
Protocol version: TLSv1.3
Ciphersuite: TLS_AES_256_GCM_SHA384
Peer certificate: CN=db1.example.com
Hash used: SHA256
Signature type: ecdsa_secp256r1_sha256
Verification: OK
Peer Temp Key: ECDH, prime256v1, 256 bits
DONE
```

- `Verification: OK` means that the certificate is valid for the host name and
  issued by the CA of `ca.crt`.
- `Peer Temp Key` shows the key exchange, which uses the P-256 curve by default
  (`--tls.ecdh-curve prime256v1`). For a post-quantum key exchange, see
  [Post-quantum encryption](#post-quantum-encryption).

## Cluster deployments

In a cluster, every server (Agents, DB-Servers, and Coordinators) needs an
`https://` endpoint and a keyfile, and the servers use TLS to talk to each
other. Use `ssl://` for the cluster addresses:

```bash
arangod \
  --server.endpoint https://0.0.0.0:8530 \
  --tls.keyfile /srv/arangodb/tls/server.pem \
  --cluster.my-address ssl://db1.example.com:8530 \
  --cluster.agency-endpoint ssl://agent1.example.com:8531 \
  --cluster.agency-endpoint ssl://agent2.example.com:8531 \
  --cluster.agency-endpoint ssl://agent3.example.com:8531 \
  ...
```

You can use one certificate that lists the names of all servers, or a separate
certificate per server, signed by the same CA. Each server needs its keyfile on
its own machine.

By default, the servers don't verify each other's certificates. To enable this,
use [`--network.verify-hosts`](../../components/arangodb-server/options.md#--networkverify-hosts)
and set the `SSL_CERT_FILE` environment variable to the path of `ca.crt` when
starting the servers. The servers don't use the CA certificates of the operating
system for this. The certificates then need to list the addresses that the
servers advertise with `--cluster.my-address`. The option doesn't apply to the
communication with the Agency. The servers don't verify the certificates of the
Agents.

### With the Starter

The [ArangoDB Starter](../../components/tools/arangodb-starter/_index.md)
starts all servers with the same keyfile:

```bash
arangodb --ssl.keyfile=/srv/arangodb/tls/server.pem ...
```

The Starter also uses this keyfile for its own API. With `--ssl.auto-key`, it
creates a self-signed certificate for testing. To pass other startup options to
all servers, use `--args.all.<option>`, like `--args.all.tls.protocol=6`.

## Connect clients

Clients need the CA certificate (`ca.crt`) to verify the server. Don't turn the
verification off in production, as it is what protects against impostors.

- **curl**: `curl --cacert ca.crt https://db1.example.com:8529/_api/version`
- **Web browsers**: Import `ca.crt` into the browser or the operating system as
  a trusted CA.
- **Drivers**: See the TLS documentation of the respective driver:
  - [JavaScript driver](../../../../ecosystem/drivers/javascript.md#secure-connections-tls)
  - [Python driver](../../../../ecosystem/drivers/python.md#secure-connections-tls)
  - [Java driver](../../../../ecosystem/drivers/java/reference-version-7/driver-setup.md#ssl)
  - [Go driver](../../../../ecosystem/drivers/go.md#secure-connections-tls)

The ArangoDB Shell (_arangosh_) and the other client tools connect with
`--server.endpoint ssl://db1.example.com:8529`. They encrypt the connection but
don't verify the server certificate.

## Rotate certificates

Certificates expire, so you need to replace them regularly. Check the
expiration date of a keyfile with:

```bash
openssl x509 -in server.pem -noout -enddate
```

```
notAfter=Dec 16 14:32:30 2027 GMT
```

You can replace certificates without a restart:

1. Create the new keyfile as described in [Create certificates](#create-certificates).
   If you change the CA, make sure clients trust the new CA before you continue.
2. Replace the keyfile at the same path. Write it to a temporary file in the
   same directory first and then move it, so that the server never reads a
   partially written file. In a cluster, replace the keyfile on every machine:
   ```bash
   install -m 600 new-server.pem /srv/arangodb/tls/server.pem.new
   mv /srv/arangodb/tls/server.pem.new /srv/arangodb/tls/server.pem
   ```
3. Tell the server to reload the TLS files with the
   [`POST /_admin/server/tls`](../../develop/http-api/security.md#reload-the-tls-data)
   endpoint. It requires a [superuser JWT](../../develop/http-api/authentication.md#jwt-superuser-tokens),
   so the server needs to be started with a JWT secret, for example, with
   `--server.jwt-secret-keyfile`. The secret must be at least 32 bytes long.
   
   You can create a superuser JWT from the secret with the Starter. The
   following example passes it to cURL via the standard input, so that it
   doesn't show up in the process list, and lets it expire after 5 minutes:
   ```bash
   arangodb auth header --auth.jwt-secret=/srv/arangodb/jwt-secret --auth.exp=5m |
   curl --cacert ca.crt -X POST https://db1.example.com:8529/_admin/server/tls -H @-
   ```
   The response contains the SHA-256 hashes of the loaded files, which you can
   compare to `sha256sum /srv/arangodb/tls/server.pem`.

   The reload only applies to the server that you call. In a cluster, call the
   endpoint on every server, including the Agents.
4. Check the certificate that new connections get with `openssl s_client` as
   described in [Check the connection](#check-the-connection). The first
   connection after the reload may still get the old certificate, so connect
   twice.

Instead of calling the reload endpoint in step 3, you can also restart the
server after replacing the keyfile. This doesn't require a JWT, but the server
is unavailable during the restart. In a cluster, restart the servers one after
another.

The reload applies to the keyfile, the keyfiles for SNI, and the CA file of
`--tls.cafile`. Existing connections keep using the old certificate.

Changes to the `--tls.*` startup options and to the OpenSSL configuration file
require a restart.

### Certificates in Starter deployments

The procedure for rotating certificates is the same for deployments with the
Starter. You don't need to stop the Starters or change their options:

- The Starter passes the path of `--ssl.keyfile` on to the servers. Replace the
  keyfile at this path on every machine. The Starter doesn't copy keyfiles
  between machines.
- Create the JWT with the secret file of `--auth.jwt-secret` and call the reload
  endpoint on every server. With the default ports of the Starter, these are
  `8529` (Coordinator), `8530` (DB-Server), and `8531` (Agent, only on the
  machines that run one):
  ```bash
  for port in 8529 8530 8531; do
    arangodb auth header --auth.jwt-secret=/srv/arangodb/jwt-secret --auth.exp=5m |
    curl --cacert ca.crt -X POST https://db1.example.com:$port/_admin/server/tls -H @-
  done
  ```

The Starter also uses the keyfile for its own API (port `8528` by default), but
only reads it at startup. Its API keeps using the old certificate until you
restart the Starter. This doesn't affect the cluster, as the Starters don't
verify each other's certificates.

## Post-quantum encryption

Large quantum computers could break the key exchange and signature algorithms
that TLS commonly uses today. Such computers don't exist yet, but attackers can
record encrypted traffic now and decrypt it later (_harvest now, decrypt later_).
This makes the **key exchange** the more urgent part: data that needs to stay
secret for many years should already use a post-quantum key exchange today.
Signatures only need to be secure at the time of the handshake.

ArangoDB uses OpenSSL 3.5 or later, which supports the post-quantum key exchange
**ML-KEM** and the post-quantum signature algorithm **ML-DSA**. The server logs
its OpenSSL version at startup.

### Hybrid key exchange with X25519MLKEM768

The group **X25519MLKEM768** combines the classic X25519 with ML-KEM-768. The
connection stays secure as long as one of the two is unbroken. Most current
clients offer it by default, including web browsers, curl with OpenSSL 3.5 or
later, Node.js 24.5 or later, Go 1.24 or later, and Python with OpenSSL 3.5 or later.

By default, the server only accepts the P-256 curve for the key exchange
(`--tls.ecdh-curve prime256v1`). Set the option to an empty string to let
OpenSSL negotiate the groups, which then prefers X25519MLKEM768:

```bash
arangod \
  --server.endpoint https://0.0.0.0:8529 \
  --tls.keyfile server.pem \
  --tls.ecdh-curve "" \
  ...
```

You cannot set `--tls.ecdh-curve` to `X25519MLKEM768` directly. Doing so
prevents the server from starting.

Clients without post-quantum support can still connect with X25519 or P-256.
Check which group a client negotiates with:

```bash
openssl s_client -connect db1.example.com:8529 -CAfile ca.crt -brief </dev/null
```

With a client that supports X25519MLKEM768, like `openssl` 3.5 or later, the
output contains `Negotiated TLS1.3 group: X25519MLKEM768` instead of the
`Peer Temp Key` of the [default settings](#check-the-connection):

```
Connecting to 192.0.2.10
CONNECTION ESTABLISHED
Protocol version: TLSv1.3
Ciphersuite: TLS_AES_256_GCM_SHA384
Peer certificate: CN=db1.example.com
Hash used: SHA256
Signature type: ecdsa_secp256r1_sha256
Verification: OK
Negotiated TLS1.3 group: X25519MLKEM768
DONE
```

With the Starter, an empty value (`--args.all.tls.ecdh-curve=`) is not passed
on to the servers. As a workaround, you can make the servers produce the empty
value themselves: startup option values can reference environment variables in
the form `@NAME@`, and the server replaces a reference to a variable that
doesn't exist with an empty string. Use the name of an environment variable
that is not set, like `NONEXISTENT_ENV_VAR` in the following example. The name
has no special meaning:

```bash
arangodb --ssl.keyfile=server.pem '--args.all.tls.ecdh-curve=@NONEXISTENT_ENV_VAR@'
```

To only accept post-quantum key exchange, restrict the groups with an OpenSSL
configuration file as described for [CNSA 2.0](#cnsa-20), but with
`Groups = X25519MLKEM768`.

### CNSA 2.0

The Commercial National Security Algorithm Suite 2.0 (CNSA 2.0) of the US
National Security Agency only allows post-quantum algorithms with high security
levels. For TLS, this means:

| Purpose | Required |
|:--------|:---------|
| Protocol | TLS 1.3 |
| Key exchange | ML-KEM-1024 (group `MLKEM1024`) |
| Cipher suite | `TLS_AES_256_GCM_SHA384` |
| Signatures | ML-DSA-87 (certificates with ML-DSA-87 keys) |

The hybrid X25519MLKEM768 is not allowed. You cannot configure this with
startup options alone because `--tls.ecdh-curve` only accepts classic
elliptic curves and `--tls.cipher-list` only applies to TLS 1.2. Use an OpenSSL
configuration file instead:

1. Create the certificates with ML-DSA-87 keys. Use the commands of
   [Create certificates](#create-certificates), but with `-newkey ML-DSA-87`
   instead of `-newkey ec -pkeyopt ec_paramgen_curve:P-256`, for both the CA and
   the server. This requires `openssl` 3.5 or later. If you use SNI, all
   keyfiles need ML-DSA-87 keys.

2. Create an OpenSSL configuration file, for example, `/srv/arangodb/tls/cnsa2.cnf`:

   ```ini
   openssl_conf = openssl_init

   [openssl_init]
   ssl_conf = ssl_module

   [ssl_module]
   system_default = tls_cnsa2

   [tls_cnsa2]
   MinProtocol = TLSv1.3
   Groups = MLKEM1024
   Ciphersuites = TLS_AES_256_GCM_SHA384
   SignatureAlgorithms = mldsa87
   ```

3. Start the server with the `OPENSSL_CONF` environment variable pointing to the
   file and an empty `--tls.ecdh-curve`. Otherwise, the option takes precedence
   over the `Groups` setting:

   ```bash
   OPENSSL_CONF=/srv/arangodb/tls/cnsa2.cnf arangod \
     --server.endpoint https://0.0.0.0:8529 \
     --tls.keyfile /srv/arangodb/tls/server.pem \
     --tls.protocol 6 \
     --tls.ecdh-curve "" \
     ...
   ```

   With Docker, pass the variable with `-e OPENSSL_CONF=...` and mount the file
   into the container.

   OpenSSL doesn't report errors in this file. If the path is wrong or a
   setting contains a typo, the server silently uses the defaults instead.
   Therefore, always check the result as described in the next step.

4. Check that the server accepts ML-KEM-1024:

   ```bash
   openssl s_client -connect db1.example.com:8529 -CAfile ca.crt -brief \
     -groups MLKEM1024 </dev/null
   ```

   ```
   Connecting to 192.0.2.10
   CONNECTION ESTABLISHED
   Protocol version: TLSv1.3
   Ciphersuite: TLS_AES_256_GCM_SHA384
   Peer certificate: CN=db1.example.com
   Hash used: UNDEF
   Signature type: mldsa87
   Verification: OK
   Negotiated TLS1.3 group: MLKEM1024
   DONE
   ```

   Then check that the server rejects other groups and cipher suites, for
   example, X25519MLKEM768 and `TLS_AES_128_GCM_SHA256`:

   ```bash
   openssl s_client -connect db1.example.com:8529 -CAfile ca.crt -brief \
     -groups X25519MLKEM768 </dev/null

   openssl s_client -connect db1.example.com:8529 -CAfile ca.crt -brief \
     -groups MLKEM1024 -ciphersuites TLS_AES_128_GCM_SHA256 </dev/null
   ```

   Both connections need to fail with a handshake failure:

   ```
   Connecting to 192.0.2.10
   ...:error:0A000410:SSL routines:ssl3_read_bytes:tls alert handshake failure:...:SSL alert number 40
   ```

Only clients that support ML-DSA-87 signatures and offer `MLKEM1024` can
connect. Most clients don't do so by default:

| Client | Setting |
|:-------|:--------|
| curl (OpenSSL 3.5 or later) | `curl --curves MLKEM1024 --cacert ca.crt ...` |
| _arangosh_ and other client tools | Start them with the same `OPENSSL_CONF` |
| JavaScript driver (Node.js 24.5 or later) | `agentOptions: { connect: { ca, ecdhCurve: "MLKEM1024" } }` |
| Python driver | Run the application with an `OPENSSL_CONF` file that sets `Groups = MLKEM1024` |
| Go driver | Not supported, Go's TLS library doesn't support ML-DSA certificates |
| Web browsers | Not supported, so the web interface is not reachable |

The Starter cannot load ML-DSA keyfiles. Start the servers of a cluster without
the Starter if you need CNSA 2.0.

## Troubleshooting

**Clients report `unexpected eof while reading` or similar errors**\
The server doesn't use TLS on this port. Check the server log for
`using endpoint 'http+ssl://...'`. If it says `http+tcp://`, set an `https://`
endpoint with `--server.endpoint`. The `--tls.*` options have no effect without
it.

**The server doesn't start**\
The log shows the reason, for example:
- `unable to find TLS keyfile`: the path is wrong or not accessible inside the
  container.
- `Unknown curve name`: `--tls.ecdh-curve` is set to a group that is not a
  classic elliptic curve, see [Post-quantum encryption](#post-quantum-encryption).
- `cannot read key from ...` and `cannot create SSL context`: the keyfile
  doesn't contain a private key, the private key doesn't belong to the
  certificate, or the key is protected by a passphrase.

With the official Docker images, the server is started once to initialize the
database when the container starts for the first time. If the server fails to
start with the given options, the container waits at
`Initializing database...Hang on...` for about 100 seconds, then shows
`ArangoDB didn't start correctly during init` together with the server log,
and exits.

**Clients reject the certificate**\
Errors like `unable to get local issuer certificate` or `unknown ca` mean that
the client doesn't trust the CA. Pass `ca.crt` to the client. Errors like
`hostname mismatch` mean that the name or IP address the client connects to is
not in the SAN of the certificate. Check the SAN with:

```bash
openssl x509 -in server.pem -noout -ext subjectAltName
```

```
X509v3 Subject Alternative Name:
    DNS:db1.example.com, DNS:localhost, IP Address:127.0.0.1
```

If clients only trust the root CA, the keyfile must also contain the
intermediate CA certificates.

Python 3.13 and later check certificates more strictly by default. Errors like
`CA cert does not include key usage extension` or
`Missing Authority Key Identifier` mean that the certificates lack extensions
that Python requires. Create the certificates as described in
[Create certificates](#create-certificates).

**The handshake fails with `handshake_failure`**\
Check whether the private key in the keyfile belongs to the certificate. If the
key has a different type than the certificate, like an RSA key with an ECDSA
certificate, the server starts, but every handshake fails:

```bash
[ "$(openssl x509 -in server.pem -noout -pubkey)" = "$(openssl pkey -in server.pem -pubout)" ] \
  && echo "key matches certificate" || echo "key does NOT match certificate"
```

Otherwise, client and server have no algorithm in common. Check with
`openssl s_client` which of the following applies:
- The client doesn't support the group of `--tls.ecdh-curve` or of the
  `Groups` setting.
- `--tls.cipher-list` doesn't include cipher suites for the key type of the
  certificate in TLS 1.2, like `ECDHE-ECDSA-*` for ECDSA certificates.
- The client doesn't support the signature algorithm of the certificate, like
  ML-DSA.

**The servers of a cluster cannot connect to each other**\
If you enabled `--network.verify-hosts`, the logs only show `Unable to connect`.
Set `--log.level communication=debug` to see the TLS error, and check that
every machine trusts the CA and that the certificates list the advertised
addresses.

**Clients still get the old certificate after a rotation**\
Check that you called `POST /_admin/server/tls` on every server and compare the
returned `sha256` with the hash of the new keyfile.
