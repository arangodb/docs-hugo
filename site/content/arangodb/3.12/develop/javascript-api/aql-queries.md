---
title: The `@arangodb/aql/queries` module of the JavaScript API
menuTitle: '@arangodb/aql/queries'
weight: 20
description: >-
  The query module provides the infrastructure for working with currently
  running AQL queries via _arangosh_
---
`const queries = require('@arangodb/aql/queries')`

## Properties

`queries.properties()` Returns the servers current query tracking configuration.

```js
---
name: QUERY_01_propertyOfQueries
description: |
  Get the current configuration, then lower the thresholds for slow queries to
  one second:
---
var queries = require("@arangodb/aql/queries");
queries.properties();
queries.properties({slowQueryThreshold: 1});
queries.properties({slowStreamingQueryThreshold: 1});
```

## Currently running queries

```js
---
name: QUERY_02_listQueries
description: |
  Get the list of currently running queries. The example starts a query in a
  non-blocking fashion first so that there is one:
---
~var queries = require("@arangodb/aql/queries");
var theQuery = "FOR sleepLong IN 1..5 LET sleepLonger = SLEEP(1) RETURN sleepLong";
arango.POST("/_api/cursor", {query: theQuery}, {"X-Arango-Async":true});
~var listQueryAttempts = 0;
~while (true) {
~  if (queries.current().filter(q => q.query === theQuery).length > 0) {
~    break;
~  }
~  listQueryAttempts++;
~  if (listQueryAttempts > 60) {
~    throw new Error("timeout waiting for query to be listed as running");
~  }
~  internal.sleep(1);
~}
queries.current();
```

## Slow queries

The function returns the last AQL queries that exceeded the slow query threshold as an array.

```js
---
name: QUERY_03_listSlowQueries
description: |
  Get the list of slow AQL queries:
---
~var queries = require("@arangodb/aql/queries");
~queries.clearSlow();
~queries.properties({slowQueryThreshold: 1});
~db._query("FOR i IN 1..3 LET pause = SLEEP(@seconds) RETURN i", { seconds: 0.5 });
queries.slow();
```

## Clear slow queries

```js
---
name: QUERY_04_clearSlowQueries
description: |
  Clear the list of slow AQL queries:
---
~var queries = require("@arangodb/aql/queries");
queries.clearSlow();
queries.slow();
```

## Kill

```js
---
name: QUERY_05_killQueries
description: |
  Kill a running AQL query:
---
~var queries = require("@arangodb/aql/queries");
~var theQuery = "FOR sleepLong IN 1..4 LET sleepLonger = SLEEP(1) RETURN sleepLong";
~arango.POST("/_api/cursor", {query: theQuery}, {"X-Arango-Async":true});
~var listQueryAttempts = 0;
~while (true) {
~  if (queries.current().filter(q => q.query === theQuery).length > 0) {
~    break;
~  }
~  listQueryAttempts++;
~  if (listQueryAttempts > 60) {
~    throw new Error("timeout waiting for query to be listed as running");
~  }
~  internal.sleep(1);
~}
var runningQueries = queries.current().filter(q => q.query === theQuery);
~assert(runningQueries.length > 0);
queries.kill(runningQueries[0].id);
```
