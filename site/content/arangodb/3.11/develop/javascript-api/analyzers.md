---
title: The `@arangodb/analyzers` module of the JavaScript API
menuTitle: '@arangodb/analyzers'
weight: 15
description: >-
  The analyzers module provides a JavaScript interface for managing ArangoSearch
  Analyzers
---
The JavaScript API can be accessed via the `@arangodb/analyzers` module from
both server-side and client-side code (_arangosh_, Foxx):

```js
var analyzers = require("@arangodb/analyzers");
```

See [Analyzers](../../indexes-and-search/analyzers.md) for general information and
details about the attributes.

## Analyzer Module Methods

### Create an Analyzer

```js
var analyzer = analyzers.save(<name>, <type>[, <properties>[, <features>]])
```

Create a new Analyzer with custom configuration in the current database.

- **name** (string): name for identifying the Analyzer later
- **type** (string): the kind of Analyzer to create
- **properties** (object, _optional_): settings specific to the chosen *type*.
  Most types require at least one property, so this may not be optional
- **features** (array, _optional_): array of strings with names of the features
  to enable
- returns **analyzer** (object): Analyzer object, also if an Analyzer with the
  same settings exists already. An error is raised if the settings mismatch
  or if they are invalid

```js
---
name: analyzerCreate
description: |
  Create an Analyzer that splits comma-separated values into tokens, with all
  features enabled:
---
var analyzers = require("@arangodb/analyzers");
analyzers.save("csv", "delimiter", { "delimiter": "," }, ["frequency", "norm", "position"]);
~analyzers.remove("csv");
```

### Get an Analyzer

```js
var analyzer = analyzers.analyzer(<name>)
```

Get an Analyzer by the name, stored in the current database. The name can be
prefixed with `_system::` to access Analyzers stored in the `_system` database.

- **name** (string): name of the Analyzer to find
- returns **analyzer** (object\|null): Analyzer object if found, else `null`

```js
---
name: analyzerByName
description: |
  Get the built-in `text_en` Analyzer:
---
var analyzers = require("@arangodb/analyzers");
analyzers.analyzer("text_en");
```

### List all Analyzers

```js
var analyzerArray = analyzers.toArray()
```

List all Analyzers available in the current database.

- returns **analyzerArray** (array): array of Analyzer objects

```js
---
name: analyzerList
description: |
  List all Analyzers, including the built-in ones:
---
var analyzers = require("@arangodb/analyzers");
analyzers.toArray();
```

### Remove an Analyzer

```js
analyzers.remove(<name> [, <force>])
```

Delete an Analyzer from the current database.

- **name** (string): name of the Analyzer to remove
- **force** (bool, _optional_): remove Analyzer even if in use by a View.
  Default: `false`
- returns nothing: no return value on success, otherwise an error is raised

```js
---
name: analyzerRemove
description: |
  Remove a custom Analyzer:
---
var analyzers = require("@arangodb/analyzers");
~analyzers.save("csv", "delimiter", { "delimiter": "," }, []);
analyzers.remove("csv");
```

## Analyzer Object Methods

Individual Analyzer objects expose getter accessors for the aforementioned
definition attributes (see [Create an Analyzer](#create-an-analyzer)).

### Get Analyzer Name

```js
var name = analyzer.name()
```

- returns **name** (string): name of the Analyzer

```js
---
name: analyzerName
description: |
  Get the name of an Analyzer:
---
var analyzers = require("@arangodb/analyzers");
analyzers.analyzer("text_en").name();
```

### Get Analyzer Type

```js
var type = analyzer.type()
```

- returns **type** (string): type of the Analyzer

```js
---
name: analyzerType
description: |
  Get the type of an Analyzer:
---
var analyzers = require("@arangodb/analyzers");
analyzers.analyzer("text_en").type();
```

### Get Analyzer Properties

```js
var properties = analyzer.properties()
```

- returns **properties** (object): *type*-dependent properties of the Analyzer

```js
---
name: analyzerProperties
description: |
  Get the properties of an Analyzer:
---
var analyzers = require("@arangodb/analyzers");
analyzers.analyzer("text_en").properties();
```

### Get Analyzer Features

```js
var features = analyzer.features()
```

- returns **features** (array): array of strings with the features of the Analyzer

```js
---
name: analyzerFeatures
description: |
  Get the features of an Analyzer:
---
var analyzers = require("@arangodb/analyzers");
analyzers.analyzer("text_en").features();
```
