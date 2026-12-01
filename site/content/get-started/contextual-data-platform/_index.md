---
title: Get started with the Contextual Data Platform
menuTitle: Arango Contextual Data Platform
weight: 10
description: >-
  Install the Arango Contextual Data Platform, turn your documents into a
  Context Graph with AutoGraph, and ask questions about them in natural language
---
The [Arango Contextual Data Platform](../../contextual-data-platform/_index.md)
turns your documents into a Context Graph that AI agents and applications can
query. AutoGraph builds the graph from your content, and AutoRAG answers
natural-language questions from it, citing the entities, relationships, and
sources behind each answer.

To try it out, use the
[Arango Developer Edition](https://arango.ai/arango-developer-edition/). It is
free for non-production use and meant for developers who want to evaluate the
data platform. You can run it in two ways:

- **Cloud (AMP)**: Arango runs a deployment for you in the Arango Managed
  Platform (AMP), its managed cloud service. You sign up in the browser and do
  not need to install anything except the Python SDK.
- **On-premises**: You install the data platform on your own machine or
  Kubernetes cluster with an installation script.

{{< comment >}}
TODO(DOC-952): Add a plain-language FAQ on what counts as non-production use
once DevRel and Legal have agreed on the wording.
{{< /comment >}}

Start with two hands-on tutorials. They take you from nothing to a working
Context Graph:

1. [Tutorial 1: Install and try it out](quickstart/_index.md): get the data
   platform in the cloud or install it yourself, install the Arango AI SDK,
   then build a small graph from three short texts and ask questions about it. If something does not work as expected,
   see [Troubleshooting](quickstart/troubleshooting.md).
2. [Tutorial 2: From documents to answers](build-with-autograph.md): upload a
   larger set of example documents, adjust the settings, and pick the best
   search method for each kind of question.
