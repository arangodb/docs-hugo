---
title: Task HTTP API
menuTitle: Tasks
weight: 85
description: >-
  The HTTP interface for tasks lets you manage the periodic or timed execution of
  server-side JavaScript code
---
{{< warning >}}
The tasks feature is deprecated and removed in ArangoDB v4.0.
{{< /warning >}}

## List all tasks

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/tasks:
    get:
      operationId: listTasks
      deprecated: true
      description: |
        Fetches all existing tasks on the server.
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database.
          schema:
            type: string
      responses:
        '200':
          description: |
            The list of tasks.
          content:
            application/json:
              schema:
                description: |
                  A list of all tasks.
                type: array
                items:
                  type: object
                  required:
                    - name
                    - id
                    - created
                    - type
                    - period
                    - offset
                    - command
                    - database
                  properties:
                    name:
                      description: |
                        A user-friendly name for the task.
                      type: string
                    id:
                      description: |
                        A string identifying the task.
                      type: string
                    created:
                      description: |
                        The timestamp when this task was created.
                      type: number
                    type:
                      description: |
                        What type of task is this [ `periodic`, `timed`]
                          - periodic are tasks that repeat periodically
                          - timed are tasks that execute once at a specific time
                      type: string
                    period:
                      description: |
                        This task should run each `period` seconds.
                      type: number
                    offset:
                      description: |
                        Time offset in seconds from the `created` timestamp.
                      type: number
                    command:
                      description: |
                        The JavaScript function for this task.
                      type: string
                    database:
                      description: |
                        The database this task belongs to.
                      type: string
      tags:
        - Tasks
```

```curl
---
description: |
  Get all tasks:
name: RestTasksListAll
---
var url = "/_api/tasks";

var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);

```

## Get a task

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/tasks/{id}:
    get:
      operationId: getTask
      deprecated: true
      description: |
        fetches one existing task on the server specified by `id`
      x-rbac-predefined-roles:
        - coredb-reader
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database.
          schema:
            type: string
        - name: id
          in: path
          required: true
          description: |
            The id of the task to fetch.
          schema:
            type: string
      responses:
        '200':
          description: |
            The requested task.
          content:
            application/json:
              schema:
                description: |
                  The function in question.
                type: object
                required:
                  - name
                  - id
                  - created
                  - type
                  - period
                  - offset
                  - command
                  - database
                properties:
                  name:
                    description: |
                      A user-friendly name for the task.
                    type: string
                  id:
                    description: |
                      A string identifying the task.
                    type: string
                  created:
                    description: |
                      The timestamp when this task was created.
                    type: number
                  type:
                    description: |
                      What type of task is this [ `periodic`, `timed`]
                        - periodic are tasks that repeat periodically
                        - timed are tasks that execute once at a specific time
                    type: string
                  period:
                    description: |
                      This task should run each `period` seconds.
                    type: number
                  offset:
                    description: |
                      Time offset in seconds from the `created` timestamp.
                    type: number
                  command:
                    description: |
                      The JavaScript function for this task.
                    type: string
                  database:
                    description: |
                      The database this task belongs to.
                    type: string
      tags:
        - Tasks
```

```curl
---
description: |
  Create a task and get it using its identifier:
name: RestTasksListOne
---
var url = "/_api/tasks";
var response = logCurlRequest('POST', url, JSON.stringify({ id: "testTask", command: "console.log('Hello from task!');", offset: 10000 }));

var response = logCurlRequest('GET', url + "/testTask");

assert(response.code === 200);
logJsonResponse(response);
~internal.arango.DELETE("/_api/tasks/testTask");
```

```curl
---
description: |
  Trying to get a task that doesn't exist raises an error:
name: RestTasksListNonExisting
---
var url = "/_api/tasks/non-existing-task";

var response = logCurlRequest('GET', url);

assert(response.code === 404);
logJsonResponse(response);

```

## Create a task

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/tasks:
    post:
      operationId: createTask
      deprecated: true
      description: |
        Creates a new task with a generated identifier.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:WriteMeta
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - command
              properties:
                name:
                  description: |
                    The name of the task.
                  type: string
                  default: "user-defined task"
                command:
                  description: |
                    The JavaScript code to be executed.
                  type: string
                params:
                  description: |
                    The value to be passed to the command.
                    It can be of any type.
                period:
                  description: |
                    The number of seconds between the executions.
                  type: integer
                offset:
                  description: |
                    The number of seconds for the initial delay.
                  type: integer
                  default: 0
      responses:
        '200':
          description: |
            The task has been registered.
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                  - name
                  - created
                  - type
                  - period
                  - offset
                  - command
                  - database
                properties:
                  id:
                    description: |
                      A string identifying the task.
                    type: string
                  name:
                    description: |
                      The name of the task.
                    type: string
                  created:
                    description: |
                      The timestamp when this task was created.
                    type: number
                  type:
                    description: |
                      The kind of the task:
                      - `"periodic"`: The task repeats periodically
                      - `"timed"`: The task executes once at a specific time
                    type: string
                    enum: [periodic, timed]
                  period:
                    description: |
                      The task runs every `period` seconds.
                    type: number
                  offset:
                    description: |
                      The time offset in seconds from the created timestamp.
                    type: number
                  command:
                    description: |
                      The JavaScript code of this task.
                    type: string
                  database:
                    description: |
                      The database this task belongs to.
                    type: string
        '400':
          description: |
            The task can't be registered because the request is invalid.
      tags:
        - Tasks
