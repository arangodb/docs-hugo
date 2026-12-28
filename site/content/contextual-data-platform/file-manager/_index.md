---
title: File Manager
menuTitle: File Manager
group: Develop & extend
weight: 310
description: >-
  View and manage container service files and RAG input files stored by the
  Arango Contextual Data Platform
keywords:
  - upload files
  - upload PDF
---
{{< tag "Platform Suite" >}}

At its core, the Contextual Data Platform uses the ArangoDB database system to
store data as JSON documents, including text, graph relations, and
vector embeddings. Separately from the database, the platform persists files
such as binary large objects (blobs) and media in an object storage solution,
such as S3 cloud storage.

Services of the Agentic AI Suite use this file storage, for example, to store
AI models and training-related metadata as well as user-uploaded RAG content.
Custom services store their application code there, too. The File Manager lets
you view and manage these files.

## Organizing files with scopes

RAG input files are organized into **scopes**. A scope is an ordered list of
labels that addresses a file within a database, for example
`acme / legal / q3`. The model is deliberately generic: the same
mechanism represents a project, a category, or any deeper folder level, and each
service that uses the File Manager maps its own concepts onto scope levels.

The following rules apply:

- A scope has at most **five levels**.
- Each label can be up to **128 characters** long and may contain letters,
  digits, underscores, and hyphens only. All labels combined must not exceed
  256 characters.
- A file belongs to **exactly one** scope.
- Scopes are **derived from files**. A scope exists only while at least one file
  is stored under it, and it disappears when the last file is removed. You
  cannot create an empty scope.
- Files that have no scope are the database's default, unscoped files.

A file is identified by the combination of database, scope, and name. Uploading
a file with the same name into the same scope creates a new version of that
file, whereas the same name in a different scope is a separate, independent
file.

## Attaching custom metadata

Besides its scope, a RAG input file can carry information of your own, attached
when you upload it as a set of name-value pairs called `custom_metadata`. File
Manager only keeps these and hands them back unchanged, so you can use whatever
names suit your own applications.

A few names are picked up by other services. Setting `citable_url` to a
document's public web address, for example, lets the AutoGraph service show
clickable links on the citations for that document. See
[Custom metadata](api.md#custom-metadata) for the size limits and how custom
metadata relates to file versions.

## Web interface

The **File Manager** page lets you manage uploaded packages and RAG input files
from a single place.

### View files

1. Log in to the Arango Contextual Data Platform web interface.
2. In the **Admin** section of the sidebar, click **File Manager**.
3. Select the desired tab. The number of files in each tab is shown in
   parentheses next to the tab name:
   - **Uploaded Packages**: Files uploaded for container service deployments,
     grouped by package name. The table columns are **Package Name**,
     **Version**, **Language**, **Storage Location**, **Size**, **Status**, and
     **Actions**. Packages with multiple versions show the version count and
     combined size below the package name. Click the expand arrow next to a
     version to see its individual details.
   - **RAG Input Files**: Files uploaded for AutoGraph and Importer processing.
     Use the **Database** dropdown above the table to filter files by database.
     The
     table columns are **File Name**, **Version**, **Database**,
     **Content Type**, **Storage Location**, **Size**, **Status**, and
     **Actions**.
4. The summary cards at the top of each tab show:
   - **Total Files**: the number of files in the current tab
   - **Total Size**: the combined size of all files
   - **Safe to Delete**: the number of files that can currently be deleted

The **Status** column indicates whether a file is currently **In use** by a
running service. Files marked as **In use** cannot be deleted.

### Delete files

A **File Deletion Policy** info box is displayed at the bottom of the page:

- **Uploaded Packages**: Can only be deleted if not currently used by a running
  service.
- **RAG Input**: Can only be deleted if not currently in use by any service in
  the system.

To delete a file:

1. Log in to the Arango Contextual Data Platform web interface.
2. In the **Admin** section of the sidebar, click **File Manager**.
3. Go to the tab containing the file you want to delete.
4. In the row of the desired item, click the delete icon ({{< icon "delete" >}})
   in the **Actions** column and confirm by clicking **Delete**.

The delete icon is only active when the file is safe to delete.

## API

You can manage files programmatically using the [File Manager HTTP API](api.md).

## Permissions

If role-based access control (RBAC) is enabled, the `ai-user` role lets you
list and download the input files of a database, and the `ai-developer` role
also lets you upload, delete, and lock or unlock them. The scope of your role
assignment needs to cover the database. The packages of the Container Manager
are covered by the **Container Manager** shared service instead. See
[Role-based access control for the File Manager](rbac.md).
