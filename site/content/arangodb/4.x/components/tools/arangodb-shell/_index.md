---
title: _arangosh_ command-line tool
menuTitle: ArangoDB Shell
weight: 5
description: >-
  The ArangoDB shell lets you access ArangoDB servers over a network connection
  using a JavaScript API
keywords:
  - command line
  - console
  - terminal
  - REPL
---
The ArangoDB shell (_arangosh_) is a command-line client tool that can be used
for administration of ArangoDB servers.

It offers a V8 JavaScript shell environment, in which you can use JS interfaces
and modules like the [`db` object](../../../develop/javascript-api/@arangodb/db-object.md) to
manage collections or run ad-hoc queries for instance, access the
[General Graph module](../../../graphs/general-graphs/_index.md) or other features.

It can be used as interactive shell (REPL) as well as to execute a JavaScript
string or file. It is not a general command line like PowerShell or Bash however.
Commands like `curl` or invocations of [ArangoDB programs and tools](../_index.md)
are not possible inside of this JS shell!
