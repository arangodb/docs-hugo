---
title: Natural Language to AQL
menuTitle: Natural Language to AQL
group: Query & explore
weight: 230
description: >-
  The deprecated Natural Language to AQL service, the previous version of the
  AQLizer, translates plain language into AQL queries using generative AI
keywords:
  - text to AQL
  - text to SQL
  - text2aql
  - natural language query
---
{{< tag "Agentic AI Suite" "Beta" >}}

{{< warning >}}
Natural Language to AQL was the previous version of the AQLizer and is deprecated
in favor of the new [AQLizer](../aqlizer/_index.md). Use the AQLizer to
generate and optimize AQL queries.
{{< /warning >}}

{{< embed-svg "AQLizer-Flow" "Natural Language to AQL flow." >}}

## Introduction

Natural Language to AQL (txt2aql) is a service of the Arango Contextual Data Platform
that lets you interact with your ArangoDB database using plain language. You can describe
what you want to find or do, and the service automatically translates your request into
AQL (ArangoDB Query Language), executes the query, and returns results in your preferred
format.

Instead of writing complex queries by hand, you can ask questions or give instructions
like the following:

- "List all distinct surnames in the database sorted in descending order"
- "How many persons are there with the surname 'Stark'?"
- "Find the parents of 'Arya Stark'"

## How it works

The Natural Language to AQL service uses a Large Language Model (LLM) to interpret
natural language input and generate corresponding AQL queries. The workflow is as follows:

1. You provide your question or instruction in plain language.
2. The service reads your database schema to understand the available data structure.
3. The LLM translates your input into an AQL query tailored to your schema.
4. The generated AQL is executed against your ArangoDB database.
5. Results are returned in your chosen format: natural language explanation, the AQL
   query itself, or raw JSON data.

### Schema-aware, data-private

The service is schema-aware: it inspects your graphs, collections, and indexes,
and also samples a small number of documents to understand the document
structure. It rechecks the schema after 15 minutes. This lets the service
generate queries that are accurate and efficient. The LLM
acts purely as a translator. It receives the schema metadata, not your actual
data. Your raw data never leaves ArangoDB; only the resulting AQL query is sent
to the database for execution.

## Capabilities

The service offers two main capabilities:

**Natural language to AQL**\
Converts plain language questions into executable AQL queries and runs them against
your database. Returns results in natural language, AQL, or JSON format. This is the
primary capability for querying your data without knowing AQL.

**General text processing**\
Ask general questions and get LLM-powered responses without querying your database.
Useful for general knowledge questions, text analysis, and AQL-related explanations.

## Key features

- **Natural language to AQL translation**: Describe your data needs in plain language
  and get executable AQL queries.
- **Schema-aware query generation**: Uses your actual database schema to produce
  accurate, immediately usable queries.
- **Flexible output formats**: Receive results as a natural language explanation,
  the AQL query, or raw JSON — individually or combined.
- **Streaming responses**: Get results incrementally as they are generated, for a
  faster, more interactive experience.
- **Multiple LLM provider support**: Use OpenAI, OpenRouter, or any OpenAI-compatible
  endpoint, including self-hosted models.
- **Secrets Manager integration**: Reference API keys stored in the Contextual Data
  Platform [Secrets Manager](../secrets-manager.md) instead of
  embedding them directly in configuration.

## How to access

### Web interface

The web interface no longer offers Natural Language to AQL. To generate queries
in the Query Editor, use the [AQLizer](../aqlizer/web-interface.md).

### API

The Natural Language to AQL service exposes an HTTP API for programmatic access.
You can integrate it into your applications, call it from the command line, or use
it as part of a larger workflow.

- [Setup](setup.md): Deploy the service, configure LLM providers, and verify
  the deployment.
- [API Reference](api-reference.md): Runtime endpoint documentation with request
  and response examples.

### Permissions

If role-based access control (RBAC) is enabled, you need the `ai-user` or
`ai-developer` role with a scope that covers the database that the service is
installed for. The service reads the database with your token, so you also need
read access to the database in ArangoDB. See
[Role-based access control for Natural Language to AQL](rbac.md).
