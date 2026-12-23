---
title: Using Joins in AQL
menuTitle: Joins
weight: 25
description: >-
  Query examples for joining documents with one-to-many and many-to-many relationships
---
The two common scenarios when you want to join documents of collections are:

- **One-to-Many**:
  You may have a `users` collection and an `orders` collection. A user can place
  many orders and you need the user information during a query about the orders.

- **Many-To-Many**:
  You may have a `authors` collection and a `books` collection. An author can write many
  books and a book can have many authors. You want to return a list of books
  with their authors. Therefore you need to join the authors and books.

Unlike many NoSQL databases, ArangoDB does support joins in AQL queries. This
is similar to the way traditional relational databases handle this. However,
because documents allow for more flexibility, joins are also more flexible.
The following sections provide solutions for common questions.

## One-To-Many

You have a collection called `users` and a collection called `orders`. A user can
place many orders but every order belongs to one user. In principle, you can embed
the user information into each order document and be happy with it:

```json
{
  "_key": "o1002",
  "total": 120,
  "user": {
    "firstName": "John",
    "lastName": "Smith",
    "city": "London"
  }
}
```

This works well for many use cases. Now assume that you have additional
information about the users and that it can change. It would be impractical to
change each and every order of a user if the user moves to a different city.
Therefore, it is a good idea to hold the user information in a separate collection.

```aql
---
name: joinOneToManyUser
description: |
  Get a single user by document identifier:
dataset: usersOrdersDataset
---
RETURN DOCUMENT("users/u101")
```

Instead of embedding the user directly in the order document, you can use
the document key of the user.

```aql
---
name: joinOneToManyOrder
description: |
  Get a single order. Its `user` attribute contains the document key of the
  user:
dataset: usersOrdersDataset
---
RETURN DOCUMENT("orders/o1002")
```

We can now join these two collections very easily.

```aql
---
name: joinOneToMany
description: |
  Get the orders with a total of more than 100 together with the users who
  placed them, by matching the `user` attribute of the orders with the `_key`
  attribute of the users:
dataset: usersOrdersDataset
---
FOR o IN orders
  FILTER o.total > 100
  FOR u IN users
    FILTER o.user == u._key
    RETURN { order: o, user: u }
```

Unlike in SQL, there is no special `JOIN` keyword. The optimizer ensures that the
primary index is used in the above query.

However, very often it is much more convenient for the client of the query if a
single document is returned, where the user information is embedded in the
order document - as in the simple example above. With AQL, you do not need
to forgo this simplification.

```aql
---
name: joinOneToManyMerge
description: |
  Embed the user in the order document with the `MERGE()` function, replacing
  the document key of the user:
dataset: usersOrdersDataset
---
FOR o IN orders
  FILTER o.total > 100
  FOR u IN users
    FILTER o.user == u._key
    RETURN MERGE(o, { user: u })
```

You can have both: the convenient representation of the result for your
client and the flexibility of joins for your data model.

## Many-To-Many

In the relational world, you need a third table to model the many-to-many
relation. In ArangoDB, you have a choice depending on the information you are
going to store and the type of questions you are going to ask.

Assume that authors are stored in one collection and books in a second. If all
you need is "who are the authors of a book", then you can easily model this as
a list attribute in the books.

If you want to store more information, for example, which author wrote which
page in a conference proceeding, or if you also want to know "which books were
written by which author", you can use edge collections. This is very similar to
the "join table" from the relational world.

