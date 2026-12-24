---
title: User HTTP API
menuTitle: Users
weight: 15
description: >-
  The HTTP interface for user management lets you create, modify, delete, and list
  ArangoDB user accounts, as well as grant and revoke permissions for databases
  and collections
# GET|PUT|DELETE /_api/user/{user}/config and GET /_api/user/{user}/config/{key}
# endpoints not documented on purpose because they are only used by the web interface
---
The interface provides the means to manage database system users. All
users managed through this interface are stored in the protected `_users`
system collection.

You should never manipulate the `_users` collection directly. The specialized
endpoints intentionally have limited functionality compared to the regular
Document API.

See [Managing Users](../../operations/administration/user-management/_index.md)
for details and note that using wildcard database and collection access levels
is discouraged.

{{< info >}}
User management operations are not included in ArangoDB's replication.
{{< /info >}}

## Manage users

### Create a user

```openapi
paths:
  /_db/{database-name}/_api/user:
    post:
      operationId: createUser
      description: |
        Create a new user. The user account you authenticate with needs `rw`
        access to the `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:Create
          resource: "db:user:<user>"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - user
              properties:
                user:
                  description: |
                    The name of the user as a string. This is mandatory.
                  type: string
                passwd:
                  description: |
                    The user password as a string. If not specified, it defaults to an empty
                    string.
                  type: string
                  default: ""
                active:
                  description: |
                    Whether the user account should be able to log in to the database system.
                  type: boolean
                  default: true
                extra:
                  description: |
                    A JSON object with extra user information. It is used by the web interface
                    to store graph viewer settings and saved queries. Should not be set or
                    modified by end users, as custom attributes will not be preserved.
                  type: object
      responses:
        '201':
          description: |
            Returned if the user can be added by the server
        '400':
          description: |
            If the JSON representation is malformed or mandatory data is missing
            from the request.
        '401':
          description: |
            The user account you authenticate with has the `none` access level
            for the specified database, the credentials are wrong, or the user
            account is inactive.
        '403':
          description: |
            The user account you authenticate with lacks `rw` access to the
            `_system` database.
        '409':
          description: |
            Returned if a user with the same name already exists.
      tags:
        - Users
```

```curl
---
description: |
  Create a user with a password:
name: RestCreateUser
---
try { require("@arangodb/users").remove("admin@example"); } catch (err) {}
var url = "/_api/user";
var data = { user: "admin@example", passwd: "secure" };
var response = logCurlRequest('POST', url, data);

assert(response.code === 201);

logJsonResponse(response);
require("@arangodb/users").remove("admin@example");
```

### Replace a user

```openapi
paths:
  /_db/{database-name}/_api/user/{user}:
    put:
      operationId: replaceUserData
      description: |
        Replaces the data of an existing user. This resets the user's
        access levels for databases and collections. You can replace your own
        user data, or you need `rw` access to the `_system` database to replace
        the data of other users.
      x-rbac-predefined-roles:
        - coredb-admin
        - tenant-admin
      x-rbac-permissions:
        - action: db:WriteMeta
          resource: "db:user:{user}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                passwd:
                  description: |
                    The user password as a string. If not specified, it defaults to an empty
                    string.
                  type: string
                  default: ""
                active:
                  description: |
                    Whether the user account should be able to log in to the database system.
                  type: boolean
                  default: true
                extra:
                  description: |
                    A JSON object with extra user information. It is used by the web interface
                    to store graph viewer settings and saved queries. Should not be set or
                    modified by end users, as custom attributes will not be preserved.
                  type: object
      responses:
        '200':
          description: |
            Is returned if the user data can be replaced by the server.
        '400':
          description: |
            The JSON representation is malformed or mandatory data is missing from the request
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            You specified a different user than the one you authenticated with,
            and your user account lacks `rw` access to the `_system` database.
        '404':
          description: |
            The specified user does not exist
      tags:
        - Users
```

```curl
---
description: |
  Replace the data of a user, setting a new password:
name: RestReplaceUser
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
users.save(theUser, "secret")

