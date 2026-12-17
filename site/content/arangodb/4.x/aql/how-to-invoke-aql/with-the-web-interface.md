---
title: Executing AQL queries in the ArangoDB web interface
menuTitle: with the Web Interface
weight: 10
description: >-
  You can write, run, explain, and profile AQL queries using the Query Editor
  of the web interface
---
The [web interface](../../components/web-interface/_index.md) has a
**Query Editor** for working with AQL queries. To open it, click
**Query Editor** in the sidebar. It works with the database that is currently
selected in the database selector.

The **Ask AQLizer** button of the Query Editor, for generating and optimizing
queries with AI, as well as the **Graph** view mode for results are features of
the Arango Contextual Data Platform and not available with ArangoDB.
To view query results as a graph, click **Management** and then **Queries** in
the sidebar to use the previous query editor. It runs queries the same way but
displays results that consist of edges or paths as a graph.

## Run queries

1. Click **New query** in the **Welcome** tab, or click the button to the right
   of the tabs ({{< icon "add" >}}) to open a query tab.
2. Enter an AQL query, for example:

   ```aql
   FOR doc IN @@collection
     FILTER CONTAINS(LOWER(doc.author), @search, false)
     RETURN { "name": doc.name, "descr": doc.description, "author": doc.author }
   ```

3. If the query contains [bind parameters](../fundamentals/bind-parameters.md),
   enter their values in the **Bind variables & Options** panel in the
   top-right corner. Bind parameters are detected automatically, and you can
   specify their values using a form or in JSON format:

   ```json
   {
     "@collection": "apps",
     "search": "arango"
   }
   ```

4. Click **Run query** or press {{< kbd "Ctrl E" >}} respectively
   {{< kbd "Cmd E" >}} to execute the query.

You can work on multiple queries at the same time in separate tabs. You can drag
tabs to reorder them and to split the viewport into multiple panels.
The Query Editor remembers your tabs, including unsaved queries and their
results, in the local storage of your browser.

To set [query options](../../develop/http-api/queries/aql-queries.md#create-a-cursor),
switch to the **Options** tab of the **Bind variables & Options** panel.

## View query results

The results show up in a separate tab next to the query tab. Each run adds an
entry to the result history of the tab, which you can collapse, remove, or clear
entirely.

You can switch between different view modes for the results:

- **Table**: View the results in a tabular format where you can sort columns.
  Only available if most results have at least one common document attribute.
- **JSON**: View the results as text in the JavaScript Object Notation format.
- **Geo**: Display the results on a world map. Only available if the query
  returned GeoJSON data.

You can download the results in JSON or CSV format, and copy the query and its
bind parameters of a past run back to the editor.

## Explain and profile queries

Click **Explain** to show the execution plan of a query without running it.
This tells you, for example, which indexes the query uses.
See [Explaining queries](../execution-and-performance/explaining-queries.md).

Click **Profile** to run the query and show how much time each stage of the
execution plan took and how many items it processed.
See [Profiling queries](../execution-and-performance/query-profiling.md).

## Save and manage queries

Click **Save** to store the query along with its bind parameters under a name.
The saved queries of the current database are listed in the panel on the
left-hand side under **Saved**, where you can also search, duplicate, rename,
and delete them.

The panel also lets you open an overview of the **Running** queries, where you
can kill queries, and of **Slow Queries** that took longer than a configurable
threshold. See
[Track queries](../../develop/http-api/queries/aql-queries.md#track-queries).
