---
title: Nodecode CLI
menuTitle: Nodecode CLI
weight: 30
description: >-
  Nodecode is an open-source AI agent for the terminal with a built-in MCP
  client that can use the ArangoDB MCP Server to explore collections and graphs
  and run AQL queries from natural language
---
[Nodecode](https://nodecode.ai/) is an open-source (MIT) AI agent for the
terminal. It has a built-in MCP client, so it can use the
[ArangoDB MCP Server](../arangodb-mcp-server.md) to generate and execute AQL
queries, inspect collections, and traverse graphs from a natural-language
prompt.

## Installation

Install Nodecode with the installer from [Installation](https://nodecode.ai/docs/install):

```sh
curl -fsSL https://nodecode.ai/install.sh | sh
```

## Configuration

Declare the ArangoDB MCP Server under `mcp.servers` in
`~/.nodecode/config.jsonc`:

```json
{
  "mcp": {
    "servers": {
      "arangodb": {
        "command": "docker",
        "args": [
          "run", "-i", "--rm", "--network", "host",
          "-e", "ARANGO_HOSTS=http://localhost:8529",
          "-e", "ARANGO_USERNAME=root",
          "-e", "ARANGO_PASSWORD=test",
          "-e", "ARANGO_DEFAULT_DB_NAME=_system",
          "arangodb/mcp-arangodb:latest"
        ]
      }
    }
  }
}
```

The `args` are the same `docker run` command shown in the
[MCP Server](../arangodb-mcp-server.md) documentation, with `ARANGO_HOSTS`,
`ARANGO_USERNAME`, `ARANGO_PASSWORD`, and `ARANGO_DEFAULT_DB_NAME` pointing at
your instance. Nodecode starts the server with the next session; `/mcp` shows
it with its four tools.

## Usage

Ask Nodecode a question that needs the database, for example:

- "Which collections does the database have, and what fields do they use?"
- "Find all friends of friends for user 'john' up to 3 levels deep"

Nodecode calls `fetch-schemas`, `read-documents-with-filter`,
`get-aql-manual`, and `execute-aql-query` on its own and answers from the
returned documents.

## Learn more

- [Nodecode documentation](https://nodecode.ai/docs/)
- [Nodecode repository (MIT)](https://github.com/nodecode-ai/nodecode)