var url = "/_api/user/" + theUser;
var data = { passwd: "secure" };
var response = logCurlRequest('PUT', url, data);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

### Update a user

```openapi
paths:
  /_db/{database-name}/_api/user/{user}:
    patch:
      operationId: updateUserData
      description: |
        Partially modifies the data of an existing user. You can update your own
        user data, or you need `rw` access to the `_system` database to update
        the data of other users.
      x-rbac-predefined-roles:
        - coredb-admin
        - tenant-admin
      x-rbac-permissions:
        - action: db:WriteMeta
          resource: "db:user:{user}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user.
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                passwd:
                  description: |
                    The user password as a string.
                  type: string
                active:
                  description: |
                    Whether the user account should be able to log in to the database system.
                  type: boolean
                extra:
                  description: |
                    A JSON object with extra user information. It is used by the web interface
                    to store graph viewer settings and saved queries. Should not be set or
                    modified by end users, as custom attributes will not be preserved.
                  type: object
      responses:
        '200':
          description: |
            Is returned if the user data can be replaced by the server.
        '400':
          description: |
            The JSON representation is malformed or mandatory data is missing from the request.
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            You specified a different user than the one you authenticated with,
            and your user account lacks `rw` access to the `_system` database.
        '404':
          description: |
            The specified user does not exist
      tags:
        - Users
```

```curl
---
description: |
  Change only the password of a user:
name: RestUpdateUser
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
users.save(theUser, "secret")

var url = "/_api/user/" + theUser;
var data = { passwd: "secure" };
var response = logCurlRequest('PATCH', url, data);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

### Remove a user

```openapi
paths:
  /_db/{database-name}/_api/user/{user}:
    delete:
      operationId: deleteUser
      description: |
        Removes an existing user, identified by `user`.

        The user account you authenticate with needs `rw` access to the
        `_system` database.
      x-rbac-predefined-roles:
        - coredb-admin
        - tenant-admin
      x-rbac-permissions:
        - action: db:Drop
          resource: "db:user:{user}"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user
          schema:
            type: string
      responses:
        '202':
          description: |
            Is returned if the user was removed by the server
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            The user account you authenticate with lacks `rw` access to the
            `_system` database.
        '404':
          description: |
            The specified user does not exist
      tags:
        - Users
```

```curl
---
description: |
  Delete a user:
name: RestDeleteUser
---
var users = require("@arangodb/users");
var theUser = "userToDelete@myapp";
users.save(theUser, "secret")

var url = "/_api/user/" + theUser;
var response = logCurlRequest('DELETE', url, {});

assert(response.code === 202);

logJsonResponse(response);
```

### Get a user

```openapi
paths:
  /_db/{database-name}/_api/user/{user}:
    get:
      operationId: getUser
      description: |
        Fetches data about the specified user. You can fetch your own user data,
        or you need `rw` access to the `_system` database to fetch the data of
        other users.
      x-rbac-predefined-roles:
        - coredb-reader: Only your own user account
        - coredb-developer: Only your own user account
        - coredb-admin
        - tenant-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:user:{user}"
          if: unless it is your own user
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user
          schema:
            type: string
      responses:
        '200':
          description: |
            The user was found.
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            You specified a different user than the one you authenticated with,
            and your user account lacks `rw` access to the `_system` database.
        '404':
          description: |
            The user with the specified name does not exist.
      tags:
        - Users
```

```curl
---
description: |
  Get the data of a specific user:
name: RestFetchUser
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
users.save(theUser, "secret")

var url = "/_api/user/" + theUser;
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

### List available users