The [Books and Authors](example-datasets.md#books-and-authors) dataset contains
both models so that you can compare them.

### Embedded Lists

If you only want to store the authors of a book, you can embed them as a list in
the book document. There is no need for a separate collection for the relation.

```aql
---
name: joinAuthors
description: |
  Get all authors, which are stored in one collection:
dataset: booksAuthorsDataset
---
FOR a IN authors
  RETURN a
```

```aql
---
name: joinBooks
description: |
  Get all books, which are stored in another collection and contain a list of
  author keys:
dataset: booksAuthorsDataset
---
FOR b IN books
  RETURN b
```

You can join the authors in a very similar manner given in the one-to-many section.

```aql
---
name: joinEmbeddedList
description: |
  Look up the author keys of each book in the `authors` collection and return
  the authors alongside the book:
dataset: booksAuthorsDataset
---
FOR b IN books
  LET bookAuthors = (
    FOR key IN b.authors
      FOR a IN authors
        FILTER a._key == key
        RETURN a
  )
  RETURN { book: b, authors: bookAuthors }
```

```aql
---
name: joinEmbeddedListMerge
description: |
  Embed the authors directly into the book document, replacing the list of
  author keys:
dataset: booksAuthorsDataset
---
FOR b IN books
  LET bookAuthors = (
    FOR key IN b.authors
      FOR a IN authors
        FILTER a._key == key
        RETURN a
  )
  RETURN MERGE(b, { authors: bookAuthors })
```

### Using Edge Collections

If you also want to query which books are written by a given author, embedding authors
in the book document is possible, but it is more efficient to use an edge collection.

Or if you are publishing a proceeding, then you want to store the pages the author
has written as well. This information can be stored in the edge document.

An edge collection called `written` links the authors to the books they wrote.
The `_from` attribute refers to an author and the `_to` attribute to a book.

```aql
---
name: joinEdges
description: |
  Get all edges. The `pages` attribute stores which pages of the book the author
  wrote:
dataset: booksAuthorsDataset
---
FOR w IN written
  RETURN w
```

In order to get all books with their authors, you can use a
[graph traversal](../graph-queries/traversals.md#working-with-collection-sets).

```aql
---
name: joinTraversal
description: |
  Start at each book and follow the edges in the `INBOUND` direction to get the
  authors, along with the edges that store the pages:
dataset: booksAuthorsDataset
---
FOR b IN books
  LET bookAuthors = (
    FOR author, edge IN INBOUND b written
      RETURN { author, edge }
  )
  RETURN {
    book: b.title,
    authors: bookAuthors
  }
```

```aql
---
name: joinTraversalNodes
description: |
  Return only the information about the authors. The traversal options ensure
  that each author is returned only once per book:
dataset: booksAuthorsDataset
---
FOR b IN books
  LET bookAuthors = (
    FOR author IN INBOUND b written
      OPTIONS {
        order: "bfs",
        uniqueVertices: "global"
      }
      RETURN author
  )
  RETURN {
    book: b.title,
    authors: bookAuthors
  }
```

```aql
---
name: joinTraversalMerge
description: |
  Embed the authors found by the traversal into the book document, replacing the
  list of author keys:
dataset: booksAuthorsDataset
---
FOR b IN books
  LET bookAuthors = (
    FOR author IN INBOUND b written
      OPTIONS {
        order: "bfs",
        uniqueVertices: "global"
      }
      RETURN author
  )
  RETURN MERGE(b, { authors: bookAuthors })
```

```aql
---
name: joinTraversalReverse
description: |
  Get the authors and the titles of their books by reversing the traversal
  direction to `OUTBOUND`:
dataset: booksAuthorsDataset
---
FOR a IN authors
  LET authorBooks = (
    FOR book IN OUTBOUND a written
      OPTIONS {
        order: "bfs",
        uniqueVertices: "global"
      }
      RETURN book.title
  )
  RETURN MERGE(a, { books: authorBooks })
```

## More examples

The following examples join the collections of the
[Users and Orders](example-datasets.md#users-and-orders) dataset. Each document in
the `orders` collection has a `user` attribute that contains the document key of
the user who placed the order.

### Join tuples

We start with an SQL-ish result set that has a separate tuple for each order.

```aql
---
name: joinTuples
description: |
  Return the first name of the user and the order total for every order of the
  first four active users:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  SORT u._key
  LIMIT 0, 4
  FOR o IN orders
    FILTER o.user == u._key
    RETURN {
      "user" : u.firstName,
      "orderTotal" : o.total
    }
```

We iterate over the `users` collection. Only the first four active users are
examined. For each of these users, we search for their orders. We locate the
orders by comparing the `_key` of the current user with the `user` attribute of
the `orders` documents. For each order found, we return the first name of the user
and the total of the order.

There is no result for the user *Wei* because this user doesn't have any orders.

### Horizontal lists

Note that in the above result, a user can be returned multiple times. This is the
SQL way of returning data. If this is not desired, the order totals of each user
can be returned in a horizontal list. This returns each user at most once.

```aql
---
name: joinHorizontalLists
description: |
  Return each of the first four active users once, using a subquery to create
  the list of order totals:
dataset: usersOrdersDataset
---
FOR u IN users
  FILTER u.active == true
  SORT u._key
  LIMIT 0, 4
  RETURN {
    "user" : u.firstName,
    "orderTotals" : (
      FOR o IN orders
        FILTER o.user == u._key
        RETURN o.total
    )
  }
```

In this query, we are still iterating over the users in the `users` collection
and for each matching user, we are executing a subquery to create the matching
list of orders. Users without orders are included in the result with an empty list.

### Self joins

You can also join a collection with itself.

```aql
---
name: joinSelf
description: |
  Iterate over the `users` collection twice to find pairs of users who live in
  the same city:
dataset: usersOrdersDataset
---
FOR u1 IN users
  FOR u2 IN users
    FILTER u1.city == u2.city
    FILTER u1._key < u2._key
    SORT u1.city, u1._key, u2._key
    RETURN {
      "city" : u1.city,
      "users" : [ u1.firstName, u2.firstName ]
    }
```

The second `FILTER` condition prevents that users are paired with themselves and
that each pair is returned twice, once in either order.

### Outer joins

```aql
---
name: joinOuter
description: |
  Find the users who haven't ordered anything yet:
dataset: usersOrdersDataset
---
FOR u IN users
  LET userOrders = (
    FOR o IN orders
      FILTER o.user == u._key
      RETURN 1
  )
  FILTER LENGTH(userOrders) == 0
  SORT u._key
  RETURN {
    "user" : CONCAT(u.firstName, " ", u.lastName)
  }
```

For each user, we pick the list of their orders and count them. The ones where the
count equals zero are the users without orders. Using `RETURN 1` in the subquery
saves even more precious CPU cycles and gives the optimizer more alternatives.

### Index usage

For joins in particular, you should make sure indexes can be utilized to
[speed up your queries](../execution-and-performance/explaining-queries.md).

Note that sparse indexes don't qualify for joins. Often, You also want to join
documents not containing the property you join with. However, sparse indexes
don't contain references to documents that don't contain the indexed
attributes - thus they would be missing from the join operation. For this reason,
you should provide non-sparse indexes.

The `join-index-nodes` AQL optimizer rule automatically recognizes whether a
better strategy for joining collections can be used if suitable indexes are present.

If two or more collections are joined using nested `FOR` loops and the
attributes you join on are indexed by primary indexes or persistent indexes,
then a merge join can be performed. This is possible because these indexes are
always sorted.

Note that returning document attributes from the outer loop is limited to
attributes covered by the index, or the improved join strategy cannot be used.
The outer loop can be a different `FOR` operation in the execution plan than
defined in your query.

The following example query shows an inner join between orders and users on
user ID. Each document in the `orders` collection references a `user`, and the
`users` collection stores the user ID in the `_key` attribute. The query returns
the `total` attribute of every order along with the user information:

```aql
FOR o IN orders
  FOR u IN users
    FILTER o.user == u._key
    RETURN { orderTotal: o.total, user: u }
```

The `_key` attribute is covered by the primary index of the `users` collection.
If the `orders` collection has a persistent index defined over the `user`
attribute and additionally includes the `total` attribute in
[`storedValues`](../../indexes-and-search/indexing/working-with-indexes/persistent-indexes.md#storing-additional-values-in-indexes),
then the query is eligible for a merge join. You can check the query explain
output for `JoinNode` entries:

```aql
Execution plan:
 Id   NodeType          Par     Est.   Comment
  1   SingletonNode                1   * ROOT
 10   JoinNode            ✓   500000     - JOIN
 10   JoinNode                500000       - FOR o IN orders   LET #8 = o.`total`   /* index scan (projections: `total`) */
 10   JoinNode                     1       - FOR u IN users   /* index scan + document lookup */
  6   CalculationNode     ✓   500000     - LET #4 = { "orderTotal" : #8, "user" : u }   /* simple expression */   /* collections used: u : users */
  7   ReturnNode              500000     - RETURN #4

Indexes used:
 By   Name                      Type         Collection   Unique   Sparse   Cache   Selectivity   Fields       Stored values   Ranges
 10   idx_1784521139132825600   persistent   orders       false    false    false      100.00 %   [ `user` ]   [ `total` ]     *
 10   primary                   primary      users        true     false    false      100.00 %   [ `_key` ]   [  ]            (o.`user` == u.`_key`)
```

More complex merge joins are supported as well, for example, joining three or
two-by-two collections, also with additional filters, sort and limit.
Optimizations like early pruning and late materialization may get applied.

```aql
FOR doc1 IN coll1
  FOR doc2 IN coll2
    FOR doc3 IN coll3
      FOR doc4 IN coll4
      FILTER doc1.x == doc3.y AND doc3.z IN ["foo", "bar"]
      FILTER doc2.x == doc4.y
      SORT doc4.y
      LIMIT 20
      RETURN [doc1.x, doc2.x, doc3.y, doc4.y]
```

In exceptional cases, merge joins can be slower than the regular joining strategy.
For example, if the values of two collections are interleaved, it can better to
disable the `join-index-nodes` optimizer rule. For example, in _arangosh_:

```js
db._query(
  `FOR o IN odd FOR e IN even FILTER o.val == e.val RETURN e.val`,
  { },
  { optimizer: { rules: ["-join-index-nodes"] } }
)
```

### Pitfalls

Since we're free of schemata, there is by default no way to tell the format of the
documents. If your documents don't contain an attribute, it defaults to `null`.

```aql
---
name: joinPitfallMissingAttribute
description: |
  Count the orders that don't have a `user` attribute (or have it set to
  `null`):
dataset: usersOrdersDataset
---
RETURN LENGTH(FOR o IN orders FILTER o.user == null RETURN 1)
```

This can lead to unexpected matches if the attribute you compare with is missing,
too. For example, the users in the dataset don't have an `id` attribute.
If you use it in the join condition by mistake, you compare `null` with `null`,
which is true.

```aql
---
name: joinPitfallNullMatches
description: |
  Count the matches if you use the non-existent `id` attribute by mistake. The
  order without a `user` attribute is joined with every user:
dataset: usersOrdersDataset
---
RETURN LENGTH(
  FOR u IN users
    FOR o IN orders
      FILTER o.user == u.id
      RETURN 1
)
```

With 10,000 documents that lack the attribute in each of the collections, the
result would have 100,000,000 elements and use a lot of memory and computation
time. It is generally a good idea to validate that the attributes for your join
conditions exist.

Using indexes on the attributes can speed up the operation significantly.
You can use the explain helper to validate that your query actually uses them.

If you join on the `_from` or `_to` attribute of an edge collection, the
[edge index](../../indexes-and-search/indexing/basics.md#edge-index) that ArangoDB
automatically creates can be utilized. To follow the connections between documents
over multiple steps, use [graph traversals](../graph-queries/traversals.md) instead
of joins.
