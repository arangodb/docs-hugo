---
title: Role-based access control for GraphML
menuTitle: RBAC
weight: 20
description: >-
  Which role and scope you need to use GraphML
---
{{< tag "Agentic AI Suite" >}}

If [role-based access control (RBAC)](../access-control/rbac.md) is enabled
in the Arango Contextual Data Platform, GraphML checks a permission for every
request, for example, to create a project, start a training job, or list the
jobs. The permission is the `ai:graphml.use` **action** on the GraphML shared
service, `ai:service:graphml`.

To use GraphML, you thus need:

- The `ai-developer` role. The `ai-user` role doesn't grant access to GraphML,
  because featurization and training use compute resources and write into your
  data.
- A scope for the role assignment that covers the GraphML shared service
  (`ai:service:graphml`), or all shared services. A scope that only covers a
  database is not enough.
- Permissions for the data in ArangoDB. See
  [Permissions in ArangoDB](#permissions-in-arangodb).

## Actions

{{% rbac-actions "graphml" %}}

GraphML has a single action that covers all of its operations. The resource is
always the GraphML shared service.

Featurization, training, and prediction run as separate jobs that GraphML
installs with its own service identity. You don't need any permission for the
job services themselves.

## Permissions in ArangoDB

`ai:graphml.use` only decides whether you can use GraphML. It doesn't grant
access to data. What you need in addition depends on whether RBAC is also
enabled for the ArangoDB core database system
([ArangoDB RBAC](../access-control/rbac.md#access-to-the-data-in-arangodb)):

- **ArangoDB RBAC disabled**:
  [Classic permissions](../access-control/authorization.md) apply. GraphML
  reads the data that a request names with a short-lived token of your user.
- **ArangoDB RBAC enabled**: GraphML works in ArangoDB with its own service
  identity, but it checks that your token holds the permissions for the data
  that a request names. You need roles that grant the following permissions:

| Request | Permissions |
|---|---|
| Every request except the logging and tracing endpoints, for example, to list projects or jobs | `db:Read` on the `arangopipe` database |
| The same requests with a method other than `GET`, for example, to create a project or start a job | Also `db:WriteData` on the collections of the `arangopipe` database |
| Featurization and training | `db:Read` on the database of the graph and on every vertex and edge collection of the metagraph |
| Featurization, and training with `generateEmbeddings` | Also `db:WriteData` on the vertex collections of the metagraph, where the job writes the features or the embeddings |
| Prediction and generate jobs | `db:Read` on the database, and `db:WriteData` on the output collection, which is the `collection` of the request, or otherwise the target collection of the model |
| Prediction into a collection other than the target collection of the model | Also `db:Create` on that collection and on the edge collection `<target>_<collection>`, which the job creates if it doesn't exist, and `db:WriteData` on the edge collection |

Without `db:Read` on the `arangopipe` database, GraphML denies your requests
even if you hold the `ai-developer` role.

If you lack a permission, the request fails with `403` and the message names
the action and the resource. For a job, GraphML checks `db:Read` on the
database of the request before it validates the request, and the other
permissions after validation, before it saves the job.

## Example

Alice holds the `ai-user` role with a scope of all shared services. Bob holds
the `ai-developer` role with a scope of the `sales` database
(`ai:database:sales`). Carol holds the `ai-developer` role with a scope of the
GraphML shared service (`ai:service:graphml`).

| Task | Alice | Bob | Carol |
|---|---|---|---|
| List the GraphML projects | Denied, her role doesn't grant `ai:graphml.use` | Denied, his scope doesn't cover `ai:service:graphml` | Allowed |
| Run featurization and training on a graph in the `sales` database | Denied | Denied | Allowed |
| Run a prediction job that writes into a collection of the `sales` database | Denied | Denied | Allowed |

Carol also needs the [permissions in ArangoDB](#permissions-in-arangodb) for
the `arangopipe` and `sales` databases.