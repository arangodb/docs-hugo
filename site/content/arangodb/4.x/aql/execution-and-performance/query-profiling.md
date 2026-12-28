---
title: Profiling and Hand-Optimizing AQL queries
menuTitle: Query Profiling
weight: 20
description: >-
  For understanding the performance of specific queries, you can profile them to
  identify slow parts of query execution plans
---
ArangoDB allows you to execute your query with special instrumentation code enabled.
It provides you a query plan with detailed execution statistics.

To use this in an interactive fashion on the shell you can use
`db._profileQuery(..)` in _arangosh_. Alternatively, there is a button
_Profile_ in the Query tab of the web interface.

The printed execution plan then contains the following additional columns:

- **Calls**: The number of times this query stage was executed
- **Par**: The number of times this query stage was executed in parallel,
  or `-` if parallel execution (async prefetching) is not enabled for the stage
- **Items**: The number of temporary result rows (outputs) at this stage
- **Filtered**: The number of rows filtered away by this stage
- **Runtime [s]**: The total time spent in this stage, in seconds

Below the execution plan there are additional sections for the overall runtime
statistics and the query profile. If the query uses a vector index, there is
also a **Vector Search Statistics** section. See
[Analyze vector search performance](../../indexes-and-search/indexing/working-with-indexes/vector-indexes.md#analyze-vector-search-performance)
for details.

## Profile queries in _arangosh_

`db._profileQuery(query [, bindVars [, options]])`

Executes a query and prints the execution plan with the runtime statistics and
the query profile. The query result is not returned.

- `query` (string): The AQL query to execute and profile
- `bindVars` (object, _optional_): The bind parameters for the query
- `options` (object, _optional_): The [query sub options](../how-to-invoke-aql/with-arangosh.md#query-sub-options),
  with one additional setting:
  - `colors` (boolean, _optional_): Whether to print the output with syntax
    highlighting. You can set it to `false` to save the output to a file, for
    example. Default: `true`

The `profile` option is always set to `2` and the `allPlans` option is always turned
off, regardless of what you specify.

{{< warning >}}
The query is actually executed. If you profile a data-modification query, it
changes the data.
{{< /warning >}}

## Example: Simple AQL query

Assuming we got a collection named `coll` and insert 10000 documents
via `db._query("FOR i IN 0..9999 INSERT { value: i } INTO coll")`.

```js
---
name: 01_workWithAQL_profileQuerySimple
description: |
  Profile a simple query that filters for `value < 10` and returns 10 results:
---
~db._drop("coll");
~db._create('coll');
~db._query("FOR i IN 0..9999 INSERT { value: i } INTO coll");
~addIgnoreCollection("coll");
db._profileQuery(`
  FOR doc IN coll
    FILTER doc.value < 10
    RETURN doc`
);
```

An AQL query is essentially executed in a pipeline that chains together different
functional execution blocks. Each block gets the input rows from the parent above
it, does some processing and then outputs a certain number of output rows.

Without any detailed insight into the query execution it is impossible to tell
how many results each pipeline-block had to work on and how long this took.
By executing the query with the query profiler (`db._profileQuery()` or via
the _Profile_ button in the web interface) you can check exactly how much work
each stage had to do.

Without any indexes this query should have to perform the following operations:

1. Perform a full collection scan via a _EnumerateCollectionNode_ and outputting
   a row containing the document in `doc`.
2. Calculate the boolean expression `LET #1 = doc.value < 10` from all inputs
   via a _CalculationNode_ 
3. Filter out all input rows where `#1` is false via the _FilterNode_
4. Put the `doc` variable of the remaining rows into the result set via
   the _ResultNode_

The _EnumerateCollectionNode_ processed and returned all 10k rows (documents),
as did the _CalculationNode_. Because the AQL execution engine also uses an
internal batch size of 1000 these blocks were also called 100 times each.
The _FilterNode_ as well as the _ReturnNode_ however only ever returned 10 rows
and only had to be called once, because the result size fits within a single batch.

Let us add a persistent index on `value` to speed up the query:

```js
db.coll.ensureIndex({type:"persistent", fields:["value"]});
```

```js
---
name: 02_workWithAQL_profileQuerySimpleIndex
description: |
  Profile the same query with a persistent index over the `value` attribute:
---
~db.coll.ensureIndex({type:"persistent", fields:["value"]});
db._profileQuery(`
  FOR doc IN coll
    FILTER doc.value < 10
    RETURN doc`
);
```

This results in replacing the collection scan and filter block with an
`IndexNode`. The execution pipeline of the AQL query has become much shorter.
Also the number of rows processed by each pipeline block is only 10, because
we no longer need to look at all documents.

## Example: AQL with Subquery

```js
---
name: 03_workWithAQL_profileQuerySubquery
description: |
  Profile a query that contains a subquery, with the optimizer rules disabled:
---
~db.coll.ensureIndex({type:"persistent", fields:["value"]});
db._profileQuery(`
  LET list = (FOR doc in coll FILTER doc.value > 90 RETURN doc)
  FOR a IN list 
    FILTER a.value < 91 
    RETURN a`, {}, {optimizer:{rules:["-all"]}}
);
~removeIgnoreCollection("coll");
~db._drop("coll");
```

The resulting query profile contains a _SubqueryNode_ which has the runtime of
all its children combined.

Actually, we cheated a little. The optimizer would have completely removed the
subquery if it had not been deactivated (`rules:["-all"]`). The optimized
version would take longer in the "optimizing plan" stage, but should perform
better with a lot of results.

## Example: AQL with Aggregation

Let us try a more advanced query, using a [COLLECT](../high-level-operations/collect.md)
statement. Assume we have a user collection with each document having a city,
a username and an age attribute.

```js
---
name: 04_workWithAQL_profileQueryAggregation
description: |
  Get all age groups in buckets (0-9, 10-19, 20-29, ...), with the lowest and
  highest age and the number of users of each group:
---
~db._create('myusers');
~["berlin", "paris", "cologne", "munich", "london"].forEach((c) => { ["peter", "david", "simon", "lars"].forEach( n => db.myusers.insert({ city : c, name : n, age: Math.floor(Math.random() * 75) }) ) });
db._profileQuery(`
  FOR u IN myusers
    COLLECT ageGroup = FLOOR(u.age / 10) * 10
    AGGREGATE minAge = MIN(u.age), maxAge = MAX(u.age), len = LENGTH(u)
    RETURN {
      ageGroup, 
      minAge, 
      maxAge,
      len
    }`
);
~db._drop("myusers")
```

Without any indexes this query should have to perform the following operations:

1. Perform a full collection scan via a _EnumerateCollectionNode_ and outputting
   a row containing the document in `doc`.
2. Compute the expression `LET #1 = FLOOR(u.age / 10) * 10` for all inputs via
   a _CalculationNode_
3. Perform the aggregations via the _CollectNode_
4. Sort the resulting aggregated rows via a _SortNode_
5. Build a result value via another _CalculationNode_
6. Put the result variable into the result set via the _ResultNode_

Like within the example above, you can see that after the _CalculationNode_
stage, from the originally 20 rows only a handful remained.

## Typical AQL Performance Mistakes

With the new query profiler you should be able to spot typical performance
mistakes that we see quite often:

- Not employing indexes to speed up queries with common filter expressions
- Not using shard keys in filter statements, when it is known
  (only a cluster problem)
- Using subqueries to calculate an intermediary result, but only using a
  few results

Bad example:

```aql
LET nodes = (
  FOR n IN 1..2 ANY @startNode GRAPH 'my_graph'
    // <-- add a LIMIT 1 here
    RETURN n
)
FOR doc IN collection
  FILTER doc.value == nodes[0].value
  RETURN doc
```

Adding a `LIMIT 1` into the subquery should result in better performance,
because the traversal can be stopped after the first result instead of
computing all paths.

Another mistake is to start a graph traversal from the wrong side
(if both ends are known).

Assume we have two node collections _users_ and _products_ as well as an
edge collection _purchased_. The graph model looks like this:
`(users) <--[purchased]--> (products)`, i.e. every user is connected with an
edge in _purchased_ to zero or more _products_.

If we want to know all users that have purchased the product _playstation_
as well as products of `type` _legwarmer_ we could use this query:

```aql
FOR prod IN products
  FILTER prod.type == 'legwarmer'
  FOR v, e, p IN 2..2 OUTBOUND prod purchased
    FILTER v._key == 'playstation' // <-- last node of the path
    RETURN p.vertices[1] // <-- the user
```

This query first finds all legwarmer products and then performs a traversal
for each of them. But we could also inverse the traversal by starting of with
the known _playstation_ product. This way we only need a single traversal
to achieve the same result:

```aql
FOR v, e, p IN 2..2 OUTBOUND 'product/playstation' purchased
  FILTER v.type == 'legwarmer' // <-- last node of the path
  RETURN p.vertices[1] // <-- the user
```
