---
title: AQL Highlighter
menuTitle: AQL Highlighter
weight: 50
description: >-
  Format AQL queries and copy them with syntax highlighting to use them in
  presentations, blog posts, and documents
---
Paste an AQL query, choose the colors that suit the background you want to place
it on, and copy the result. Only the text is colored, no background is included.
Everything happens in your browser. Your query is not sent to a server.

{{< aql-highlighter >}}
FOR u IN users
  FILTER u.age >= 18 AND u.active == true // adults only
  LET friends = (
    FOR f IN 1..1 OUTBOUND u._id GRAPH "social"
      SORT f.name
      LIMIT @max
      RETURN f.name
  )
  RETURN { name: u.name, friends }
{{< /aql-highlighter >}}

## Use the result in other applications

- **Presentations and documents**: Click **Copy with colors** and paste into
  applications like Google Slides, Google Docs, PowerPoint, or Word. If the
  colors are missing, look for a paste option like **Keep Source Formatting**,
  and don't use **Paste without formatting**.

- **WordPress and other websites**: Click **Copy HTML source code** and paste it
  into a **Custom HTML** block. If you paste a query that you copied with
  **Copy with colors**, the WordPress block editor removes the colors.

## Formatting

Click **Format** to apply the style that the examples in this documentation use:

- Every operation, such as `FILTER` and `RETURN`, starts on a new line
- Everything in the scope of a `FOR` loop or subquery is indented by two spaces
- Keywords and the names of built-in functions are in uppercase,
  `true`, `false`, and `null` in lowercase
- Lines are wrapped to 80 characters where possible

Object literals that start with a line break after the opening `{` stay on
multiple lines.

Formatting only changes whitespace, the position of comments, and the case of
the above words. It doesn't check whether the query is valid. You can use `...`
as a placeholder for parts that you want to leave out.