```openapi
paths:
  /_db/{database-name}/_api/user:
    get:
      operationId: listUsers
      description: |
        Fetches data about all users. The user account you authenticate with
        needs `rw` access to the `_system` database.

        The call will return a JSON object with at least the following
        attributes on success:

        - `user`: The name of the user as a string.
        - `active`: Whether the user account is able to log in to the database system.
        - `extra`: A JSON object with extra user information. It is used by the web
          interface to store graph viewer settings and saved queries.
      x-rbac-predefined-roles:
        - coredb-admin
      x-rbac-permissions:
        - action: db:Read
          resource: "db:database:{database-name}"
        - action: db:AdminReadUsers
        - action: db:Read
          resource: "db:user:<user>"
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
      responses:
        '200':
          description: |
            The users that were found.
        '401':
          description: |
            The user account you authenticate with has the `none` access level
            for the specified database, the credentials are wrong, or the user
            account is inactive.
        '403':
          description: |
            The user account you authenticate with lacks `rw` access to the
            `_system` database.
      tags:
        - Users
```

```curl
---
description: |
  Get the data of all users:
name: RestFetchAllUser
---
var url = "/_api/user";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
```

## Manage permissions

If [role-based access control (RBAC)](../../../../contextual-data-platform/access-control/rbac.md)
is enabled, you cannot manage permissions using access levels with the following
endpoints. With RBAC, user permissions are managed by assigning roles to grant
actions and scoping them to resources, such as databases and collections.

### Set a user's database access level

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database/{dbname}:
    put:
      operationId: setUserDatabasePermissions
      description: |
        Sets the database access levels for the database `dbname` of user `user`.
        The user account you authenticate with needs `rw` access to the `_system`
        database.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - grant
              properties:
                grant:
                  description: |
                    - `"rw"`: Administrate the database, such as creating and dropping collections.
                    - `"ro"`: Access the database. The collection access levels determine what
                      you can do with the data.
                    - `"none"`: No access to the database.
                  type: string
                  enum: [rw, ro, none]
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user.
          schema:
            type: string
        - name: dbname
          in: path
          required: true
          description: |
            The name of the database to set the access level for.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the access level was changed successfully.
        '400':
          description: |
            If the JSON representation is malformed or mandatory data is missing
            from the request.
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            The user account you authenticate with lacks `rw` access to the
            `_system` database.
            Also returned if RBAC is enabled and access levels are therefore
            not used.
      tags:
        - Users
```

```curl
---
description: |
  Grant a user read and write access to the `_system` database:
name: RestGrantDatabase
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
users.save(theUser, "secret")

var url = "/_api/user/" + theUser + "/database/_system";
var data = { grant: "rw" };
var response = logCurlRequest('PUT', url, data);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

### Set a user's collection access level

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database/{dbname}/{collection}:
    put:
      operationId: setUserCollectionPermissions
      description: |
        Sets the collection access level for the `collection` in the database `dbname`
        for user `user`. The user account you authenticate with needs `rw` access
        to the `_system` database.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required:
                - grant
              properties:
                grant:
                  description: |
                    - `"rw"`: Read and write access to the collection.
                    - `"ro"`: Read-only access to the collection.
                    - `"none"`: No access to the collection.
                  type: string
                  enum: [rw, ro, none]
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user.
          schema:
            type: string
        - name: dbname
          in: path
          required: true
          description: |
            The name of the database to set the access level for.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the collection to set the access level for.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the access permissions were changed successfully.
        '400':
          description: |
            If the JSON representation is malformed or mandatory data is missing
            from the request.
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            The user account you authenticate with lacks `rw` access to the
            `_system` database.
            Also returned if RBAC is enabled and access levels are therefore
            not used.
      tags:
        - Users
```

```curl
---
description: |
  Grant a user read and write access to the `reports` collection in the
  `_system` database:
name: RestGrantCollection
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
try { users.remove(theUser); } catch (err) {}
try { db_drop("reports"); } catch (err) {}
db._create("reports");
users.save(theUser, "secret")

var url = "/_api/user/" + theUser + "/database/_system/reports";
var data = { grant: "rw" };
var response = logCurlRequest('PUT', url, data);

assert(response.code === 200);
db._drop("reports");

