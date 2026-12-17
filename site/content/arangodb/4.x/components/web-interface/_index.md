---
title: Web interface
menuTitle: Web Interface
weight: 175
description: >-
  ArangoDB has a graphical user interface that runs as a separate container
  next to the server, for managing your data, running queries, and
  administering the deployment in the browser
---
The web interface of ArangoDB lets you work with your databases in the browser.
You can create and configure collections, Views, and graphs, browse and edit
documents, write and run AQL queries, manage user accounts, and keep an eye on
the health of your deployment.

The web interface is no longer built into the ArangoDB server (_arangod_).
It is a separate application that you run next to the server, using the
`arangodb/arangodb-ui` container image. The container serves the web interface
and forwards its requests to the server. See
[Run the web interface](run-the-web-interface.md) for how to start it.

The web interface is the same that the
[Arango Contextual Data Platform](../../../../contextual-data-platform/web-interface/_index.md)
uses. With ArangoDB, you can use the features of the core database system.
The sidebar also lists the features of the data platform, but they cannot be
used with ArangoDB, see [Features of the data platform](#features-of-the-data-platform).

## Log in

Open the address of the web interface container in your browser, for example,
`http://localhost:8080/`. You are redirected to the `/ui/` path and the login
screen.

1. Enter the **Username** and **Password** of an ArangoDB user account, for
   example, `root` and the password you set when starting the server.
2. Select the database to work with. Only the databases your user account has
   access to are listed.
3. Click **Log in**.

If authentication is disabled on the server, you don't need to enter any
credentials and act as the `root` user.

What you can see and do in the web interface is limited by the
[permissions](../../operations/administration/user-management/_index.md) of the
user account you log in with.

## Key features

- **Query Editor**: Write and run AQL queries in tabs, side by side with their
  results. Bind variables are detected automatically, results can be shown as a
  table, as JSON, or on a map, and you can download them. Explain and profile
  queries to understand and improve their performance, and save queries for
  everyone who works with the database. See
  [Executing AQL queries in the web interface](../../aql/how-to-invoke-aql/with-the-web-interface.md).

  The previous query editor is still available in the **Queries** entry of the
  **Management** menu. Use it if you want to view query results as a graph.

- **Data management**: Create collections and configure their schema
  validation, computed values, and indexes, and browse, filter, create, edit,
  and delete documents. Create and configure `arangosearch` and `search-alias`
  Views and Analyzers for full-text search, and named graphs of every type,
  including SmartGraphs and EnterpriseGraphs.

- **Graph Viewer**: Open a named graph to explore it visually, starting from a
  node of your choice, and adjust how nodes and edges are displayed.

- **Database management**: Create databases with default settings for the
  sharding and replication of their collections, and delete databases.

- **User management**: Create user accounts and grant them access to databases
  and collections.

- **Deployment monitoring**: See the metrics of a single server, or the health of
  the Coordinators, DB-Servers, and Agents of a cluster as well as the
  distribution of shards, and rebalance the shards across the DB-Servers.

## Sidebar

The sidebar on the left-hand side is how you move between the views of the web
interface. Its entries are grouped into sections:

- **Database related**: The views to work with the data of the database that is
  selected in the database selector. Most of the features are in the
  **Management** entry, which opens a second panel next to the sidebar.
- **Agentic AI Suite** and **Other services**: Features of the
  Arango Contextual Data Platform.
- **Admin**: The **Databases** entry to manage all databases, as well as
  features of the Arango Contextual Data Platform.

The footer at the bottom of the sidebar shows the user account you are logged in
with and the version of ArangoDB the web interface is connected to. Click the
icon on its right-hand side ({{< icon "platform-ui/log-out" >}}) to log out.

For a description of every entry, see the [Sidebar reference](navigation.md).

## Database selector

Most of what you do in the web interface happens in the context of a single
database. The database selector at the top of the sidebar shows the database you
are working in, for example, `_system`.

To switch to another database, click the selector
({{< icon "platform-ui/chevrons-up-down" >}}) and choose a database from the
list. Only the databases your user account has access to are listed.

## Features of the data platform

The sidebar lists the entries of the Arango Contextual Data Platform, too.
The data platform is a different kind of deployment that runs on Kubernetes,
with additional services next to the database system. If you open one of its
features in the web interface of ArangoDB, a **License Required** message is
shown. This includes the **Ask AQLizer** button of the **Query Editor**, which
lets you generate and optimize queries with AI in the data platform.

You can use the following alternatives with ArangoDB:

- Instead of the Graph Visualizer in the **Graphs** entry of the
  **Database related** section, click **Management** and then **Graphs** to
  create named graphs and explore them with the Graph Viewer.
- Instead of the **Graph** view mode for results in the **Query Editor**, click
  **Management** and then **Queries** to run queries in the previous query
  editor, which can display results as a graph.

See [Features and licensing](../../../../contextual-data-platform/features-and-licensing.md)
for what the data platform includes.
