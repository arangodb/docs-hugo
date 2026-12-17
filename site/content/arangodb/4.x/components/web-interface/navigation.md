---
title: Sidebar reference
menuTitle: Sidebar reference
weight: 10
description: >-
  The entries in the sidebar of the ArangoDB web interface and the Management
  menu, what they open, and where to learn more
---
The sidebar of the [web interface](_index.md) groups its entries into sections.
The tables below list the entries that you can use with ArangoDB.
The sidebar also lists the entries of the Arango Contextual Data Platform, which
require a license of the data platform, see
[Features of the data platform](_index.md#features-of-the-data-platform).

## Database related

The views in this section work with the database that is selected in the
[database selector](_index.md#database-selector).

| Icon | Entry | What you do there | Learn more |
|:----:|:------|:------------------|:-----------|
| {{< icon "platform-ui/layout-dashboard" >}} | **Dashboard** | For a single server, check the server metrics. For a cluster, check the health of the Coordinators, DB-Servers, and Agents in the **Distribution** tab, see how shards are distributed, and rebalance them. | [Cluster administration](../../deploy/cluster/administration.md) |
| {{< icon "platform-ui/message-square-code" >}} | **Query Editor** | Write, run, explain, and profile AQL queries in tabs, and save queries. | [AQL in the web interface](../../aql/how-to-invoke-aql/with-the-web-interface.md) |
| {{< icon "platform-ui/settings" >}} | **Management** | Manage collections, Views, Analyzers, graphs, and users, see [Management menu](#management-menu). | |

## Admin

| Icon | Entry | What you do there | Learn more |
|:----:|:------|:------------------|:-----------|
| {{< icon "platform-ui/database" >}} | **Databases** | List, create, and delete databases. | [Databases](../../concepts/data-structure/databases.md) |

## Management menu

Clicking **Management** opens a second panel next to the sidebar. Its views work
with the database selected in the [database selector](_index.md#database-selector).
Some entries are only available for certain deployment modes or in the
`_system` database.

| Icon | Entry | What you do there | Learn more |
|:----:|:------|:------------------|:-----------|
| {{< icon "aardvark/circle-o" >}} | **Cluster** | View statistics about the cluster. Cluster only. | [Cluster](../../deploy/cluster/_index.md) |
| {{< icon "aardvark/server" >}} | **Nodes** | List the Coordinators and DB-Servers with their endpoints, versions, and status. Cluster only. | [Cluster administration](../../deploy/cluster/administration.md) |
| {{< icon "aardvark/folder" >}} | **Collections** | List, create, and configure collections, their indexes, schema validation, and computed values, and browse and edit their documents. | [Collections](../../concepts/data-structure/collections.md) |
| {{< icon "aardvark/cog" >}} | **Analyzers** | List and create Analyzers for full-text search. | [Analyzers](../../indexes-and-search/analyzers.md) |
| {{< icon "aardvark/eye" >}} | **Views** | List, create, and configure `arangosearch` and `search-alias` Views. | [ArangoSearch](../../indexes-and-search/arangosearch/_index.md) |
| {{< icon "aardvark/bolt" >}} | **Queries** | Run AQL queries with the previous query editor, and review running and slow queries. | [AQL in the web interface](../../aql/how-to-invoke-aql/with-the-web-interface.md) |
| {{< icon "aardvark/sitemap" >}} | **Graphs** | List and create named graphs, including SmartGraphs, SatelliteGraphs, and EnterpriseGraphs, and explore them in the Graph Viewer. | [Graphs](../../graphs/_index.md) |
| {{< icon "aardvark/users" >}} | **Users** | Create user accounts and manage their permissions. `_system` database only. | [Managing users](../../operations/administration/user-management/_index.md) |
| | **Logs** | View the server log. `_system` database of a single server only. | [Log levels](../../operations/administration/log-levels.md) |
| {{< icon "aardvark/support" >}} | **Support** | Find links to the documentation and support channels. | |
| {{< icon "aardvark/keyboard-o" >}} | **Shortcuts** | Look up the keyboard shortcuts of the web interface. | |
