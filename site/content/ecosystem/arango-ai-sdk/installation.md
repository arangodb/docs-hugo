---
title: Install the Arango AI SDK
menuTitle: Installation
weight: 5
description: >-
  Requirements for the Arango AI SDK and how to install it from PyPI
---
{{< tag "Experimental" >}}

## Requirements

- **Python 3.12 or newer.** The package declares support for Python 3.12 and
  3.13.
- **An Arango Contextual Data Platform deployment with the Agentic AI Suite**,
  reachable from wherever your code runs. See the
  [AutoGraph prerequisites](../../contextual-data-platform/autograph/reference/_index.md#prerequisites)
  for the platform and ArangoDB versions AutoGraph needs.
- **A username and password** for an account that can access the database you
  want to work in. The SDK signs in with these; it does not take a token.
- **An API key for a model provider**, for example OpenAI, for the chat and
  embedding models AutoGraph uses.

## Install the package

The SDK is open source under the Apache License 2.0 and available on
[PyPI](https://pypi.org/project/arango-ai-sdk/). Install it with pip:

```bash
pip install arango-ai-sdk
```

If you manage your project with [uv](https://docs.astral.sh/uv/), add the SDK as
a dependency instead:

```bash
uv add arango-ai-sdk
```

If pip reports an `externally-managed-environment` error, install the SDK in a
[virtual environment](https://docs.python.org/3/library/venv.html).

## Verify the installation

```python
import arango_ai_sdk

print(arango_ai_sdk.__version__)
```

## Upgrade the package

To upgrade to the latest version with pip, run the following command:

```bash
pip install --upgrade arango-ai-sdk
```

In a uv project, run `uv add --upgrade-package arango-ai-sdk arango-ai-sdk`
instead. See the
[changelog](https://github.com/arangoml/arango-ai-sdk/blob/main/CHANGELOG.md)
for what changed between versions.

## Next step

Continue with [Getting started](getting-started.md) to build your first project.
