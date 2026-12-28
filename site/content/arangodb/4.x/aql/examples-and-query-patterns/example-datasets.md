---
title: Example datasets for AQL
menuTitle: Example datasets
weight: 3
description: >-
  The sample data that AQL query examples in the documentation use and how you
  can create it yourself
---
Many of the query examples in the documentation run on small sample datasets.
The name of the dataset is shown above the query and links to its description.

This page covers the datasets that are not graphs. To try out the examples,
run the code for creating the dataset in [_arangosh_](../../components/tools/arangodb-shell/_index.md).
It creates the collections in the current database. Use a separate database
if you already have collections with the same names.

## Users and Orders

The dataset is comprised of two collections, `users` and `orders`.

The `users` collection has 20 documents with the following attributes:

- `_key` (string): The user ID, like `"u101"`.
- `firstName` (string), `lastName` (string): The name of the user. Different users
  can have the same first name, last name, or even both.
- `age` (number): The age in years.
- `gender` (string): Either `"f"`, `"m"`, or `"x"`.
- `active` (boolean): Whether the user account is active. This is the case for
  16 of the users.
- `city` (string), `country` (string): Where the user lives.

The `orders` collection has 15 documents with the following attributes:

- `_key` (string): The order ID, like `"o1001"`.
- `user` (string): The document key of the user who placed the order. There are
  users with multiple orders and users without any order. One of the orders
  lacks this attribute.
- `total` (number): The total amount of the order.

Create the `users` and `orders` collections and insert the sample documents
using _arangosh_:

{{% dataset-code name="usersOrdersDataset" action="create" %}}

Remove the dataset again:

{{% dataset-code name="usersOrdersDataset" action="remove" %}}

## Books and Authors

The dataset is comprised of three collections, `authors`, `books`, and `written`.
It models the many-to-many relationship between books and authors in two ways,
with a list of authors in every book as well as with an edge collection.

The `authors` collection has three documents with the following attributes:

- `_key` (string): The author ID, like `"a101"`.
- `firstName` (string), `lastName` (string): The name of the author.

The `books` collection has three documents with the following attributes:

- `_key` (string): The book ID, like `"b101"`.
- `title` (string): The title of the book.
- `authors` (array of strings): The document keys of the authors.

The `written` edge collection has six edges that point from an author to a book,
with the following attributes:

- `_from` (string): The document identifier of the author.
- `_to` (string): The document identifier of the book.
- `pages` (string): The pages that the author wrote, like `"1-10"`.

Create the `authors` and `books` collections as well as the `written` edge
collection, and insert the sample documents using _arangosh_:

{{% dataset-code name="booksAuthorsDataset" action="create" %}}

Remove the dataset again:

{{% dataset-code name="booksAuthorsDataset" action="remove" %}}

## Observations

The dataset is comprised of a single collection called `observations`. It has
nine documents that represent measurements of two subjects over time, with the
following attributes:

- `time` (string): The date and time of the measurement.
- `subject` (string): The identifier of the observed subject, either `"st113"`
  or `"xh458"`.
- `val` (number): The measured value.

Create the `observations` collection and insert the sample documents using
_arangosh_:

{{% dataset-code name="observationsSampleDataset" action="create" %}}

Remove the dataset again:

{{% dataset-code name="observationsSampleDataset" action="remove" %}}

## Other datasets

- [Example graphs](../../graphs/example-graphs.md):
  Small graphs for trying out graph queries
- [Example datasets for ArangoSearch](../../indexes-and-search/arangosearch/example-datasets.md):
  Larger datasets for trying out search features
- [Game of Thrones dataset](../../get-started/start-using-aql/dataset.md):
  The data used in the AQL tutorial
- [ArangoDB Datasets](../../../../ecosystem/arango-datasets.md):
  A Python package for loading sample datasets
