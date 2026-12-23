---
title: _arangosh_ Details
menuTitle: Details
weight: 10
description: >-
  The behavior and configuration of the ArangoDB Shell
---
## Interaction

You can paste multiple lines into _arangosh_, given the first line ends with an
opening brace.

```js
---
name: shellPaste
description: |
  Run a loop that spans multiple lines:
---
for (var i = 0; i < 10; i ++) {
  require("@arangodb").print("Hello world " + i + "!\n");
}
```

To load your own JavaScript code into the current JavaScript interpreter context,
use the load command:

```js
require("internal").load("/tmp/test.js")     // <- Linux / macOS
require("internal").load("c:\\tmp\\test.js") // <- Windows
```

You can exit _arangosh_ using the key combination {{< kbd "Ctrl D" >}} or by
typing `quit` and hitting {{< kbd "Return" >}}.

## Shell Output

The ArangoDB shell prints the output of the last evaluated expression
by default.

```js
---
name: lastExpressionResult
description: |
  Calculate a number and print the result:
---
42 * 23
```

In order to prevent printing the result of the last evaluated expression,
the expression result can be captured in a variable.

```js
---
name: lastExpressionResultCaptured
description: |
  Assign the result to the `calculationResult` variable to not print it:
---
var calculationResult = 42 * 23
```

There is also the `print` function to explicitly print out values in the
ArangoDB shell.

```js
---
name: printFunction
description: |
  Print an object:
---
print({ a: "123", b: [1,2,3], c: "test" });
```

By default, the ArangoDB shell uses a pretty printer when JSON documents are
printed. This ensures documents are printed in a human-readable way.

```js
---
name: usingToArray
description: |
  Create a collection called `five`, save five documents, and print them all:
---
db._create("five")
for (var i = 0; i < 5; i++) {
  db.five.save({value:i});
}
db.five.toArray()
~db._drop("five");
```

While the pretty-printer produces nice looking results, it needs a lot of
screen space for each document. Sometimes a more dense output might be better.
In this case, the pretty printer can be turned off using the command
`stop_pretty_print()`.

To turn on pretty printing again, use the `start_pretty_print()` command.

## Escaping

In AQL, escaping is done traditionally with the backslash character: `\`.
As seen above, this leads to double backslashes when specifying Windows paths.
_arangosh_ requires another level of escaping, also with the backslash character.
It adds up to four backslashes that need to be written in _arangosh_ for a single
literal backslash (`c:\tmp\test.js`):

```js
db._query('RETURN "c:\\\\tmp\\\\test.js"')
```

You can use [bind variables](../../../aql/how-to-invoke-aql/with-arangosh.md) to
mitigate this:

```js
var somepath = "c:\\tmp\\test.js"
db._query(aql`RETURN ${somepath}`)
```

## Database Wrappers

_arangosh_ provides the [`db` object](../../../develop/javascript-api/@arangodb/db-object.md)
by default, and this object can be used for switching to a different database
and managing collections inside the current database.

```js
---
name: shellHelp
description: |
  List the available methods of the `db` object:
---
db._help(); 
```

The _arangosh_ implementation of the `db` object wraps HTTP requests
to ArangoDB's [HTTP API](../../../develop/http-api/_index.md).
The _arangod_ implementation provides JavaScript wrappers around ArangoDB's
native C++ implementation and is used by [Foxx](../../../develop/foxx-microservices/_index.md)
and other server-side JavaScript contexts.

It means that the following code performs around 100k HTTP requests when using
the _arangosh_ implementation, whereas the _arangod_ implementation writes to the
database system directly and therefore requires less time and the CPU usage is
lower. The code basically produces the same results with both:

```js
for (var i = 0; i < 100000; i++) {
  db.test.save({ name: { first: "Jan" }, count: i});
}
```

You should avoid making excessive calls like this when using _arangosh_ and
instead save batches of documents in fewer HTTP requests:

```js
var batch = [];
for (var i = 0; i < 100000; i++) {
  batch.push({ name: { first: "Jan" }, count: i});
  if (batch.length >= 1000) {
    db.test.save(batch);
    batch = [];
  }
}
if (batch.length > 0) {
  db.test.save(batch);
}
```

## Using *arangosh* via Unix shebang mechanisms

In Unix operating systems, you can start scripts by specifying the interpreter in the first line of the script.
This is commonly called `shebang` or `hash bang`. You can also do that with _arangosh_, i.e. create `~/test.js`:

```sh
#!/usr/bin/arangosh --javascript.execute 
require("internal").print("hello world")
db._query("FOR x IN test RETURN x").toArray()
```

Note that the first line has to end with a blank in order to make it work.
Mark it executable to the OS: 

```sh
> chmod a+x ~/test.js
```

and finally try it out:

```sh
> ~/test.js
```

## Shell Configuration

_arangosh_ looks for a user-defined startup script named `.arangosh.rc` in the
user's home directory on startup. The home directory is likely at `/home/<username>/`
on Unix/Linux, and is determined on Windows by peeking into the environment variables
`%HOMEDRIVE%` and `%HOMEPATH%`. 

If the file `.arangosh.rc` is present in the home directory, _arangosh_ executes
the contents of this file inside the global scope.

You can use this to define your own extra variables and functions that you need often.
For example, you could put the following into the `.arangosh.rc` file in your home
directory:

```js
// "var" keyword avoided intentionally...
// otherwise "timed" would not survive the scope of this script
global.timed = function (cb) {
  console.time("callback");
  cb();
  console.timeEnd("callback");
};
```

This makes a function named `timed` available in _arangosh_ in the global scope.

You can now start _arangosh_ and invoke the function like this:

```js
timed(function () { 
  for (var i = 0; i < 1000; ++i) {
    db.test.save({ value: i }); 
  }
});
```

Please keep in mind that, if present, the `.arangosh.rc` file needs to contain valid
JavaScript code. If you want any variables in the global scope to survive you need to
omit the `var` keyword for them. Otherwise, the variables are only visible inside
the script itself, but not outside.
