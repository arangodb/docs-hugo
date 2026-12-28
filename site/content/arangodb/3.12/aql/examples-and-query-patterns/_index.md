---
title: AQL Query Patterns and Examples
menuTitle: Examples & Query Patterns
weight: 40
description: >-
  Create test data, count documents, use joins, group attributes, traverse
  graphs, and other examples
---
These pages contain some common query patterns with examples. For better
understandability the query results are also included directly below each query.

Normally, you would want to run queries on data stored in collections.
This section provides several examples for that.

If a query runs on a sample dataset, the name of the dataset is shown above it.
See [Example datasets](example-datasets.md) for descriptions of the data and how to
create it.

## Things to consider when running queries on collections

Note that all documents created in any collections will automatically get the
following server-generated attributes:

- `_id`: A unique id, consisting of [collection name](../../concepts/data-structure/collections.md#collection-names)
  and a server-side sequence value
- `_key`: The server sequence value
- `_rev`: The document's revision id

Whenever you run queries on the documents in collections, don't be surprised if
these additional attributes are returned as well.

Please also note that with real-world data, you might want to create additional
indexes on the data (left out here for brevity). Adding indexes on attributes that are
used in `FILTER` statements may considerably speed up queries. Furthermore,
[edge collections](../../concepts/data-models.md#graph-model)
provide a nice way of establishing references/links between documents.
