---
title: Other Replication Commands
menuTitle: Other Replication Commands
weight: 20
description: >-
  Get a server's ID as used by other endpoints of the replication HTTP interface
---
## Get the replication server ID

```openapi
paths:
  /_db/{database-name}/_api/replication/server-id:
    get:
      operationId: getReplicationServerId
      description: |
        Returns the servers id. The id is also returned by other replication API
        methods, and this method is an easy means of determining a server's id.

        The body of the response is a JSON object with the attribute `serverId`. The
        server id is returned as a string.
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
      responses:
        '200':
          description: |
            is returned if the request was executed successfully.
        '405':
          description: |
            is returned when an invalid HTTP method is used.
        '500':
          description: |
            is returned if an error occurred while assembling the response.
      tags:
        - Replication
```

```curl
---
description: |
  Get the server ID:
name: RestReplicationServerId
---
var url = "/_api/replication/server-id";
var response = logCurlRequest('GET', url);

assert(response.code === 200);
logJsonResponse(response);
```