logJsonResponse(response);
users.remove(theUser);
```

### Clear a user's database access level

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database/{dbname}:
    delete:
      operationId: deleteUserDatabasePermissions
      description: |
        Clears the database access level for the database `dbname` of user `user`. As
        consequence, the default database access level is used. If there is no defined
        default database access level, it defaults to `none`.

        You need `rw` access to the `_system`
        database in order to execute this action.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user.
          schema:
            type: string
        - name: dbname
          in: path
          required: true
          description: |
            The name of the database to clear the access level for.
          schema:
            type: string
      responses:
        '202':
          description: |
            Returned if the access permissions were changed successfully.
        '400':
          description: |
            If the JSON representation is malformed or mandatory data is missing
            from the request.
        '403':
          description: |
            Returned if RBAC is enabled and access levels are therefore not used.
      tags:
        - Users
```

```curl
---
description: |
  Clear the access level of a user for the `_system` database:
name: RestRevokeDatabase
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
try { users.remove(theUser); } catch (err) {}
users.save(theUser, "secret")

var url = "/_api/user/" + theUser + "/database/_system";
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);

logJsonResponse(response);
users.remove(theUser);
```

### Clear a user's collection access level

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database/{dbname}/{collection}:
    delete:
      operationId: deleteUserCollectionPermissions
      description: |
        Clears the collection access level for the collection `collection` in the
        database `dbname` of user `user`. As consequence, the default collection
        access level is used. If there is no defined default collection access level,
        it defaults to `none`.

        You need `rw` access to the `_system`
        database in order to execute this action.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter as long
            as the user account you authenticate with has at least `ro` access
            to this database and `rw` access to the `_system` database.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user.
          schema:
            type: string
        - name: dbname
          in: path
          required: true
          description: |
            The name of the database to clear the access level for.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the collection to clear the access level for.
          schema:
            type: string
      responses:
        '202':
          description: |
            Returned if the access permissions were changed successfully.
        '400':
          description: |
            If there was an error
        '403':
          description: |
            Returned if RBAC is enabled and access levels are therefore not used.
      tags:
        - Users
```

```curl
---
description: |
  Clear the access level of a user for the `reports` collection in the `_system`
  database:
name: RestRevokeCollection
---
var users = require("@arangodb/users");
var theUser = "admin@myapp";
try { users.remove(theUser); } catch (err) {}
try { db_drop("reports"); } catch (err) {}
db._create("reports");
users.save(theUser, "secret")
users.grantCollection(theUser, "_system", "reports", "rw");

var url = "/_api/user/" + theUser + "/database/_system/reports";
var response = logCurlRequest('DELETE', url);

assert(response.code === 202);
db._drop("reports");

logJsonResponse(response);
users.remove(theUser);
```

### List a user's accessible databases

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database:
    get:
      operationId: listUserDatabases
      description: |
        Fetch the list of databases available to the specified `user`.

        You can fetch your own access levels, or you need `rw` access to the
        `_system` database to fetch the access levels of other users.

        The call will return a JSON object with the per-database access
        privileges for the specified user. The `result` object will contain
        the databases names as object keys, and the associated privileges
        for the database as values.

        By default, the result only includes the databases the user has at
        least `ro` access to. The reported access levels are the effective ones,
        taking wildcard access levels (`*`) into account.

        If you set `full` to `true`, the result includes all databases, also
        the ones the user has no access to. For each database, `permission` is
        the explicitly configured database access level and `collections` holds
        the explicitly configured access levels of all collections in this
        database, including a `*` key for the collection wildcard. An additional
        `*` key holds the access level of the database wildcard.

        The access levels are `rw`, `ro`, and `none`. Databases and collections
        without an explicitly set access level are reported as `undefined` in
        the full result, in which case the wildcard access level (`*`) applies.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user for which you want to query the databases.
          schema:
            type: string
        - name: full
          in: query
          required: false
          description: |
            Return the configured access levels for all databases and all collections,
            including the databases the user has no access to.
          schema:
            type: boolean
            default: false
      responses:
        '200':
          description: |
            Returned if the list of available databases can be returned.
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            You specified a different user than the one you authenticated with,
            and your user account lacks `rw` access to the `_system` database.
            Also returned if RBAC is enabled and access levels are therefore
            not used.
        '404':
          description: |
            The specified user does not exist.
      tags:
        - Users
```