```

```curl
---
description: |
  Create a task that runs every two seconds. The server generates the task
  identifier:
name: RestTasksCreate
---
var url = "/_api/tasks/";

// Note: prints stuff if server is running in non-daemon mode.
var sampleTask = {
  name: "SampleTask",
  command: "(function(params) { require('@arangodb').print(params); })(params)",
  params: { "foo": "bar", "bar": "foo"},
  period: 2
}
var response = logCurlRequest('POST', url,
                              sampleTask);

assert(response.code === 200);

logJsonResponse(response);

// Cleanup:
curlRequest('DELETE', url + response.parsedBody.id);
```

## Create a task with ID

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/tasks/{id}:
    put:
      operationId: createTaskWithId
      deprecated: true
      description: |
        Registers a new task with the specified ID.

        Not compatible with load balancers.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:WriteMeta
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of the database.
          schema:
            type: string
        - name: id
          in: path
          required: true
          description: |
            The id of the task to create
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - command
              properties:
                name:
                  description: |
                    The name of the task.
                  type: string
                command:
                  description: |
                    The JavaScript code to be executed.
                  type: string
                params:
                  description: |
                    The value to be passed to the command.
                    It can be of any type.
                period:
                  description: |
                    The number of seconds between the executions.
                  type: integer
                offset:
                  description: |
                    The number of seconds for the initial delay.
                  type: integer
                  default: 0
      responses:
        '200':
          description: |
            The task has been registered.
          content:
            application/json:
              schema:
                type: object
                required:
                  - id
                  - name
                  - created
                  - type
                  - period
                  - offset
                  - command
                  - database
                properties:
                  id:
                    description: |
                      The user-provided string identifying the task.
                    type: string
                  name:
                    description: |
                      The name of the task.
                    type: string
                  created:
                    description: |
                      The timestamp when this task was created.
                    type: number
                  type:
                    description: |
                      The kind of the task:
                      - `"periodic"`: The task repeats periodically
                      - `"timed"`: The task executes once at a specific time
                    type: string
                    enum: [periodic, timed]
                  period:
                    description: |
                      The task runs every `period` seconds.
                    type: number
                  offset:
                    description: |
                      The time offset in seconds from the created timestamp.
                    type: number
                  command:
                    description: |
                      The JavaScript code of this task.
                    type: string
                  database:
                    description: |
                      The database this task belongs to.
                    type: string
        '400':
          description: |
            The task can't be registered because the request is invalid.
        '409':
          description: |
            A task with the specified `id` already exists.
      tags:
        - Tasks
```

```curl
---
description: |
  Create a task that runs every two seconds, using the task identifier specified
  in the URL:
name: RestTasksPutWithId
---
var url = "/_api/tasks/";

// Note: prints stuff if server is running in non-daemon mode.
var sampleTask = {
  id: "SampleTask",
  name: "SampleTask",
  command: "(function(params) { require('@arangodb').print(params); })(params)",
  params: { "foo": "bar", "bar": "foo"},
  period: 2
}
var response = logCurlRequest('PUT', url + 'sampleTask',
                              sampleTask);
assert(response.code === 200);

logJsonResponse(response);

// Cleanup:
curlRequest('DELETE', url + 'sampleTask');
```

## Delete a task

```openapi
---
apiVersions: [v0]
---
paths:
  /_db/{database-name}/_api/tasks/{id}:
    delete:
      operationId: deleteTask
      deprecated: true
      description: |
        Deletes the task identified by `id` on the server.
      x-rbac-predefined-roles:
        - coredb-developer
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:WriteMeta
          resource: "db:database:{database-name}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has `rw` access
            to this database.
          schema:
            type: string
        - name: id
          in: path
          required: true
          description: |
            The id of the task to delete.
          schema:
            type: string
      responses:
        '200':
          description: |
            If the task was deleted, *HTTP 200* is returned.
          content:
            application/json:
              schema:
                type: object
                required:
                  - code
                  - error
                properties:
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 200
                  error:
                    description: |
                      `false` in this case
                    type: boolean
        '404':
          description: |
            If the task `id` is unknown, then an *HTTP 404* is returned.
          content:
            application/json:
              schema:
                type: object
                required:
                  - code
                  - error
                  - errorMessage
                properties:
                  code:
                    description: |
                      The HTTP response status code.
                    type: integer
                    example: 404
                  error:
                    description: |
                      A flag indicating that an error occurred.
                    type: boolean
                    example: true
                  errorMessage:
                    description: |
                      A descriptive error message.
                    type: string
      tags:
        - Tasks
```

```curl
---
description: |
  Trying to delete a task that doesn't exist raises an error:
name: RestTasksDeleteFail
---
var url = "/_api/tasks/NoTaskWithThatName";

var response = logCurlRequest('DELETE', url);

assert(response.code === 404);

logJsonResponse(response);
```

```curl
---
description: |
  Delete a task:
name: RestTasksDelete
---
var url = "/_api/tasks/";

var sampleTask = {
  id: "SampleTask",
  name: "SampleTask",
  command: "2+2;",
  period: 2
}
// Ensure it's really not there:
curlRequest('DELETE', url + sampleTask.id, null, null, [404,200]);
// put in something we may delete:
curlRequest('PUT', url + sampleTask.id,
            sampleTask);

var response = logCurlRequest('DELETE', url + sampleTask.id);

assert(response.code === 200);
logJsonResponse(response);

```
