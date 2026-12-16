---
title: Arango Ecosystem
menuTitle: Ecosystem
weight: 10
description: >-
  The Arango ecosystem includes the Arango AI SDK, an MCP server, drivers,
  integrations, and adapters that help you connect ArangoDB and the Arango
  Contextual Data Platform to your applications and data science tools
---
## Arango AI SDK

The [Arango AI SDK](arango-ai-sdk/_index.md) is the official Python SDK for the
Agentic AI Suite and the code-first way to drive an AutoGraph workflow: create a
project, store the API keys your models need, upload documents, and deploy
AutoGraph, all from Python.

- [Installation](arango-ai-sdk/installation.md)
- [Getting started](arango-ai-sdk/getting-started.md)

## MCP Server

A focused [MCP Server](arangodb-mcp-server.md) for generating and executing
ArangoDB AQL queries using AI assistants like Claude and Cursor IDE.

## Drivers

Official [drivers](drivers/_index.md) for various programming languages allow you to
connect to and interact with ArangoDB from your applications:

- [Java](drivers/java/_index.md)
- [Go](drivers/go.md)
- [JavaScript](drivers/javascript.md)
- [Python](drivers/python.md)

## Integrations

ArangoDB [Integrations](integrations/_index.md) for popular frameworks and tools:

- [Spring Data & Spring Boot](integrations/spring-data-arangodb/_index.md)
- [Apache Spark](integrations/arangodb-datasource-for-apache-spark.md)
- [Apache Kafka](integrations/kafka-connect-arangodb-sink-connector/_index.md)
- [TinkerPop Provider](integrations/arangodb-tinkerpop-provider.md)
- [Nodecode CLI](integrations/nodecode.md)

## Adapters

[Integrations for data science tools](adapters/_index.md) enable seamless integration
with popular data science and graph processing libraries:

- [NetworkX](adapters/arangodb-networkx-adapter.md)
- [cuGraph](adapters/arangodb-cugraph-adapter.md)
- [PyTorch Geometric (PyG)](adapters/arangodb-pyg-adapter.md)
- [Deep Graph Library (DGL)](adapters/arangodb-dgl-adapter.md)
- [Resource Description Framework (RDF)](adapters/arangodb-rdf-adapter.md)
- [LangChain](adapters/langchain.md)
