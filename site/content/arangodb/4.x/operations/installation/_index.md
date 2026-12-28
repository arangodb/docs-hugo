---
title: Installation
menuTitle: Installation
weight: 210
description: >-
  You can install ArangoDB on Linux by downloading and running the official
  packages, as well as run ArangoDB in containers on multiple operating systems
keywords:
  - download
  - system requirements
  - supported platforms
---
To install ArangoDB on Linux, as a first step, please download a package from
the official [Download](https://arango.ai/downloads/) page of the ArangoDB
website.

The packages are generic `tar.gz` archives for the x86-64 and ARM64
architectures. There are separate packages for the server and for the
[client tools](../../components/tools/_index.md).

{{< tip >}}
You can also use the official Docker images (`arangodb/core` for the server and
`arangodb/client-tools` for the client tools) to run ArangoDB in containers on
Linux, macOS, and Windows. For more information, see the [Docker](docker.md) section.
{{< /tip >}}

If you prefer to compile ArangoDB from source, please refer to the
[Contributing guidelines](https://github.com/arangodb/arangodb/blob/devel/CONTRIBUTING.md).

For detailed information on how to deploy ArangoDB, once it has been installed,
please refer to the [Deploy](../../deploy/_index.md) chapter.

## Supported platforms and architectures

ArangoDB requires systems with **Little Endian** byte order.

You can run ArangoDB on Linux directly (bare metal) or in containers.

Starting with version 3.12, ArangoDB packages for Windows and macOS are not provided
anymore. You can use the official [Docker images](docker.md) instead.

{{< warning >}}
Running production environments with Windows or macOS as the host
operating system is not supported.
{{< /warning >}}

### Linux

You can run ArangoDB on Linux, including production environments, on the
x86-64 and ARM architectures.

- **x86-64**: The processor(s) must support the **x86-64** / **AMD64** architecture
  with the following instruction set extensions:
  - **SSE 4.2**
  - **AVX**
  - **AVX2**
  - **BMI1**
  - **BMI2**
  - **FMA3**
  - **ABM**
  - **PCLMUL**
  - **CX16**
  - **F16C**
  - **MOVBE**

  That is, CPU microarchitectures Intel Haswell (2013) or better,
  AMD Excavator (2015) or better, etc.

- **ARM**: The processor(s) must be 64-bit ARM chips (**AArch64**). The minimum
  requirement is **ARMv8.2-A** with the following:
  - **NEON** (SIMD extension)
  - **FP16**
  - **LSE** (Large System Extensions)
  - **Crypto** extension
  - ARMv8.3 **RCPC**
  - ARMv8.4 **dot product** (SDOT/UDOT)
  
  That is, CPUs like AWS Graviton2 with ARM Neoverse N1 cores.

The official Linux release executables of ArangoDB require the operating system
to use a page size of **4096 bytes** or less.

{{< tip >}}
[Arango Managed Platform (AMP)](https://dashboard.arangodb.cloud/home)
is a fully-managed service and requires no installation. It's the easiest way
to run ArangoDB in the cloud.
{{< /tip >}}
