---
title: Supported LLM providers and models
menuTitle: LLM Providers and Models
group: Build
weight: 130
description: >-
  Which LLM providers and models the AI services of the Arango Contextual Data
  Platform support, how OpenAI-compatible endpoints are reached, and where each
  service is configured
---
{{< tag "Agentic AI Suite" >}}

The AI services of the Arango Contextual Data Platform work with
OpenAI-compatible APIs. The recommended setup is the `openai` provider with the
OpenAI models listed below: that is the combination ArangoDB tests, and other
endpoints can differ in behavior such as latency.

## Supported models

A model is listed as supported only if it works seamlessly across
the Importer, AutoRAG, and AutoGraph services. Individual services may also
work with additional models. For the full list available to a specific
service, see that service's own documentation (for example,
[AutoGraph LLM Configuration](../autograph/llm-configuration.md#supported-models)).

{{% llm-models %}}

## Using other OpenAI-compatible endpoints

You can still use any other OpenAI-compatible endpoint (OpenRouter, Google
Gemini, Anthropic, Azure, or a corporate LLM) and run a model that is not on the
list. Models beyond the ones listed above are outside ArangoDB's testing, so
validate them in your own environment.

### Endpoint requirements

"OpenAI-compatible" here has a specific meaning: the services talk to providers
through the OpenAI Chat Completions client, so an endpoint must implement the
`/v1/chat/completions` contract that client expects (and `/v1/embeddings` for
embedding models). An endpoint that exposes only a different API surface is not
supported, even if it is marketed as OpenAI-compatible. Some newer OpenAI models
require the Responses API (`/v1/responses`) instead; the Importer and AutoGraph
detect this and fall back automatically.

### Which provider to select

- **Importer, AutoGraph, and AutoRAG**: Use the `custom` provider for these
  endpoints: it is the intended way to point a service at an OpenAI-compatible
  endpoint that is not the OpenAI API itself, and you should always set
  `chat_api_url` / `embedding_api_url` explicitly with it. In these three
  services, pointing the `openai` provider at a non-OpenAI URL is **not
  supported**.
- **AQLizer**: Takes a provider ID such as `openai` or `anthropic` and reaches
  other OpenAI-compatible endpoints through `chat_api_url`, see
  [AQLizer language model](../aqlizer/_index.md#language-model).

## AI services with self-hosted models

The AI services of the Arango Contextual Data Platform connect to (large)
language models and embedding models through a common integration path: the
OpenAI-compatible API. This covers hosted providers such as OpenAI, OpenRouter,
Azure OpenAI, Google Gemini and Anthropic, and it equally covers models you run
in your own infrastructure.

Any self-hosted inference server that exposes the OpenAI-compatible
`/v1/chat/completions` endpoint (and `/v1/embeddings` for embedding models) can
be connected by selecting the `custom` provider. To mention a few examples:
vLLM, Ollama, NVIDIA Triton Inference Server (“Triton”) with its
OpenAI-compatible frontend and NVIDIA Dynamo. This lets you choose the inference
server, models and hardware that fit your environment, without packaging models
in an Arango-specific format.

For a hands-on introduction, follow the tutorial
[Build and query a Context Graph with self-hosted LLMs](self-hosted-llms.md).

Arango tests the platform against the OpenAI models listed on this page. Other
providers and self-hosted servers use the same interface but are outside
Arango's test coverage, so we recommend validating your chosen model and server
in your own environment before production use.

Our platform has standardized on the OpenAI-compatible API as its common
interface for model access. The managed inference host offered in earlier
releases was built on Triton's native inference API rather than this interface,
and it is not part of current releases. Documentation for earlier releases
continues to describe the platform as it was at that time.

Starting with v4.3.0, the Arango Contextual Data Platform does not include, install,
host or operate Triton. Customers who choose to use Triton must deploy and
operate it in their environment under the license terms applicable to the version
they use, and may connect it to the Arango Platform through its
OpenAI-compatible endpoint as a self-hosted inference server in a configuration
supported by the Documentation. Triton is a third-party component that Arango
does not provide, support, warrant, or indemnify, and it is excluded from
Arango's service levels and support obligations.

Arango is evaluating a built-in, self-managed model hosting option that follows
the OpenAI-compatible design and open industry standards. There is no delivery
date yet.

## Where each service is configured

The provider and model are set per service, because their parameters differ:

- [AutoGraph service](../autograph/llm-configuration.md)
- [Importer](../autograph/importer/llm-configuration.md)
- [AutoRAG](../autorag/llm-configuration.md)
- [AQLizer](../aqlizer/_index.md#language-model)
- [Natural Language to AQL](../natural-language-to-aql/setup.md) (deprecated)
- [Ada](../ada/llm-configuration.md)

API keys are stored once in the [Secrets Manager](../secrets-manager.md) and
selected in each service's configuration.
