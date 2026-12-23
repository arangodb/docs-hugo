---
title: Administration HTTP API
menuTitle: Administration
weight: 110
description: >-
  You can get information about ArangoDB servers, toggle the maintenance mode,
  shut down server nodes, and start actions like compaction
# Undocumented on purpose:
#   /_admin/debug       (internal)
#   /_api/test          (internal)
#   /_admin/telemetrics (internal)
---
## Information

### Get the server version

{{< api-versions "v0" "v1" >}}

{{< api-version >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/version:
  # /_admin/version is an (undocumented) alias
    get:
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
    # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE
      operationId: getVersion
      description: |
        Returns the server name and version number.
      x-rbac-predefined-roles:
        - coredb-reader: Without the server details, `details=true` has no effect
        - coredb-developer: Without the server details, `details=true` has no effect
        - coredb-admin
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
        - name: details
          in: query
          required: false
          description: |
            If set to `true` and if the user account you authenticate with has
            `rw` access to the `_system` database, the response contains
            a `details` attribute with additional information about included
            components and their versions. The attribute names and internals of
            the `details` object may vary depending on platform and ArangoDB version.
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            is returned in all cases.
          content:
            application/json:
              schema:
                type: object
                required:
                  - server
                  - license
                  - version
                  - apiVersions
                  - deprecatedApiVersions
                  - requestedApiVersion
                properties:
                  server:
                    description: ''
                    type: string
                    const: arango
                  license:
                    description: |
                      Whether this build of ArangoDB includes the non-public
                      enterprise code. Reports `"enterprise"` for both the
                      Community Edition and Enterprise Edition if you use the
                      prepackaged binaries or official container images.
                    type: string
                    enum:
                      - community # Only custom builds
                      - enterprise
                  version:
                    description: |
                      The server version string in the format `major.minor.sub` (e.g. `3.12.11`).
                      The `major` and `minor` parts are numeric, and `sub` is a
                      number that may have a version suffix starting with
                      a hyphen minus (e.g. `3.11.14-5` or `4.0.0-devel`).
                    type: string
                  apiVersions:
                    description: |
                      The available versions of the HTTP API, newest first, in the
                      format `vMAJOR.MINOR-BRANCH`, e.g. `v1.0-3`. `MAJOR` is the
                      API version you can select with the `/_arango/v{MAJOR}`
                      prefix, `MINOR` is the minor version of this API version,
                      and `BRANCH` is the major version of the ArangoDB server.

                      Up to v3.12.15, the API versions are identified by the
                      major version only, e.g. `v0`.
                    type: array
                    minItems: 1
                    uniqueItems: true
                    items:
                      type: string
                    example: ["v1.0-3", "v0.0-3"]
                  deprecatedApiVersions:
                    description: |
                      The versions of the HTTP API that are still supported by
                      this ArangoDB server version but should no longer be used
                      because of their pending removal in the next major version,
                      in the same format as `apiVersions`.
                    type: array
                    uniqueItems: true
                    items:
                      type: string
                    example: [] # Currently no deprecated versions
                  requestedApiVersion:
                    description: |
                      The HTTP API version specified for this request via the
                      `/_arango/{api-version}` prefix, or the default API version
                      if not specified.
                    type: string
                    const: v0
                  details:
                    description: |
                      An object with additional details like compile flags,
                      dependency versions, and so on.

                      Only returned if the `details` query parameter is set to
                      `true` in the request.
                    type: object
                    required:
                      - architecture
                      - arm
                      - asan
                      - assertions
                      - avx
                      - avx2
                      - boost-version
                      - build-date
                      - compiler
                      - coverage
                      - cplusplus
                      - curl-version
                      - debug
                      - endianness
                      - failure-tests
                      - faiss
                      - fd-client-event-handler
                      - fd-setsize
                      - full-version-string
                      - icu-version
                      - ipo
                      - iresearch-version
                      - jemalloc
                      - license
                      - libunwind
                      - maintainer-mode
                      - memory-profiler
                      - ndebug
                      - openmp
                      - openssl-version-compile-time
                      - openssl-version-run-time
                      - pic
                      - pie
                      - platform
                      - reactor-type
                      - replication2-enabled
                      - rocksdb-version
                      - server-version
                      - "sizeof int"
                      - "sizeof long"
                      - "sizeof void*"
                      - sse42
                      - tsan
                      - unaligned-access
                      - v8-version
                      - vpack-version
                      - zlib-version
                      - mode
                      - role
                      - host
                    properties:
                      architecture:
                        description: |
                          The CPU architecture in terms of bitness.
                        type: string
                        const: 64bit
                      arm:
                        description: |
                          Whether the server binary has been compiled for an ARM CPU.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      asan:
                        description: |
                          Whether the server has been compiled with the
                          ASAN address sanitizer enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      assertions:
                        description: |
                          Whether the server has assertions compiled in
                          (only in development builds).
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      avx:
                        description: |
                          Whether the server binary has been compiled with
                          AVX instruction support.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      avx2:
                        description: |
                          Whether the server binary has been compiled with
                          AVX2 instruction support.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      boost-version:
                        description: |
                          Which version of the Boost library is used.
                        type: string
                      build-date:
                        description: |
                          The date when this binary was created.
                        type: string
                      build-id:
                        description: |
                          The Git commit hash this was compiled from.
                        type: string
                      build-repository:
                        description: |
                          Reference to the Git ID this was compiled from.
                        type: string
                      compiler:
                        description: |
                          The compiler that has been used.
                        type: string
                      coverage:
                        description: |
                          Whether this build has code coverage instrumentation.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      cplusplus:
                        description: |
                          The C++ standards version.
                        type: string
                      curl-version:
                        description: |
                          The linked cURL version, or `"none"` if not linked.
                        type: string
                      debug:
                        description: |
                          Whether this is a debug build, `"false"` for
                          production binaries.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      endianness:
                        description: |
                          The byte order of the system, detected at runtime.
                        type: string
                        const: little
                      enterprise-build-repository:
                        description: |
                          Reference to the enterprise Git ID this was compiled from.
                        type: string
                      enterprise-version:
                        description: |
                          Only present if this is a build that includes the
                          non-public enterprise code.
                        type: string
                        const: enterprise
                      failure-tests:
                        description: |
                          Whether the facility to invoke fatal errors is compiled
                          in, `"false"` for production binaries.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      faiss:
                        description: |
                          The FAISS library version, if linked.
                        type: string
                      fd-client-event-handler:
                        description: |
                          Which method is used to handle fd-sets, typically `poll`
                          on Linux.
                        type: string
                      fd-setsize:
                        description: |
                          If not `poll`, the fd setsize is valid for the maximum
                          number of file descriptors.
                        type: string
                      full-version-string:
                        description: |
                          The full version string including the build ID and
                          the versions of major dependencies.
                        type: string
                      icu-version:
                        description: |
                          The version of the bundled ICU library.
                        type: string
                      ipo:
                        description: |
                          Whether interprocedural optimization was enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      iresearch-version:
                        description: |
                          The ArangoSearch/IResearch library version.
                        type: string
                      jemalloc:
                        description: |
                          Whether the jemalloc memory allocator is used,
                          typically `"true"`
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      license:
                        description: |
                          Whether this build of ArangoDB includes the non-public
                          enterprise code. Reports `"enterprise"` for both the
                          Community Edition and Enterprise Edition if you use the
                          prepackaged binaries or official container images.
                        type: string
                        enum:
                          - community # Only custom builds
                          - enterprise
                      libunwind:
                        description: |
                          Whether libunwind is linked for stack unwinding.
                        type: string
                      maintainer-mode:
                        description: |
                          Whether the server has been compiled in maintainer mode,
                          `"false"` for production binaries.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      memory-profiler:
                        description: |
                          Whether the memory profiler is enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      ndebug:
                        description: |
                          Whether NDEBUG was defined for the build.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      openmp:
                        description: |
                          The OpenMP version used for parallelization.
                        type: string
                      openssl-version-compile-time:
                        description: |
                          The OpenSSL version at compile time.
                        type: string
                      openssl-version-run-time:
                        description: |
                          The OpenSSL version at run time.
                        type: string
                      optimization-flags:
                        description: |
                          The compiler optimization flags used for this build.
                        type: string
                      oskar-build-repository:
                        description: |
                          Reference to the Git ID of the build environment this was
                          compiled with.
                        type: string
                      pic:
                        description: |
                          The position-independent code setting.
                        type: string
                      pie:
                        description: |
                          The position-independent executable setting.
                        type: string
                      platform:
                        description: |
                          The operating system the server has been compiled for.
                        type: string
                        const: linux
                      reactor-type:
                        description: ''
                        type: string
                        const: epoll
                      replication2-enabled:
                        description: |
                          Whether replication2 is enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      rocksdb-version:
                        description: |
                          The rocksdb version this release bundles.
                        type: string
                      server-version:
                        description: |
                          The ArangoDB release version.
                        type: string
                      sizeof int:
                        description: |
                          Number of bytes for integers.
                        type: string
                      sizeof long:
                        description: |
                          Number of bytes for long integers.
                        type: string
                      sizeof void*:
                        description: |
                          Number of bytes for void pointers.
                        type: string
                      sse42:
                        description: |
                          Whether the server binary has been compiled with
                          SSE 4.2 instruction support.
                        type: string
                      tsan:
                        description: |
                          Whether this was compiled with the thread sanitizer.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      unaligned-access:
                        description: |
                          Whether this system supports unaligned memory accesses.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      v8-version:
                        description: |
                          The bundled V8 JavaScript engine version.
                        type: string
                      vpack-version:
                        description: |
                          The version of the used VelocyPack implementation.
                        type: string
                      zlib-version:
                        description: |
                          The version of the bundled zlib compression library.
                        type: string
                      mode:
                        description: |
                          The mode the server runs in. **Deprecated**
                        type: string
                        enum: [server, console, script]
                      role:
                        description: |
                          The server role.
                          - `"SINGLE"`: Standalone single server
                          - `"PRIMARY"`: DB-Server of a cluster
                          - `"COORDINATOR"`: Coordinator of a cluster
                          - `"AGENT"`: Part of the cluster's Agency
                        type: string
                        enum: [SINGLE, PRIMARY, COORDINATOR, AGENT]
                      host:
                        description: |
                          The host ID.
                        type: string
      tags:
        - Administration
```

**Examples**

```curl
---
description: |-
  Return the version information
name: RestVersion
---
var response = logCurlRequest('GET', '/_api/version');

assert(response.code === 200);

logJsonResponse(response);
```

```curl
---
description: |-
  Return the version information with details
name: RestVersionDetails
---
var response = logCurlRequest('GET', '/_api/version?details=true');

assert(response.code === 200);

logJsonResponse(response);
```

{{< api-version >}}

```openapi
---
apiVersions: [v1]
---
paths:
  /_db/{database-name}/_api/version:
    get:
      operationId: getVersion
      description: |
        Returns the server name and version number.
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
        - name: details
          in: query
          required: false
          description: |
            If set to `true` and if the user account you authenticate with has
            `rw` access to the `_system` database, the response contains
            a `details` attribute with additional information about included
            components and their versions. The attribute names and internals of
            the `details` object may vary depending on platform and ArangoDB version.
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            is returned in all cases.
          content:
            application/json:
              schema:
                type: object
                required:
                  - server
                  - license
                  - version
                  - apiVersions
                  - deprecatedApiVersions
                  - requestedApiVersion
                properties:
                  server:
                    description: ''
                    type: string
                    const: arango
                  license:
                    description: |
                      Whether this build of ArangoDB includes the non-public
                      enterprise code. Reports `"enterprise"` for both the
                      Community Edition and Enterprise Edition if you use the
                      prepackaged binaries or official container images.
                    type: string
                    enum:
                      - community # Only custom builds
                      - enterprise
                  version:
                    description: |
                      The server version string in the format `major.minor.sub` (e.g. `3.12.11`).
                      The `major` and `minor` parts are numeric, and `sub` is a
                      number that may have a version suffix starting with
                      a hyphen minus (e.g. `3.11.14-5` or `4.0.0-devel`).
                    type: string
                  apiVersions:
                    description: |
                      The available versions of the HTTP API, newest first, in the
                      format `vMAJOR.MINOR-BRANCH`, e.g. `v1.0-3`. `MAJOR` is the
                      API version you can select with the `/_arango/v{MAJOR}`
                      prefix, `MINOR` is the minor version of this API version,
                      and `BRANCH` is the major version of the ArangoDB server.

                      Up to v3.12.15, the API versions are identified by the
                      major version only, e.g. `v0`.
                    type: array
                    minItems: 1
                    uniqueItems: true
                    items:
                      type: string
                    example: ["v1.0-3", "v0.0-3"]
                  deprecatedApiVersions:
                    description: |
                      The versions of the HTTP API that are still supported by
                      this ArangoDB server version but should no longer be used
                      because of their pending removal in the next major version,
                      in the same format as `apiVersions`.
                    type: array
                    uniqueItems: true
                    items:
                      type: string
                    example: [] # Currently no deprecated versions
                  requestedApiVersion:
                    description: |
                      The HTTP API version specified for this request via the
                      `/_arango/{api-version}` prefix, or the default API version
                      if not specified.
                    type: string
                    const: v1
                  details:
                    description: |
                      An object with additional details like compile flags,
                      dependency versions, and so on.

                      Only returned if the `details` query parameter is set to
                      `true` in the request.
                    type: object
                    required:
                      - architecture
                      - arm
                      - asan
                      - assertions
                      - avx
                      - avx2
                      - boost-version
                      - build-date
                      - compiler
                      - coverage
                      - cplusplus
                      - curl-version
                      - debug
                      - endianness
                      - failure-tests
                      - faiss
                      - fd-client-event-handler
                      - fd-setsize
                      - full-version-string
                      - icu-version
                      - ipo
                      - iresearch-version
                      - jemalloc
                      - license
                      - libunwind
                      - maintainer-mode
                      - memory-profiler
                      - ndebug
                      - openmp
                      - openssl-version-compile-time
                      - openssl-version-run-time
                      - pic
                      - pie
                      - platform
                      - reactor-type
                      - replication2-enabled
                      - rocksdb-version
                      - server-version
                      - "sizeof int"
                      - "sizeof long"
                      - "sizeof void*"
                      - sse42
                      - tsan
                      - unaligned-access
                      - v8-version
                      - vpack-version
                      - zlib-version
                      - mode
                      - role
                      - host
                    properties:
                      architecture:
                        description: |
                          The CPU architecture in terms of bitness.
                        type: string
                        const: 64bit
                      arm:
                        description: |
                          Whether the server binary has been compiled for an ARM CPU.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      asan:
                        description: |
                          Whether the server has been compiled with the
                          ASAN address sanitizer enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      assertions:
                        description: |
                          Whether the server has assertions compiled in
                          (only in development builds).
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      avx:
                        description: |
                          Whether the server binary has been compiled with
                          AVX instruction support.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      avx2:
                        description: |
                          Whether the server binary has been compiled with
                          AVX2 instruction support.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      boost-version:
                        description: |
                          Which version of the Boost library is used.
                        type: string
                      build-date:
                        description: |
                          The date when this binary was created.
                        type: string
                      build-id:
                        description: |
                          The Git commit hash this was compiled from.
                        type: string
                      build-repository:
                        description: |
                          Reference to the Git ID this was compiled from.
                        type: string
                      compiler:
                        description: |
                          The compiler that has been used.
                        type: string
                      coverage:
                        description: |
                          Whether this build has code coverage instrumentation.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      cplusplus:
                        description: |
                          The C++ standards version.
                        type: string
                      curl-version:
                        description: |
                          The linked cURL version, or `"none"` if not linked.
                        type: string
                      debug:
                        description: |
                          Whether this is a debug build, `"false"` for
                          production binaries.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      endianness:
                        description: |
                          The byte order of the system, detected at runtime.
                        type: string
                        const: little
                      enterprise-build-repository:
                        description: |
                          Reference to the enterprise Git ID this was compiled from.
                        type: string
                      enterprise-version:
                        description: |
                          Only present if this is a build that includes the
                          non-public enterprise code.
                        type: string
                        const: enterprise
                      failure-tests:
                        description: |
                          Whether the facility to invoke fatal errors is compiled
                          in, `"false"` for production binaries.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      faiss:
                        description: |
                          The FAISS library version, if linked.
                        type: string
                      fd-client-event-handler:
                        description: |
                          Which method is used to handle fd-sets, typically `poll`
                          on Linux.
                        type: string
                      fd-setsize:
                        description: |
                          If not `poll`, the fd setsize is valid for the maximum
                          number of file descriptors.
                        type: string
                      full-version-string:
                        description: |
                          The full version string including the build ID and
                          the versions of major dependencies.
                        type: string
                      icu-version:
                        description: |
                          The version of the bundled ICU library.
                        type: string
                      ipo:
                        description: |
                          Whether interprocedural optimization was enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      iresearch-version:
                        description: |
                          The ArangoSearch/IResearch library version.
                        type: string
                      jemalloc:
                        description: |
                          Whether the jemalloc memory allocator is used,
                          typically `"true"`
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      license:
                        description: |
                          Whether this build of ArangoDB includes the non-public
                          enterprise code. Reports `"enterprise"` for both the
                          Community Edition and Enterprise Edition if you use the
                          prepackaged binaries or official container images.
                        type: string
                        enum:
                          - community # Only custom builds
                          - enterprise
                      libunwind:
                        description: |
                          Whether libunwind is linked for stack unwinding.
                        type: string
                      maintainer-mode:
                        description: |
                          Whether the server has been compiled in maintainer mode,
                          `"false"` for production binaries.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      memory-profiler:
                        description: |
                          Whether the memory profiler is enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      ndebug:
                        description: |
                          Whether NDEBUG was defined for the build.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      openmp:
                        description: |
                          The OpenMP version used for parallelization.
                        type: string
                      openssl-version-compile-time:
                        description: |
                          The OpenSSL version at compile time.
                        type: string
                      openssl-version-run-time:
                        description: |
                          The OpenSSL version at run time.
                        type: string
                      optimization-flags:
                        description: |
                          The compiler optimization flags used for this build.
                        type: string
                      oskar-build-repository:
                        description: |
                          Reference to the Git ID of the build environment this was
                          compiled with.
                        type: string
                      pic:
                        description: |
                          The position-independent code setting.
                        type: string
                      pie:
                        description: |
                          The position-independent executable setting.
                        type: string
                      platform:
                        description: |
                          The operating system the server has been compiled for.
                        type: string
                        const: linux
                      reactor-type:
                        description: ''
                        type: string
                        const: epoll
                      replication2-enabled:
                        description: |
                          Whether replication2 is enabled.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      rocksdb-version:
                        description: |
                          The rocksdb version this release bundles.
                        type: string
                      server-version:
                        description: |
                          The ArangoDB release version.
                        type: string
                      sizeof int:
                        description: |
                          Number of bytes for integers.
                        type: string
                      sizeof long:
                        description: |
                          Number of bytes for long integers.
                        type: string
                      sizeof void*:
                        description: |
                          Number of bytes for void pointers.
                        type: string
                      sse42:
                        description: |
                          Whether the server binary has been compiled with
                          SSE 4.2 instruction support.
                        type: string
                      tsan:
                        description: |
                          Whether this was compiled with the thread sanitizer.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      unaligned-access:
                        description: |
                          Whether this system supports unaligned memory accesses.
                        type: string
                        enum: ["true", "false"] # Boolean as string!
                      v8-version:
                        description: |
                          The bundled V8 JavaScript engine version.
                        type: string
                      vpack-version:
                        description: |
                          The version of the used VelocyPack implementation.
                        type: string
                      zlib-version:
                        description: |
                          The version of the bundled zlib compression library.
                        type: string
                      role:
                        description: |
                          The server role.
                          - `"SINGLE"`: Standalone single server
                          - `"PRIMARY"`: DB-Server of a cluster
                          - `"COORDINATOR"`: Coordinator of a cluster
                          - `"AGENT"`: Part of the cluster's Agency
                        type: string
                        enum: [SINGLE, PRIMARY, COORDINATOR, AGENT]
                      host:
                        description: |
                          The host ID.
                        type: string
      tags:
        - Administration
```

**Examples**

```curl
---
description: |-
  Return the version information
name: RestVersionApiV1
---
var response = logCurlRequest('GET', '/_arango/v1/_api/version');

assert(response.code === 200);

logJsonResponse(response);
```

```curl
---
description: |-
  Return the version information with details
name: RestVersionDetailsApiV1
---
var response = logCurlRequest('GET', '/_arango/v1/_api/version?details=true');

assert(response.code === 200);

logJsonResponse(response);
```

{{< api-versions-end >}}

### Get the storage engine type

{{< api-versions "v0" "v1" >}}

{{< api-version >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/engine:
    get:
      operationId: getEngine
      description: |
        Returns the name of the storage engine the server is configured to use,
        the endianness of its on-disk key format, as well as the index types
        it supports.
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
            Successfully retrieved the storage engine information.
          content:
            application/json:
              schema:
                type: object
                required:
                  - name
                  - endianness
                  - supports
                properties:
                  name:
                    description: |
                      The name of the storage engine.
                    type: string
                    const: rocksdb
                  endianness:
                    description: |
                      The endianness of the key format the storage engine
                      uses on disk.
                    type: string
                    enum: [little, big]
                  supports:
                    description: |
                      An object describing what the storage engine supports.
                    type: object
                    required:
                      - indexes
                      - aliases
                    properties:
                      indexes:
                        description: |
                          A list of the index types you can use.
                          `vector` is only included if the
                          `--vector-index` startup option is enabled.
                        type: array
                        items:
                          type: string
                          enum:
                            - primary
                            - edge
                            - ttl
                            - persistent
                            - geo
                            - mdi
                            - mdi-prefixed
                            - inverted
                            - hash
                            - skiplist
                            - fulltext
                            - vector
                      aliases:
                        description: |
                          An object describing the alternative names you can
                          use for certain index types.
                        type: object
                        required:
                          - indexes
                        properties:
                          indexes:
                            description: |
                              The keys are the alternative index type names and
                              the values are the index types they refer to.
                            type: object
                            required:
                              - hash
                              - skiplist
                              - zkd
                            properties:
                              hash:
                                description: |
                                  The `hash` index type is an alias for `persistent`.
                                type: string
                                const: persistent
                              skiplist:
                                description: |
                                  The `skiplist` index type is an alias for `persistent`.
                                type: string
                                const: persistent
                              zkd:
                                description: |
                                  The `zkd` index type is an alias for `mdi`.
                                type: string
                                const: mdi
        '401':
          description: |
            The user account you authenticate with has the `none` access level
            for the specified database.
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
                    example: 401
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

**Examples**

```curl
---
description: |-
  Return the active storage engine:
name: RestEngine
---
var response = logCurlRequest('GET', '/_api/engine');

assert(response.code === 200);

logJsonResponse(response);
```

{{< api-version >}}

```openapi
---
apiVersions: [v1]
---
paths:
  /_db/{database-name}/_api/engine:
    get:
      operationId: getEngine
      description: |
        Returns the name of the storage engine the server is configured to use,
        the endianness of its on-disk key format, as well as the index types
        it supports.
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
            Successfully retrieved the storage engine information.
          content:
            application/json:
              schema:
                type: object
                required:
                  - name
                  - endianness
                  - supports
                properties:
                  name:
                    description: |
                      The name of the storage engine.
                    type: string
                    const: rocksdb
                  endianness:
                    description: |
                      The endianness of the key format the storage engine
                      uses on disk.
                    type: string
                    enum: [little, big]
                  supports:
                    description: |
                      An object describing what the storage engine supports.
                    type: object
                    required:
                      - indexes
                      - aliases
                    properties:
                      indexes:
                        description: |
                          A list of the index types you can use.
                          `vector` is only included if the
                          `--vector-index` startup option is enabled.
                        type: array
                        items:
                          type: string
                          enum:
                            - primary
                            - edge
                            - ttl
                            - persistent
                            - geo
                            - mdi
                            - mdi-prefixed
                            - inverted
                            - vector
                      aliases:
                        description: |
                          An object describing the alternative names you can
                          use for certain index types.
                        type: object
                        required:
                          - indexes
                        properties:
                          indexes:
                            description: |
                              The keys are the alternative index type names and
                              the values are the index types they refer to.
                            type: object
                            required:
                              - zkd
                            properties:
                              zkd:
                                description: |
                                  The `zkd` index type is an alias for `mdi`.
                                type: string
                                const: mdi
        '403':
          description: |
            The user account you authenticate with has `none` access to the
            specified database.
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
        - Administration
```

**Examples**

```curl
---
description: |-
  Return the active storage engine:
name: RestEngineApiV1
---
var response = logCurlRequest('GET', '/_arango/v1/_api/engine');

assert(response.code === 200);

logJsonResponse(response);
```

{{< api-versions-end >}}

### Get the storage engine statistics

```openapi
paths:
  /_db/{database-name}/_api/engine/stats:
    get:
      operationId: getEngineStats
      description: |
        Returns detailed statistics related to the RocksDB storage engine activity,
        including figures about data size, cache usage, individual column families, etc.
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
      responses:
        '200':
          description: |
            Successfully retrieved the storage engine statistics.
          content:
            application/json:
              schema:
                description: |
                  A plethora of information about RocksDB.
                type: object
        '401':
          description: |
            The user account you authenticate with has the `none` access level
            for the specified database (with API `v1`, you get an HTTP `403`
            error instead), the credentials are wrong, or the user
            account is inactive.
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
                    example: 401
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
            The `--server.harden` startup option is enabled but the user account
            you authenticated with lacks `rw` access to the `_system` database.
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
        - Administration
```

### Get the system time

```openapi
paths:
  /_db/{database-name}/_admin/time:
    get:
    # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      operationId: getTime
      description: |
        The call returns an object with the `time` attribute. This contains the
        current system time as a Unix timestamp with microsecond precision.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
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
            Time was returned successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - time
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
                  time:
                    description: |
                      The current system time as a Unix timestamp with microsecond precision of the server
                    type: number
      tags:
        - Administration
```

### Get server status information

{{< api-versions "v0" "v1" >}}

{{< api-version >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_admin/status:
    get:
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMonitoring
    # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE
      operationId: getStatus
      description: |
        Returns status information about the server.
      x-rbac-predefined-roles:
        - coredb-admin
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
      responses:
        '200':
          description: |
            Status information was returned successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - server
                  - license
                  - version
                  - mode
                  - operationMode
                  - foxxApi
                  - host
                  - pid
                  - serverInfo
                properties:
                  server:
                    description: ''
                    type: string
                    const: arango
                  license:
                    description: |
                      ArangoDB Edition, either `"community"` or `"enterprise"`.
                    type: string
                  version:
                    description: |
                      The server version as a string.
                    type: string
                  mode:
                    description: |
                      Either `"server"` or `"console"`. **Deprecated**
                    type: string
                  operationMode:
                    description: |
                      Either `"server"` or `"console"`. **Deprecated**
                    type: string
                  foxxApi:
                    description: |
                      Whether the Foxx API is enabled. **Deprecated**
                    type: boolean
                  host:
                    description: |
                      A host identifier defined by the `HOST` or `NODE_NAME` environment variable,
                      or a fallback value using a machine identifier or the cluster/Agency address.
                    type: string
                  hostname:
                    description: |
                      A hostname defined by the `HOSTNAME` environment variable.
                    type: string
                  pid:
                    description: |
                      The process ID of _arangod_.
                    type: number
                  serverInfo:
                    description: |
                      Information about the server status.
                    type: object
                    required:
                      - progress
                      - role
                      - writeOpsEnabled
                      - readOnly
                      - maintenance
                    properties:
                      progress:
                        description: |
                          Startup and recovery information.

                          You can check for changes to determine whether progress was made between two
                          calls, but you should not rely on specific values as they may change between
                          ArangoDB versions. The values are only expected to change during the startup and
                          shutdown, i.e. while `maintenance` is `true`.

                          You need to start _arangod_ with the `--server.early-connections` startup option
                          enabled to be able to query the endpoint during the startup process.
                          If authentication is enabled, then you need to use a [superuser JWT](authentication.md#jwt-superuser-tokens) for the
                          request because the user management is not available during the startup.
                        type: object
                        required:
                          - phase
                          - feature
                          - recoveryTick
                        properties:
                          phase:
                            description: |
                              Name of the lifecycle phase the instance is currently in. Normally one of
                              `"in prepare"`, `"in start"`, `"in wait"`, `"in shutdown"`, `"in stop"`,
                              or `"in unprepare"`.
                            type: string
                          feature:
                            description: |
                              Internal name of the feature that is currently being prepared, started,
                              stopped or unprepared.
                            type: string
                          recoveryTick:
                            description: |
                              Current recovery sequence number value, if the instance is currently recovering.
                              If the instance is already past the recovery, this attribute will contain the
                              last handled recovery sequence number.
                            type: number
                      role:
                        description: |
                          Either `"SINGLE"`, `"COORDINATOR"`, `"PRIMARY"` (DB-Server), or `"AGENT"`.
                        type: string
                      writeOpsEnabled:
                        description: |
                          Whether writes are enabled. **Deprecated**, use `readOnly` instead.
                        type: boolean
                      readOnly:
                        description: |
                          Whether writes are disabled.
                        type: boolean
                      maintenance:
                        description: |
                          Whether the maintenance mode is enabled.
                        type: boolean
                      persistedId:
                        description: |
                          The persisted ID, e. g. `"CRDN-e427b441-5087-4a9a-9983-2fb1682f3e2a"`.
                          *Cluster only* (Agents, Coordinators, and DB-Servers).
                        type: string
                      rebootId:
                        description: |
                          The reboot ID. Changes on every restart.
                          *Cluster only* (Agents, Coordinators, and DB-Servers).
                        type: number
                      state:
                        description: |
                          Either `"STARTUP"`, `"SERVING"`, or `"SHUTDOWN"`.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: string
                      address:
                        description: |
                          The address of the server, e.g. `tcp://[::1]:8530`.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: string
                      serverId:
                        description: |
                          The server ID, e.g. `"CRDN-e427b441-5087-4a9a-9983-2fb1682f3e2a"`.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: string
                  agency:
                    description: |
                      Information about the Agency.
                      *Cluster only* (Coordinators and DB-Servers).
                    type: object
                    required:
                      - agencyComm
                    properties:
                      agencyComm:
                        description: |
                          Information about the communication with the Agency.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: object
                        required:
                          - endpoints
                        properties:
                          endpoints:
                            description: |
                              A list of possible Agency endpoints.
                            type: array
                            items:
                              type: string
                  coordinator:
                    description: |
                      Information about the Coordinators.
                      *Cluster only* (Coordinators)
                    type: object
                    properties:
                      foxxmaster:
                        description: |
                          The server ID of the Coordinator that is the Foxx master.
                          **Deprecated**
                        type: string
                      isFoxxmaster:
                        description: |
                          Whether the queried Coordinator is the Foxx master.
                          **Deprecated**
                        type: boolean
                  agent:
                    description: |
                      Information about the Agents.
                      *Cluster only* (Agents)
                    type: object
                    required:
                      - id
                      - leaderId
                      - leading
                      - endpoint
                      - term
                    properties:
                      id:
                        description: |
                          Server ID of the queried Agent.
                        type: string
                      leaderId:
                        description: |
                          Server ID of the leading Agent.
                        type: string
                      leading:
                        description: |
                          Whether the queried Agent is the leader.
                        type: boolean
                      endpoint:
                        description: |
                          The endpoint of the queried Agent.
                        type: string
                      term:
                        description: |
                          The current term number.
                        type: number
      tags:
        - Administration
```

**Examples**

```curl
---
description: ''
name: RestAdminStatus
type: cluster
---
var url = "/_admin/status";
var response = logCurlRequest("GET", url);

assert(response.code === 200);

logJsonResponse(response);
```

{{< api-version >}}

```openapi
---
apiVersions: [v1]
---
paths:
  /_db/{database-name}/_admin/status:
    get:
    # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE
      operationId: getStatus
      description: |
        Returns status information about the server.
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
      responses:
        '200':
          description: |
            Status information was returned successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - server
                  - license
                  - version
                  - mode
                  - operationMode
                  - foxxApi
                  - host
                  - pid
                  - serverInfo
                properties:
                  server:
                    description: ''
                    type: string
                    const: arango
                  license:
                    description: |
                      ArangoDB Edition, either `"community"` or `"enterprise"`.
                    type: string
                  version:
                    description: |
                      The server version as a string.
                    type: string
                  host:
                    description: |
                      A host identifier defined by the `HOST` or `NODE_NAME` environment variable,
                      or a fallback value using a machine identifier or the cluster/Agency address.
                    type: string
                  hostname:
                    description: |
                      A hostname defined by the `HOSTNAME` environment variable.
                    type: string
                  pid:
                    description: |
                      The process ID of _arangod_.
                    type: number
                  serverInfo:
                    description: |
                      Information about the server status.
                    type: object
                    required:
                      - progress
                      - role
                      - writeOpsEnabled
                      - readOnly
                      - maintenance
                    properties:
                      progress:
                        description: |
                          Startup and recovery information.

                          You can check for changes to determine whether progress was made between two
                          calls, but you should not rely on specific values as they may change between
                          ArangoDB versions. The values are only expected to change during the startup and
                          shutdown, i.e. while `maintenance` is `true`.

                          You need to start _arangod_ with the `--server.early-connections` startup option
                          enabled to be able to query the endpoint during the startup process.
                          If authentication is enabled, then you need to use a [superuser JWT](authentication.md#jwt-superuser-tokens) for the
                          request because the user management is not available during the startup.
                        type: object
                        required:
                          - phase
                          - feature
                          - recoveryTick
                        properties:
                          phase:
                            description: |
                              Name of the lifecycle phase the instance is currently in. Normally one of
                              `"in prepare"`, `"in start"`, `"in wait"`, `"in shutdown"`, `"in stop"`,
                              or `"in unprepare"`.
                            type: string
                          feature:
                            description: |
                              Internal name of the feature that is currently being prepared, started,
                              stopped or unprepared.
                            type: string
                          recoveryTick:
                            description: |
                              Current recovery sequence number value, if the instance is currently recovering.
                              If the instance is already past the recovery, this attribute will contain the
                              last handled recovery sequence number.
                            type: number
                      role:
                        description: |
                          Either `"SINGLE"`, `"COORDINATOR"`, `"PRIMARY"` (DB-Server), or `"AGENT"`.
                        type: string
                      readOnly:
                        description: |
                          Whether writes are disabled.
                        type: boolean
                      maintenance:
                        description: |
                          Whether the maintenance mode is enabled.
                        type: boolean
                      persistedId:
                        description: |
                          The persisted ID, e. g. `"CRDN-e427b441-5087-4a9a-9983-2fb1682f3e2a"`.
                          *Cluster only* (Agents, Coordinators, and DB-Servers).
                        type: string
                      rebootId:
                        description: |
                          The reboot ID. Changes on every restart.
                          *Cluster only* (Agents, Coordinators, and DB-Servers).
                        type: number
                      state:
                        description: |
                          Either `"STARTUP"`, `"SERVING"`, or `"SHUTDOWN"`.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: string
                      address:
                        description: |
                          The address of the server, e.g. `tcp://[::1]:8530`.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: string
                      serverId:
                        description: |
                          The server ID, e.g. `"CRDN-e427b441-5087-4a9a-9983-2fb1682f3e2a"`.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: string
                  agency:
                    description: |
                      Information about the Agency.
                      *Cluster only* (Coordinators and DB-Servers).
                    type: object
                    required:
                      - agencyComm
                    properties:
                      agencyComm:
                        description: |
                          Information about the communication with the Agency.
                          *Cluster only* (Coordinators and DB-Servers).
                        type: object
                        required:
                          - endpoints
                        properties:
                          endpoints:
                            description: |
                              A list of possible Agency endpoints.
                            type: array
                            items:
                              type: string
                  agent:
                    description: |
                      Information about the Agents.
                      *Cluster only* (Agents)
                    type: object
                    required:
                      - id
                      - leaderId
                      - leading
                      - endpoint
                      - term
                    properties:
                      id:
                        description: |
                          Server ID of the queried Agent.
                        type: string
                      leaderId:
                        description: |
                          Server ID of the leading Agent.
                        type: string
                      leading:
                        description: |
                          Whether the queried Agent is the leader.
                        type: boolean
                      endpoint:
                        description: |
                          The endpoint of the queried Agent.
                        type: string
                      term:
                        description: |
                          The current term number.
                        type: number
      tags:
        - Administration
```

**Examples**

```curl
---
description: ''
name: RestAdminStatusApiV1
type: cluster
---
var url = "/_arango/v1/_admin/status";
var response = logCurlRequest("GET", url);

assert(response.code === 200);

logJsonResponse(response);
```

{{< api-versions-end >}}

### Return whether or not a server is available

```openapi
paths:
  /_admin/server/availability:
  # Independent of database
    get:
      operationId: getServerAvailability
      description: |
        Return availability information about a server.

        The response is a JSON object with an attribute "mode". The "mode" can either
        be "readonly", if the server is in read-only mode, or "default", if it is not.
        Please note that the JSON object with "mode" is only returned in case the server
        does not respond with HTTP response code 503.

        This is a public API so it does *not* require authentication. It is meant to be
        used only in the context of server monitoring.
      x-rbac-access: public
      responses:
        '200':
          description: |
            This API will return HTTP 200 in case the server is up and running and usable for
            arbitrary operations, is not set to read-only mode.
        '503':
          description: |
            HTTP 503 will be returned during startup and shutdown, and in case
            the server is set to read-only mode.

            In addition, HTTP 503 will be returned in case the fill grade of the scheduler
            queue exceeds the configured high-water mark (adjustable via startup option
            `--server.unavailability-queue-fill-grade`), which by default is set to 75 % of
            the maximum queue length.
      tags:
        - Administration
```

### Get the required database version (deprecated)

{{< tag "API v0 only" >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_admin/database/target-version:
    get:
      operationId: getDatabaseVersion
      deprecated: true
      description: |
        {{</* warning */>}}
        This endpoint is deprecated and should no longer be used.
        It is removed in ArangoDB v4.0. Use `GET /_api/version` instead.
        {{</* /warning */>}}

        Returns the database version that this server requires.
        The version is returned in the `version` attribute of the result.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:_system"
      responses:
        '200':
          description: |
            Is returned in all cases.
      tags:
        - Administration
```

### Get information about the deployment

```openapi
paths:
  /_db/_system/_admin/support-info:
    get:
      # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE (API v0 only, v1 only accepts GET)
      operationId: getSupportInfo
      description: |
        Retrieves deployment information for support purposes. The endpoint returns data
        about the ArangoDB version used, the host (operating system, server ID, CPU and
        storage capacity, current utilization, a few metrics) and the other servers in
        the deployment (in case of cluster deployments).

        As this API may reveal sensitive data about the deployment, it can only be
        accessed from inside the `_system` database. In addition, there is a policy
        control startup option `--server.support-info-api` that controls if and to whom
        the API is made available.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:_system"
        - action: db:AdminMonitoring
      responses:
        '200':
          description: ''
          content:
            application/json:
              schema:
                type: object
                required:
                  - date
                  - deployment
                properties:
                  date:
                    description: |
                      ISO 8601 datetime string of when the information was requested.
                    type: string
                  deployment:
                    description: |
                      An object with at least a `type` attribute, indicating the deployment mode.

                      In case of a `"single"` server, additional information is provided in the
                      top-level `host` attribute.

                      In case of a `"cluster"`, there is a `servers` object that contains a nested
                      object for each Coordinator and DB-Server, using the server ID as key. Each
                      object holds information about the ArangoDB instance as well as the host machine.
                      There are additional attributes for the number of `agents`, `coordinators`,
                      `dbServers`, and `shards`.
                    type: object
                  host:
                    description: |
                      An object that holds information about the ArangoDB instance as well as the
                      host machine. Only set in case of single servers.
                    type: object
        '404':
          description: |
            The support info API is turned off.
      tags:
        - Administration
```

**Examples**

```curl
---
description: |-
  Query support information from a single server
name: RestAdminSupportInfo
---
var url = "/_db/_system/_admin/support-info";
var response = logCurlRequest("GET", url);
assert(response.code === 200);
assert(response.parsedBody.host !== undefined);
logJsonResponse(response);
```

```curl
---
description: |-
  Query support information from a cluster
name: RestAdminSupportInfoCluster
type: cluster
---
var url = "/_db/_system/_admin/support-info";
var response = logCurlRequest("GET", url);
assert(response.code === 200);
assert(response.parsedBody.deployment.servers !== undefined);
logJsonResponse(response);
```

## Startup options

The permissions required to use the `/_admin/options` and `/_admin/options-description`
endpoints depend on the setting of the
[`--server.options-api` startup option](../../components/arangodb-server/options.md#--serveroptions-api).
The `/_admin/options-public` endpoint is always available to any user account
with at least `ro` access to a database and is not affected by that setting.

### Get the startup option configuration

```openapi
paths:
  /_db/_system/_admin/options:
    get:
      operationId: getEffectiveStartupOptions
      description: |
        Return the effective configuration of the queried _arangod_ instance as
        set by startup options on the command-line and via a configuration file.

        {{</* security */>}}
        This endpoint may reveal sensitive information about the deployment!
        {{</* /security */>}}

        The endpoint can only be accessed via the `_system` database. In addition, the
        [`--server.options-api` startup option](../../components/arangodb-server/options.md#--serveroptions-api)
        controls the required privileges to access the option endpoints and allows
        you to disable them entirely. The option can have the following values:
        - `disabled`: This endpoint is disabled.
        - `jwt`: This endpoint can only be accessed using a [superuser JWT](authentication.md#jwt-superuser-tokens) (default).
        - `admin`: This endpoint can only be accessed by user accounts with
          `rw` access to the `_system` database.
        - `public`: Every user account with at least `ro` access to the
          `_system` database can access this endpoint.
      x-rbac-predefined-roles: []
      responses:
        '200':
          description: |
            An object with startup option names as keys and their effective
            value as values. The values can be of different data types, typically
            numbers, strings, or arrays thereof.
          content:
            application/json:
              schema:
                type: object
        '401':
          description: |
            The user account you authenticate with has the `none` access level
            for the `_system` database (`--server.options-api` set to `public`)
            (with API `v1`, you get an HTTP `403` error instead),
            the credentials are wrong, or the user account is inactive.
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
                    example: 401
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
            You tried to authenticate with user credentials but a superuser JWT
            is required (`--server.options-api` set to `jwt`), the user account
            you authenticate with lacks `rw` access to the `_system` database
            (`--server.options-api` set to `admin`), or you tried to access the
            endpoint using a database other than `_system`.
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
        '405':
          description: |
            Returned if the HTTP method is not `GET`.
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
                    example: 405
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

### Get the available startup options

```openapi
paths:
  /_db/_system/_admin/options-description:
    get:
      operationId: getAvailableStartupOptions
      description: |
        Return the startup options available to configure the queried _arangod_
        instance, similar to the `--dump-options` startup option.

        The endpoint can only be accessed via the `_system` database. In addition, the
        [`--server.options-api` startup option](../../components/arangodb-server/options.md#--serveroptions-api)
        controls the required privileges to access the option endpoints and allows
        you to disable them entirely. The option can have the following values:
        - `disabled`: This endpoint is disabled.
        - `jwt`: This endpoint can only be accessed using a [superuser JWT](authentication.md#jwt-superuser-tokens) (default).
        - `admin`: This endpoint can only be accessed by user accounts with
          `rw` access to the `_system` database.
        - `public`: Every user account with at least `ro` access to the
          `_system` database can access this endpoint.
      x-rbac-predefined-roles: []
      responses:
        '200':
          description: |
            An object with startup option names as keys and sub-objects as values.
            The structure of each sub-object is as follows:
            - `section` (string): The part before the dot of a startup option
              (`--section.param`), or `""` if it is a general option that doesn't
              belong to a section
            - `description` (string): A succinct explanation of the startup option
            - `longDescription` (string, *optional*): Additional details about the
              startup option if available
            - `category` (string): Either `"option"` for regular options or `"command"`
              if using the option performs an action and then terminates the process
            - `hidden` (boolean): Whether the option is uncommon. If yes, then
              the `--help` command does not list it, but `--help-all` lists every
              startup option
            - `type` (string): the data type of the option, typically one of
              `"uint64"`, `"uint32"`, `"int64"`, `"int32"`, `"double"`, `"boolean"`,
              `"string"`, `"string..."`
            - `experimental` (boolean): Whether the option relates to a feature
              that is not ready for production yet
            - `obsolete` (boolean): Whether the option has been deprecated and
              no effect anymore
            - `enterpriseOnly` (boolean): Whether the option is implemented in
              the non-public enterprise code.
            - `requiresValue` (boolean): Whether the option can be specified
              without a value to enable it
            - `os` (array of strings): The operating systems the startup option
              is supported on, always `["linux"]`
            - `component` (array of strings): A list of server roles the startup
              option is available on. If it is supported by all cluster node types
              as well as the single server deployment mode, then the value is
              `["coordinator", "dbserver", "agent", "single"]`
            - `introducedIn` (array of strings\|null): A list of versions the
              startup option has been added in. Does not include later minor and
              major versions then the current version, and the information may
              get removed once all listed versions reach their end of life
            - `deprecatedIn` (array of strings\|null): A list of versions the
              startup option has been marked for deprecation in. It can still
              be used until fully removed. Does not include later minor and
              major versions then the current version, and the information may
              get removed once all listed versions reach their end of life
            - `values` (string, *optional*):
              A description of the possible values you can set
            - `default` (any, *optional*): The standard value if the option is not set
            - `dynamic` (boolean): Whether the default value is calculated based
              on the target host configuration, e.g. available memory
            - `required` (boolean): Whether the option must be specified
            - `base` (number, *optional*): the unit for a numeric option
            - `minValue` (number, *optional*): The minimum value for a numeric option
            - `maxValue` (number, *optional*): The maximum value for a numeric option
            - `minInclusive` (boolean, *optional*): Whether the minimum value is
              included in the allowed value range
            - `maxInclusive` (boolean, *optional*): Whether the maximum value is
              included in the allowed value range
          content:
            application/json:
              schema:
                type: object
        '401':
          description: |
            The credentials are wrong or the user account is inactive.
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
                    example: 401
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
            You tried to authenticate with user credentials but a superuser JWT
            is required, the user account you authenticate with lacks `rw` access
            to the `_system` database, or you tried to access the endpoint using
            a database other than `_system`.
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
        '405':
          description: |
            Returned if the HTTP method is not `GET`.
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
                    example: 405
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

### Get the public startup option configuration

```openapi
paths:
  /_db/{database-name}/_admin/options-public:
    get:
      operationId: getPublicStartupOptions
      description: |
        Return a small, curated subset of the configured server startup options
        that are safe to expose to any user account with at least `ro` access to
        the requested database.

        Administrative tools can use this endpoint to adapt their behavior to the server
        configuration. For example, they can show the valid range for `replicationFactor`
        when creating a collection, or respect `--database.extended-names` when
        validating names on the client-side.

        This endpoint is available regardless of the
        [`--server.options-api` startup option](../../components/arangodb-server/options.md#--serveroptions-api)
        setting, so that the Arango Contextual Data Platform web interface for
        instance can always access the public options.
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
            An object with public startup option names as keys and their
            effective values.
          content:
            application/json:
              schema:
                type: object
                required:
                  - database.extended-names
                  - cluster.min-replication-factor
                  - cluster.max-replication-factor
                  - cluster.max-number-of-shards
                  - cluster.api-jwt-policy
                  - server.session-timeout
                properties:
                  database.extended-names:
                    description: |
                      Whether the traditional or extended naming constraints
                      apply for collections, Views, etc.
                    type: boolean
                  cluster.min-replication-factor:
                    description: |
                      Minimum replication factor for collections.
                    type: integer
                  cluster.max-replication-factor:
                    description: |
                      Maximum replication factor for collections.
                    type: integer
                  cluster.max-number-of-shards:
                    description: |
                      Maximum number of shards per collection.
                    type: integer
                  cluster.api-jwt-policy:
                    description: |
                      The permissions required for accessing `/_admin/cluster/*` endpoints.
                    type: string
                  server.session-timeout:
                    description: |
                      The timeout for JWT session tokens in seconds.
                    type: number
        '401':
          description: |
            Authentication is enabled and the user account you authenticated with
            has the `none` access level for the specified database
            (with API `v1`, you get an HTTP `403` error instead), the
            credentials are wrong, or the user account is inactive.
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
                    example: 401
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
        '405':
          description: |
            Returned if the HTTP method is not `GET`.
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
                    example: 405
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

## Server mode

### Return whether or not a server is in read-only mode

```openapi
paths:
  /_db/{database-name}/_admin/server/mode:
    get:
      operationId: getServerMode
      description: |
        Return mode information about a server. The json response will contain
        a field `mode` with the value `readonly` or `default`. In a read-only server
        all write operations will fail with an error code of `1004` (_ERROR_READ_ONLY_).
        Creating or dropping of databases and collections will also fail with error code `11` (_ERROR_FORBIDDEN_).

        This API requires authentication.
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
            This API will return HTTP 200 if everything is ok
      tags:
        - Administration
```

### Set the server mode to read-only or default

```openapi
paths:
  /_db/{database-name}/_admin/server/mode:
    put:
      operationId: setServerMode
      description: |
        Update mode information about a server. The JSON response will contain
        a field `mode` with the value `readonly` or `default`. In a read-only server
        all write operations will fail with an error code of `1004` (_ERROR_READ_ONLY_).
        Creating or dropping of databases and collections will also fail with error
        code `11` (_ERROR_FORBIDDEN_).

        The user account you authenticate with needs `rw` access to the
        `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminMaintenance
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - mode
              properties:
                mode:
                  description: |
                    The mode of the server `readonly` or `default`.
                  type: string
      responses:
        '200':
          description: |
            This API will return HTTP 200 if everything is ok
        '401':
          description: |
            The request is not authenticated or the user account you
            authenticate with lacks `rw` access to the `_system` database.
      tags:
        - Administration
```

## License

The endpoints for license management allow you to view the current license
status and update the license of your ArangoDB Enterprise Edition deployment.

### Get information about the current license

```openapi
paths:
  /_db/{database-name}/_admin/license:
    get:
      operationId: getLicense
      description: |
        View the license information and status of the ArangoDB deployment.

        Can be called on single servers, Coordinators, and DB-Servers.

        In the Community Edition before v3.12.5, only `{"license":"none"}`
        is returned.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminLicense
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
      responses:
        '200':
          description: |
            Returns the license information.
          content:
            application/json:
              schema:
                type: object
                properties:
                  features:
                    description: |
                      The properties of the license.

                      This attribute is only present if an Enterprise Edition license is applied.
                    type: object
                    required:
                      - expires
                    properties:
                      expires:
                        description: |
                          The `expires` key lists the expiry date as Unix timestamp (seconds since
                          January 1st, 1970 UTC).
                        type: number
                        example: 1683173040
                  license:
                    description: |
                      The encrypted license key in Base64 encoding.

                      This attribute is only present if an Enterprise Edition license is applied
                      (or has a value of `"none"` in the Community Edition before v3.12.5).
                    type: string
                    example: V0h/W...wEDw==
                  hash:
                    description: |
                      The hash value of the license.

                      This attribute is only present if an Enterprise Edition license is applied.
                    type: string
                    example: 982db5...44f3
                  version:
                    description: |
                      The license version number.

                      This attribute is only present if an Enterprise Edition license is applied.
                    type: number
                    example: 1
                  status:
                    description: |
                      The `status` attribute allows you to confirm the state of the
                      applied license at a glance.

                      - `good`: The license is still valid for more than a week.
                      - `expiring`: The license is valid for less than a week.
                        This status is not applicable if you use license activation
                        (managed license, from v3.12.6 onward) rather than a license key,
                        in which case the transition is directly from `good` to
                        `read-only` when the activation expires.
                      - `read-only`: The license has expired. The instance is now
                        restricted to read-only mode.

                      This attribute is only present if an Enterprise Edition license is applied.
                    type: string
                    enum: [good, expiring, read-only]
                    example: good
                  upgrading:
                    description: |
                      Whether the server is performing a database upgrade.
                    type: boolean
                    example: false
                  diskUsage:
                    description: |
                      Information about the dataset size limit if you use the
                      Community Edition.
                      
                      This attribute is not present if an Enterprise Edition
                      license is applied.
                    type: object
                    required:
                      - bytesUsed
                      - bytesLimit
                      - limitReached
                      - secondsUntilReadOnly
                      - secondsUntilShutDown
                      - status
                    properties:
                      bytesUsed:
                        description: |
                          The determined dataset size of your deployment.
                        type: integer
                      bytesLimit:
                        description: |
                          The maximum dataset size for your Community Edition deployment.
                        type: integer
                      limitReached:
                        description: |
                          Whether the dataset size exceeds the limit.
                        type: boolean
                      secondsUntilReadOnly:
                        description: |
                          The time until read-only mode is entered if you are over the limit.
                        type: integer
                      secondsUntilShutDown:
                        description: |
                          The time until shutdown if you are over the limit.
                        type: integer
                      status:
                        description: |
                          The state of your Community Edition deployment with regard to
                          the dataset size limit at a glance.

                          - `good`: The dataset size of your deployment is below the 100 GiB limit.
                          - `limit-reached`: Your deployment exceeds the size limit and you have two days
                            to bring the deployment back below 100 GiB. Consider acquiring an
                            Enterprise Edition license to lift the limit.
                          - `read-only`: Your deployment is in read-only mode because it exceeded the
                            size limit for two days. All read operations to the instance keep functioning
                            for two more days. However, no data or data definition changes can be made.
                          - `shutdown`: The server shuts down after two days of read-only mode.
                        type: string
                        enum: [good, limit-reached, read-only, shutdown]
      tags:
        - Administration
```

**Examples**

```curl
---
description: ''
name: RestAdminLicenseGet
type: cluster
---
var url = "/_admin/license";
var response = logCurlRequest('GET', url);
assert(response.code === 200);
logJsonResponse(response);
```

### Set a new license

```openapi
paths:
  /_db/{database-name}/_admin/license:
    put:
      operationId: setLicense
      description: |
        Set a new license for an Enterprise Edition instance.
        Can be called on single servers, Coordinators, and DB-Servers.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminLicense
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
        - name: force
          in: query
          required: false
          description: |
            Whether to change the license even if it expires sooner than the current one.
          schema:
            type: boolean
            default: false
      requestBody:
        content:
          application/json:
            schema:
              description: |
                The request body has to contain the Base64-encoded license string wrapped in double quotes.
              type: string
              example: eyJncmFudCI6...(Base64-encoded license string)...
      responses:
        '201':
          description: |
            License successfully deployed.
          content:
            application/json:
              schema:
                type: object
                required:
                  - result
                properties:
                  result:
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
                        example: 201
        '400':
          description: |
            If the license expires earlier than the previously installed one,
            or if the supplied license string is invalid.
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
        '501':
          description: |
            If you try to apply a license using a custom build of the public source code.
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
                    example: 501
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

**Examples**

{{< comment >}}
Example not generated because it would require a valid license to demonstrate the API.
{{< /comment >}}

```bash
curl --header 'accept: application/json' --dump - --data '"eyJncmFudCI6...(Base64-encoded license string)..."' -X PUT http://localhost:8529/_admin/license
```

{{< details summary="Show output" >}}
```bash
HTTP/1.1 201 Created
content-type: application/json
cache-control: no-cache, no-store, must-revalidate, pre-check=0, post-check=0, max-age=0, s-maxage=0
connection: Keep-Alive
content-length: 37
content-security-policy: frame-ancestors 'self'; form-action 'self';
expires: 0
pragma: no-cache
server: ArangoDB
strict-transport-security: max-age=31536000 ; includeSubDomains
x-arango-queue-time-seconds: 0.000000
x-content-type-options: nosniff

{
  "result": {
    "error": false,
    "code": 201
  }
}
```
{{< /details >}}

### Get the deployment ID

{{< introduced-in "v3.12.6" >}}

```openapi
paths:
  /_db/{database-name}/_admin/deployment/id:
    get:
      operationId: getDeploymentId
      description: |
        Get the unique identifier of this ArangoDB deployment.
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
            The deployment ID has been retrieved successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                properties:
                  id:
                    description: |
                      The UUID that uniquely identifies the deployment.
                    type: string
                    format: uuid
        '401':
          description: |
            The user account you authenticate with has the `none` access level
            for the specified database (with API `v1`, you get an HTTP `403`
            error instead).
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
                    example: 401
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

**Examples**

{{< comment >}}
Example not generated because it the deployment ID would change on every run.
{{< /comment >}}

```bash
curl --header 'accept: application/json' --dump - http://localhost:8529/_admin/deployment/id
```

{{< details summary="Show output" >}}
```bash
HTTP/1.1 200 OK
X-Arango-Queue-Time-Seconds: 0.000000
Strict-Transport-Security: max-age=31536000 ; includeSubDomains
Expires: 0
Pragma: no-cache
Cache-Control: no-cache, no-store, must-revalidate, pre-check=0, post-check=0, max-age=0, s-maxage=0
Content-Security-Policy: frame-ancestors 'self'; form-action 'self';
X-Content-Type-Options: nosniff
Server: ArangoDB
Connection: Keep-Alive
Content-Type: application/json; charset=utf-8
Content-Length: 45

{"id":"6172616e-676f-4000-0000-9396df268f7f"}
```
{{< /details >}}

## Crash dump management

### List crash dumps

```openapi
paths:
  /_db/{database-name}/_admin/crashes:
    get:
      operationId: listCrashDumps
      x-introduced-in:
        - v3.12.8
      description: |
        Return the list of crash dump directory identifiers (UUIDs).

        When the server crashes, the crash handler writes diagnostic data into
        a per-crash directory under `<database-directory>/crashes/<uuid>/`.
        Each dump includes information such as recent API calls and AQL queries,
        a backtrace, and system information.

        The server keeps the most recent 10 crash dumps. Older ones are removed
        during startup.

        The user account you authenticate with needs `rw` access to the
        `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminCrashHandler
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returns a list of crash dump identifiers (UUIDs).
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - result
                properties:
                  error:
                    type: boolean
                    example: false
                  code:
                    type: integer
                    example: 200
                  result:
                    description: |
                      Array of crash dump identifiers (UUIDs).
                    type: array
                    items:
                      type: string
                      format: uuid
        '401':
          description: |
            Returned if authentication is enabled and the user account you
            authenticate with has the `none` access level for the specified
            database (with API `v1`, you get an HTTP `403` error instead),
            the credentials are wrong, or the user account is
            inactive.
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
                    example: 401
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
            Returned if authentication is enabled and the user account you
            authenticate with lacks `rw` access to the `_system` database.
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
        '503':
          description: |
            The crash handler feature is not ready or has been disabled via the
            [`--crash-handler.enable-dumps` startup option](../../components/arangodb-server/options.md#--crash-handlerenable-dumps).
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
                    example: 503
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

### Get a crash dump

```openapi
paths:
  /_db/{database-name}/_admin/crashes/{crashId}:
    get:
      operationId: getCrashDump
      x-introduced-in:
        - v3.12.8
      description: |
        Return the contents of a specific crash dump. The response includes all
        files from the crash directory (e.g. `backtrace.txt`, `system_info.txt`,
        `ApiRecording.json`, `AsyncRegistry.json`) as an object mapping filenames
        to their contents. Crash dumps are stored under
        `<database-directory>/crashes/<uuid>/`.

        The user account you authenticate with needs `rw` access to the
        `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminCrashHandler
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
        - name: crashId
          in: path
          required: true
          description: |
            The UUID of the crash dump directory.
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: |
            Returns the crash dump contents.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - result
                properties:
                  error:
                    type: boolean
                    example: false
                  code:
                    type: integer
                    example: 200
                  result:
                    type: object
                    required:
                      - crashId
                      - files
                    properties:
                      crashId:
                        description: |
                          The crash dump identifier (UUID).
                        type: string
                        format: uuid
                      files:
                        description: |
                          Object mapping file names to their contents (e.g.
                          `backtrace.txt`, `system_info.txt`, `ApiRecording.json`,
                          `Activities.json`, `AsyncRegistry.json`).
                        type: object
                        additionalProperties:
                          type: string
        '401':
          description: |
            Returned if authentication is enabled and the user account you
            authenticate with has the `none` access level for the specified
            database (with API `v1`, you get an HTTP `403` error instead),
            the credentials are wrong, or the user account is
            inactive.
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
                    example: 401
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
            Returned if authentication is enabled and the user account you
            authenticate with lacks `rw` access to the `_system` database.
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
        '404':
          description: |
            Returned if the crash dump folder based on the specified `crashId`
            cannot be found.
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
        '503':
          description: |
            The crash handler feature is not ready or has been disabled via the
            [`--crash-handler.enable-dumps` startup option](../../components/arangodb-server/options.md#--crash-handlerenable-dumps).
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
                    example: 503
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

### Delete a crash dump

```openapi
paths:
  /_db/{database-name}/_admin/crashes/{crashId}:
    delete:
      operationId: deleteCrashDump
      x-introduced-in:
        - v3.12.8
      description: |
        Delete a specific crash dump directory and its contents. Crash dumps are
        stored under `<database-directory>/crashes/<uuid>/`. The server keeps the
        most recent 10 crash dumps. Older ones are removed during startup.

        The user account you authenticate with needs `rw` access to the
        `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminCrashHandler
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
        - name: crashId
          in: path
          required: true
          description: |
            The UUID of the crash dump directory to delete.
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: |
            The crash dump was deleted successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - error
                  - code
                  - result
                properties:
                  error:
                    type: boolean
                    example: false
                  code:
                    type: integer
                    example: 200
                  result:
                    type: object
                    required:
                      - deleted
                      - crashId
                    properties:
                      deleted:
                        type: boolean
                        example: true
                      crashId:
                        type: string
                        format: uuid
        '401':
          description: |
            Returned if authentication is enabled and the user account you
            authenticate with has the `none` access level for the specified
            database (with API `v1`, you get an HTTP `403` error instead),
            the credentials are wrong, or the user account is
            inactive.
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
                    example: 401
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
            Returned if authentication is enabled and the user account you
            authenticate with lacks `rw` access to the `_system` database.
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
        '404':
          description: |
            Returned if the crash dump folder based on the specified `crashId`
            cannot be found.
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
        '503':
          description: |
            The crash handler feature is not ready or has been disabled via the
            [`--crash-handler.enable-dumps` startup option](../../components/arangodb-server/options.md#--crash-handlerenable-dumps).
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
                    example: 503
                  errorNum:
                    description: |
                      The ArangoDB error number for the error that occurred.
                    type: integer
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Administration
```

## Shutdown

### Start the shutdown sequence

```openapi
paths:
  /_db/{database-name}/_admin/shutdown:
    delete:
      operationId: startShutdown
      description: |
        This call initiates a clean shutdown sequence.

        The user account you authenticate with needs `rw` access to the
        `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminShutdown
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
        - name: soft
          in: query
          required: false
          description: |
            If set to `true`, this initiates a soft shutdown. This is only available
            on Coordinators. When issued, the Coordinator tracks a number of ongoing
            operations, waits until all have finished, and then shuts itself down
            normally. It will still accept new operations.

            This feature can be used to make restart operations of Coordinators less
            intrusive for clients. It is designed for setups with a load balancer in front
            of Coordinators. Remove the designated Coordinator from the load balancer before
            issuing the soft-shutdown. The remaining Coordinators will internally forward
            requests that need to be handled by the designated Coordinator. All other
            requests will be handled by the remaining Coordinators, reducing the designated
            Coordinator's load.

            The following types of operations are tracked:

             - AQL cursors (in particular streaming cursors)
             - Transactions (in particular stream transactions)
             - Ongoing asynchronous requests (using the `x-arango-async: store` HTTP header)
             - Finished asynchronous requests, whose result has not yet been
               collected
             - Queued low priority requests (most normal requests)
             - Ongoing low priority requests
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            is returned in all cases, `OK` will be returned in the result buffer on success.
      tags:
        - Administration
```

### Query the soft shutdown progress

```openapi
paths:
  /_db/{database-name}/_admin/shutdown:
    get:
      operationId: getShutdownProgress
      description: |
        This call reports progress about a soft Coordinator shutdown (see
        documentation of `DELETE /_admin/shutdown?soft=true`).
        In this case, the following types of operations are tracked:

         - AQL cursors (in particular streaming cursors)
         - Transactions (in particular stream transactions)
         - Ongoing asynchronous requests (using the `x-arango-async: store` HTTP header)
         - Finished asynchronous requests, whose result has not yet been
           collected
         - Queued low priority requests (most normal requests)
         - Ongoing low priority requests

        This API is only available on Coordinators.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminShutdown
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
      responses:
        '200':
          description: |
            The response indicates the fact that a soft shutdown is ongoing and the
            number of active operations of the various types. Once all numbers have gone
            to 0, the flag `allClear` is set and the Coordinator shuts down automatically.
          content:
            application/json:
              schema:
                type: object
                required:
                  - softShutdownOngoing
                  - AQLcursors
                  - transactions
                  - pendingJobs
                  - doneJobs
                  - lowPrioOngoingRequests
                  - lowPrioQueuedRequests
                  - allClear
                properties:
                  softShutdownOngoing:
                    description: |
                      Whether a soft shutdown of the Coordinator is in progress.
                    type: boolean
                  AQLcursors:
                    description: |
                      Number of AQL cursors that are still active.
                    type: number
                  transactions:
                    description: |
                      Number of ongoing transactions.
                    type: number
                  pendingJobs:
                    description: |
                      Number of ongoing asynchronous requests.
                    type: number
                  doneJobs:
                    description: |
                      Number of finished asynchronous requests, whose result has not yet been collected.
                    type: number
                  lowPrioOngoingRequests:
                    description: |
                      Number of queued low priority requests.
                    type: number
                  lowPrioQueuedRequests:
                    description: |
                      Number of ongoing low priority requests.
                    type: number
                  allClear:
                    description: |
                      Whether all active operations finished.
                    type: boolean
      tags:
        - Administration
```

## Miscellaneous actions

### Compact all databases

```openapi
paths:
  /_admin/compact:
  # Independent of database (a superuser JWT grants access to all databases that exist)
    put:
      operationId: compactAllDatabases
      description: |
        {{</* warning */>}}
        This command can cause a full rewrite of all data in all databases, which may
        take very long for large databases. It should thus only be used with care and
        only when additional I/O load can be tolerated for a prolonged time.
        {{</* /warning */>}}

        This endpoint can be used to reclaim disk space after substantial data
        deletions have taken place, by compacting the entire database system data.

        This endpoint requires a [superuser JWT](authentication.md#jwt-superuser-tokens).
        User accounts, including `root`, are not sufficient.
      x-rbac-predefined-roles: []
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                changeLevel:
                  description: |
                    whether or not compacted data should be moved to the minimum possible level.
                  type: boolean
                  default: false
                compactBottomMostLevel:
                  description: |
                    Whether or not to compact the bottommost level of data.
                  type: boolean
                  default: false
      responses:
        '200':
          description: |
            Compaction started successfully
        '401':
          description: |
            The request is not authenticated with a superuser JWT.
      tags:
        - Administration
```

**Examples**

```curl
---
description: ''
name: RestAdminCompact
---
var response = logCurlRequest('PUT', '/_admin/compact', '');

assert(response.code === 200);

logJsonResponse(response);
```

### Reload the routing table

{{< tag "API v0 only" >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_admin/routing/reload:
    post:
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
    # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE
      operationId: reloadRouting
      deprecated: true
      description: |
        {{</* warning */>}}
        The Action and Foxx microservice features, including this endpoint for
        route reloading, are deprecated and removed in ArangoDB v4.0.
        {{</* /warning */>}}

        Reloads the routing information from the `_routing` system collection if it
        exists, and makes Foxx rebuild its local routing table on the next request.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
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
            The routing information has been reloaded successfully.
      tags:
        - Administration
```

### Echo a request

{{< tag "API v0 only" >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_admin/echo:
    post:
      operationId: echoRequest
      deprecated: true
      description: |
        {{</* warning */>}}
        The Action feature, including this debug endpoint, is deprecated and
        removed in ArangoDB v4.0.
        {{</* /warning */>}}

        The call returns an object with the servers request information
      requestBody:
        content:
          application/octet-stream:
            schema:
              description: |
                The request body can be of any type and is simply forwarded.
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
            Echo was returned successfully.
          content:
            application/json:
              schema:
                type: object
                required:
                  - authorized
                  - user
                  - isAdminUser
                  - database
                  - url
                  - protocol
                  - portType
                  - server
                  - client
                  - internals
                  - prefix
                  - headers
                  - requestType
                  - requestBody
                  - rawRequestBody
                  - parameters
                  - cookies
                  - suffix
                  - rawSuffix
                  - path
                properties:
                  authorized:
                    description: |
                      Whether the session is authorized
                    type: boolean
                  user:
                    description: |
                      The name of the current user that sent this request
                    type: string
                  isAdminUser:
                    description: |
                      Whether the current user is an administrator
                    type: boolean
                  database:
                    description: |
                      The name of the database this request was executed on
                    type: string
                  url:
                    description: |
                      The raw request URL
                    type: string
                  protocol:
                    description: |
                      The transport protocol, one of `"http"`, `"https"`
                    type: string
                  portType:
                    description: |
                      The type of the socket, one of `"tcp/ip"`, `"unix"`, `"unknown"`
                    type: string
                  server:
                    description: |
                      Attributes of the server connection
                    type: object
                    required:
                      - address
                      - port
                      - endpoint
                    properties:
                      address:
                        description: |
                          The bind address of the endpoint this request was sent to
                        type: string
                      port:
                        description: |
                          The port this request was sent to
                        type: integer
                      endpoint:
                        description: |
                          The endpoint this request was sent to
                        type: string
                  client:
                    description: |
                      Attributes of the client connection
                    type: object
                    required:
                      - address
                      - port
                      - id
                    properties:
                      address:
                        description: |
                          The IP address of the client
                        type: integer
                      port:
                        description: |
                          The port of the TCP connection on the client-side
                        type: integer
                      id:
                        description: |
                          A server generated ID
                        type: string
                  internals:
                    description: |
                      Contents of the server internals struct
                    type: object
                  prefix:
                    description: |
                      The prefix of the database
                    type: object
                  headers:
                    description: |
                      The list of the HTTP headers you sent
                    type: object
                  requestType:
                    description: |
                      The HTTP method that was used for the request (`"POST"`). The endpoint can be
                      queried using other verbs, too (`"GET"`, `"PUT"`, `"PATCH"`, `"DELETE"`).
                    type: string
                  requestBody:
                    description: |
                      Stringified version of the request body you sent
                    type: string
                  rawRequestBody:
                    description: |
                      The sent payload as a JSON-encoded Buffer object
                    type: object
                  parameters:
                    description: |
                      An object containing the query parameters
                    type: object
                  cookies:
                    description: |
                      A list of the cookies you sent
                    type: object
                  suffix:
                    description: |
                      A list of the decoded URL path suffixes. You can query the endpoint with
                      arbitrary suffixes, e.g. `/_admin/echo/foo/123`
                    type: array
                    items:
                      type: string
                  rawSuffix:
                    description: |
                      A list of the percent-encoded URL path suffixes
                    type: array
                    items:
                      type: string
                  path:
                    description: |
                      The relative path of this request (decoded, excluding `/_admin/echo`)
                    type: string
      tags:
        - Administration
```

### Execute a script

{{< tag "API v0 only" >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_admin/execute:
    post:
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
    # Technically accepts all of the following methods: HEAD, GET, POST, PATCH, PUT, DELETE
      operationId: executeCode
      deprecated: true
      description: |
        {{</* warning */>}}
        The `/_admin/execute` endpoint is deprecated and removed in ArangoDB v4.0.
        {{</* /warning */>}}

        Executes the JavaScript code in the body on the server as the body
        of a function with no arguments. If you have a `return` statement
        then the return value you produce will be returned as content type
        `application/json`. If the parameter `returnAsJSON` is set to
        `true`, the result will be a JSON object describing the return value
        directly, otherwise a string produced by JSON.stringify will be
        returned.

        Note that this API endpoint is available if the server has been
        started with the `--javascript.allow-admin-execute` startup options
        enabled.

        The default value of this option is `false`, which disables the execution of
        user-defined code and disables this API endpoint entirely.
        This is also the recommended setting for production.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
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
          text/javascript:
            schema:
              description: |
                The request body is the JavaScript code to be executed.
      responses:
        '200':
          description: |
            is returned when everything went well, or if a timeout occurred. In the
            latter case a body of type application/json indicating the timeout
            is returned. depending on `returnAsJSON` this is a json object or a plain string.
        '403':
          description: |
            is returned if ArangoDB is not running in cluster mode.
        '404':
          description: |
            is returned if ArangoDB was not compiled for cluster operation.
      tags:
        - Administration
```

## Endpoints

{{< warning >}}
The `/_api/endpoint` endpoint is deprecated. For cluster deployments, you can
use `/_api/cluster/endpoints` instead to find all current Coordinator endpoints.
See [Cluster](cluster.md#endpoints).
{{< /warning >}}

An ArangoDB server can listen for incoming requests on multiple _endpoints_.

The endpoints are normally specified either in the _arangod_ configuration
file or on the command-line, using the `--server.endpoint` startup option.
The default endpoint for ArangoDB is `http://127.0.0.1:8529` (IPv4 localhost on
port 8529 over the HTTP protocol).

Note that all endpoint management operations can only be accessed via
the default `_system` database and none of the other databases.

### List the endpoints of a single server (deprecated)

{{< tag "API v0 only" >}}

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/_system/_api/endpoint:
    get:
      operationId: listEndpoints
      deprecated: true
      description: |
        {{</* warning */>}}
        This endpoint should no longer be used.
        It is considered as deprecated from version 3.4.0 on.
        {{</* /warning */>}}

        Returns an array of all configured endpoints the server is listening on.

        The result is a JSON array of JSON objects, each with `"entrypoint"` as
        the only attribute, and with the value being a string describing the
        endpoint.

        {{</* info */>}}
        Retrieving the array of all endpoints is allowed in the system database
        only. Calling this action in any other database will make the server return
        an error.
        {{</* /info */>}}
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:_system"
      responses:
        '200':
          description: |
            is returned when the array of endpoints can be determined successfully.
        '400':
          description: |
            is returned if the action is not carried out in the system database.
        '405':
          description: |
            The server will respond with *HTTP 405* if an unsupported HTTP method is used.
      tags:
        - Administration
```

**Examples**

```curl
---
description: ''
name: RestEndpointGet
---
var url = "/_db/_system/_api/endpoint";
var response = logCurlRequest('GET', url);
assert(response.code === 200);
logJsonResponse(response);
```