```curl
---
description: |
  List the databases a user can access, including the access levels:
name: RestFetchUserDatabaseList
---
var users = require("@arangodb/users");
var theUser="anotherAdmin@secapp";
users.save(theUser, "secret");
users.grantDatabase(theUser, "_system", "rw");

var url = "/_api/user/" + theUser + "/database/";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

```curl
---
description: |
  List the databases and collections including the access levels, using the full
  response format:
name: RestFetchUserDatabaseListFull
---
var users = require("@arangodb/users");
var theUser="anotherAdmin@secapp";
users.save(theUser, "secret");
users.grantDatabase(theUser, "_system", "rw");

var url = "/_api/user/" + theUser + "/database?full=true";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

### Get a user's database access level

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database/{dbname}:
    get:
      operationId: getUserDatabasePermissions
      description: |
        Fetch the database access level for a specific database.

        You can fetch your own access level, or you need `rw` access to the
        `_system` database to fetch the access levels of other users.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user for which you want to query the databases.
          schema:
            type: string
        - name: dbname
          in: path
          required: true
          description: |
            The name of the database to query the access level of.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the access level can be returned
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            You specified a different user than the one you authenticated with,
            and your user account lacks `rw` access to the `_system` database.
            Also returned if RBAC is enabled and access levels are therefore
            not used.
      tags:
        - Users
```

```curl
---
description: |
  Get the access level of a user for the `_system` database:
name: RestFetchUserDatabasePermission
---
var users = require("@arangodb/users");
var theUser="anotherAdmin@secapp";
users.save(theUser, "secret");
users.grantDatabase(theUser, "_system", "rw");

var url = "/_api/user/" + theUser + "/database/_system";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```

### Get a user's collection access level

```openapi
paths:
  /_db/{database-name}/_api/user/{user}/database/{dbname}/{collection}:
    get:
      operationId: getUserCollectionPermissions
      description: |
        Returns the collection access level for a specific collection.

        You can fetch your own access level, or you need `rw` access to the
        `_system` database to fetch the access levels of other users.

        In the Arango Contextual Data Platform with role-based access control
        (RBAC) enabled, this endpoint is not available and returns an error, as
        permissions are then managed with [role assignments](../../../../contextual-data-platform/access-control/rbac.md)
        instead of access levels.
      x-rbac-predefined-roles: []
      parameters:
        - name: database-name
          in: path
          required: true
          example: _system
          description: |
            The name of a database. Which database you use doesn't matter.
          schema:
            type: string
        - name: user
          in: path
          required: true
          description: |
            The name of the user for which you want to query the databases.
          schema:
            type: string
        - name: dbname
          in: path
          required: true
          description: |
            The name of the database to query the access level of.
          schema:
            type: string
        - name: collection
          in: path
          required: true
          description: |
            The name of the collection to query the access level of.
          schema:
            type: string
      responses:
        '200':
          description: |
            Returned if the access level can be returned
        '401':
          description: |
            The credentials are wrong, the user account is inactive, or the
            specified database doesn't exist and the user account has no default
            access to it.
        '403':
          description: |
            You specified a different user than the one you authenticated with,
            and your user account lacks `rw` access to the `_system` database.
            Also returned if RBAC is enabled and access levels are therefore
            not used.
      tags:
        - Users
```

```curl
---
description: |
  Get the access level of a user for the `_users` system collection. The result
  is `none` even though the user has read and write access to the database:
name: RestFetchUserCollectionPermission
---
var users = require("@arangodb/users");
var theUser="anotherAdmin@secapp";
users.save(theUser, "secret");
users.grantDatabase(theUser, "_system", "rw");

var url = "/_api/user/" + theUser + "/database/_system/_users";
var response = logCurlRequest('GET', url);

assert(response.code === 200);

logJsonResponse(response);
users.remove(theUser);
```
