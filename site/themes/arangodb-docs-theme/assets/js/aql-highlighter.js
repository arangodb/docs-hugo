/*
 * AQL highlighter: turns a query into syntax-highlighted text to paste into
 * other applications, see the aql-highlighter shortcode. theme.js only loads
 * this file on pages that use the shortcode.
 *
 * Everything runs in the browser, queries are not sent anywhere.
 */
window.AqlHighlighter = (function () {
  "use strict";

  /*
   * Lexer: a port of the AQL lexer of Chroma, which Hugo uses for the code
   * blocks (lexers/embedded/arangodb_aql.xml in github.com/alecthomas/chroma).
   * The rules are tried in order. The frontend tests compare the result with
   * the code blocks of the docs, so they fail if Chroma's lexer changes.
   *
   * Simplifications that make no difference for the colors: Chroma has a list of
   * the AQL functions, but any name in front of a parenthesis is a function call
   * (and new functions work, too). It also has a class per number format, and
   * splits numbers like 10.5 in two.
   */
  const RULES = [
    ["", /\s+/iys],
    ["c1", /\/\/[^\n]*/iys],
    ["cm", /\/\*(?:.*?\*\/|.*$)/iys],
    ["m", /0b[01]+|0x[0-9a-f]+|(?:(?:0|[1-9][0-9]*)(?:\.[0-9]+)?|\.[0-9]+)(?:e[-+]?[0-9]+)?/iys],
    ["vg", /@@(?:_+[a-z0-9]+[a-z0-9_]*|[a-z0-9][a-z0-9_]*)/iys],
    ["nv", /@(?:_+[a-z0-9]+[a-z0-9_]*|[a-z0-9][a-z0-9_]*)/iys],
    ["o", /=~|!~|[=!<>]=?|[%?:/*+-]|\.\.|&&|\|\|/iys],
    ["p", /[.,(){}[\]]/iys],
    ["nf", /[a-z0-9][a-z0-9_]*(?:::[a-z0-9_]+)+(?=\s*\()/iys],
    ["kp", /(?<=\bWITH\s+)COUNT(?=\s+INTO\b)/iys],
    ["kp", /(?:KEEP|PRUNE|SEARCH|TO)\b|OPTIONS(?=\s*\{)/iys],
    ["kr", /(?:AGGREGATE|ALL|ALL_SHORTEST_PATHS|AND|ANY|ASC|AT LEAST|COLLECT|DESC|DISTINCT|FILTER|FOR|GRAPH|IN|INBOUND|INSERT|INTO|K_PATHS|K_SHORTEST_PATHS|LIKE|LIMIT|NONE|NOT|OR|OUTBOUND|REMOVE|REPLACE|RETURN|SHORTEST_PATH|SORT|UPDATE|UPSERT|WITH|WINDOW)\b/iys],
    ["kd", /LET\b/iys],
    ["kc", /(?:true|false|null)\b/iys],
    ["bp", /(?:CURRENT|NEW|OLD)\b/ys],
    ["s2", /"(?:\\.|[^"\\])*(?:"|\\?$)/iys],
    ["s1", /'(?:\\.|[^'\\])*(?:'|\\?$)/iys],
    ["nl", /#\d+\b/iys],
    ["nf", /(?:\$?|_+)[a-z]+[_a-z0-9]*(?=\s*\()/iys],
    ["n", /(?:\$?|_+)[a-z]+[_a-z0-9]*/iys],
    ["n", /`(?:\\.|[^`\\])*(?:`|\\?$)/iys],
    ["n", /´(?:\\.|[^´\\])*(?:´|\\?$)/iys],
    ["err", /./iyus],
  ];

  /** Split a query into tokens { cls, text }, cls being the CSS class of Chroma ("" for whitespace). */
  function tokenize(query) {
    const tokens = [];
    let pos = 0;
    while (pos < query.length) {
      for (const [cls, regex] of RULES) {
        regex.lastIndex = pos;
        const match = regex.exec(query);
        if (match && match[0]) {
          tokens.push({ cls, text: match[0] });
          pos += match[0].length;
          break;
        }
      }
    }
    return tokens;
  }

  /*
   * Formatter: only changes whitespace and the case of keywords, constants, and
   * function names. The query is not parsed fully. If the outcome doesn't have
   * the same tokens as the input, it is rejected (see format()).
   */
  const WIDTH = 80;
  const CLAUSES = new Set(["FOR", "LET", "FILTER", "SORT", "LIMIT", "COLLECT", "RETURN", "INSERT",
    "UPDATE", "REPLACE", "REMOVE", "UPSERT", "WINDOW", "SEARCH", "PRUNE"]);
  // Parts of an operation that move to the next line if they don't fit
  const CLAUSE_PARTS = new Set(["OPTIONS", "GRAPH", "AGGREGATE", "KEEP", "WITH"]);
  const CLOSING = { "(": ")", "[": "]", "{": "}" };

  // Layout primitives like in Prettier. A group is printed on a single line if
  // it fits, otherwise the lines directly in it become line breaks.
  const LINE = { type: "line", flat: " " };
  const SOFTLINE = { type: "line", flat: "" };
  const HARDLINE = { type: "line", hard: true };
  const BLANKLINE = { type: "line", hard: true, blank: true };
  const indent = content => ({ type: "indent", content });
  const group = (content, broken) => ({ type: "group", content, broken: broken || hasForcedBreak(content) });
  // Text that starts on a new line only if it doesn't fit on the current one
  const fill = content => ({ type: "fill", content });
  // Line comments go to the end of the line, whatever else is still added to it
  const lineSuffix = text => ({ type: "suffix", text });

  function hasForcedBreak(doc) {
    if (typeof doc === "string") return doc.includes("\n");
    if (Array.isArray(doc)) return doc.some(hasForcedBreak);
    return !!(doc.hard || doc.broken || doc.type === "suffix" || (doc.content && hasForcedBreak(doc.content)));
  }

  /** The width of a doc on a single line, Infinity if it cannot be on one. */
  function flatWidth(doc) {
    if (hasForcedBreak(doc)) return Infinity;
    if (typeof doc === "string") return doc.length;
    if (Array.isArray(doc)) return doc.reduce((sum, part) => sum + flatWidth(part), 0);
    if (doc.type === "line") return doc.flat.length;
    return flatWidth(doc.content) + (doc.type === "fill" ? 1 : 0);
  }

  /** The width of what follows a group on the same line, up to the next possible line break. */
  function restWidth(stack) {
    let width = 0;
    const walk = (doc, flat) => { // Returns true at a line break
      if (typeof doc === "string") {
        width += doc.length;
        return false;
      }
      if (Array.isArray(doc)) return doc.some(part => walk(part, flat));
      if (doc.type === "suffix") return false;
      if (doc.type === "fill") return true;
      if (doc.type === "line") {
        if (!flat) return true;
        width += doc.flat.length;
        return false;
      }
      return walk(doc.content, flat);
    };
    for (let i = stack.length - 1; i >= 0; i--) {
      if (walk(stack[i].doc, stack[i].flat)) break;
    }
    return width;
  }

  function print(root) {
    let out = "";
    let column = 0;
    let suffix = "";
    const write = text => {
      out += text;
      const lastBreak = text.lastIndexOf("\n");
      column = lastBreak < 0 ? column + text.length : text.length - lastBreak - 1;
    };
    const breakLine = (level, blank) => {
      out = (out + suffix).trimEnd() + (blank ? "\n\n" : "\n") + " ".repeat(level);
      suffix = "";
      column = level;
    };
    const stack = [{ doc: root, level: 0, flat: false }];
    while (stack.length) {
      const { doc, level, flat } = stack.pop();
      if (typeof doc === "string") {
        write(doc);
      } else if (Array.isArray(doc)) {
        for (let i = doc.length - 1; i >= 0; i--) stack.push({ doc: doc[i], level, flat });
      } else if (doc.type === "indent") {
        stack.push({ doc: doc.content, level: level + 2, flat });
      } else if (doc.type === "suffix") {
        if (suffix) breakLine(level + 2);
        suffix = " " + doc.text;
      } else if (doc.type === "group") {
        const fits = !doc.broken && column + flatWidth(doc.content) + restWidth(stack) <= WIDTH;
        stack.push({ doc: doc.content, level, flat: fits });
      } else if (doc.type === "fill") {
        const fits = !suffix && (flat || column + 1 + flatWidth(doc.content) + restWidth(stack) <= WIDTH);
        if (fits) write(" ");
        else breakLine(level);
        stack.push({ doc: doc.content, level, flat });
      } else if (doc.hard || !flat) {
        breakLine(level, doc.blank);
      } else {
        write(doc.flat);
      }
    }
    return (out + suffix).trim();
  }

  const isBracket = node => !!node && !!node.children;
  const isKeyword = (node, ...names) => !!node && node.kind === "keyword" && (!names.length || names.includes(node.text));
  const isSymbol = (node, ...symbols) => !!node && node.kind === "symbol" && symbols.includes(node.text);
  // Whether a value ends with this token, so that an operator has to follow
  const endsOperand = node => isBracket(node) || (!!node && node.kind === "operand") || isSymbol(node, ")", "]", "}");

  const unexpected = text => new Error(`Unexpected ${text.length > 30 ? text.slice(0, 30) + "…" : text}`);

  /** Attach the comments to the other tokens, classify these, and fix their case. */
  function prepareTokens(query) {
    const tokens = [];
    let comments = [];
    let newlines = 0;
    let adjacent = false; // No whitespace or comment since the last token
    for (const { cls, text } of tokenize(query)) {
      const previous = tokens[tokens.length - 1];
      if (cls === "" || cls === "c1" || cls === "cm") adjacent = false;
      if (cls === "") {
        newlines += text.split("\n").length - 1;
        continue;
      }
      if (cls === "err" && text !== "…") throw unexpected(text);
      if (cls === "cm" && !/^\/\*.*\*\/$/s.test(text)) throw new Error("A comment is not closed");
      if (/^["'`´]/.test(text) && !/^(.)(?:\\.|[^\\])*\1$/s.test(text)) throw new Error("A quote mark is not closed");
      if (cls === "c1" || cls === "cm") {
        const comment = { text: text.trimEnd(), line: cls === "c1", blank: newlines > 1, ownLine: newlines > 0 };
        if (previous && !newlines && !comments.length) previous.trailing.push(comment);
        else comments.push(comment);
        newlines = 0;
        continue;
      }
      if (adjacent && /\w$/.test(previous.text) && /^\w/.test(text)) throw unexpected(text); // Like 1a or 007
      tokens.push({ cls, text, spaceBefore: !adjacent, leading: comments, trailing: [], blank: newlines > 1, newline: newlines > 0 });
      adjacent = true;
      comments = [];
      newlines = 0;
    }
    return { tokens, comments };
  }

  function classifyTokens(tokens) {
    const result = [];
    tokens.forEach((token, i) => {
      const previous = result[result.length - 1];
      const next = tokens[i + 1];
      const upper = token.text.toUpperCase();
      const isName = previous && (previous.text === "." || (/^[{,]$/.test(previous.text) && next && next.text === ":"));
      const isCall = !!next && next.text === "(";
      const noComments = !token.leading.length && previous && !previous.trailing.length;
      if (token.text === "…") {
        token.kind = "operand";
        token.placeholder = true;
      } else if (token.cls === "o" || token.cls === "p") {
        token.kind = "symbol";
        // Placeholder ... for omitted parts
        if (token.text === "." && noComments && isSymbol(previous, "..") && !token.spaceBefore) {
          Object.assign(previous, { kind: "operand", placeholder: true, text: "...", trailing: token.trailing });
          return;
        }
        // Shorthand ternary operator and [**]
        if (noComments && previous.kind === "symbol"
            && ((previous.text === "?" && token.text === ":") || (/^\*+$/.test(previous.text) && token.text === "*"))) {
          previous.text += token.text;
          previous.trailing = token.trailing;
          return;
        }
      } else if (isName || /^[`´]/.test(token.text)) {
        token.kind = "operand";
      } else if (token.cls === "kc") {
        token.kind = "operand";
        token.text = token.text.toLowerCase();
      } else if ((token.cls === "kr" || token.cls === "kd") && !(upper === "LIKE" && isCall && !endsOperand(previous))) {
        token.kind = "keyword";
        token.text = upper;
      } else if (/^(?:KEEP|PRUNE|SEARCH|TO|OPTIONS)$/.test(upper) && (previous ? endsOperand(previous) : !isCall)) {
        // Not reserved. Two operands cannot follow each other, so it's not a name.
        // At the start, it's an excerpt of a query
        token.kind = "keyword";
        token.text = upper;
      } else if (upper === "COUNT" && isKeyword(previous, "WITH") && next && /^INTO$/i.test(next.text)) {
        token.kind = "keyword";
        token.text = upper;
      } else if (upper === "LEAST" && previous && /^AT$/i.test(previous.text) && noComments) {
        previous.kind = "keyword";
        previous.text = "AT LEAST";
        previous.trailing = token.trailing;
        return;
      } else {
        token.kind = "operand";
        // User-defined functions are left alone
        if (isCall && !token.text.includes("::")) token.text = upper;
        token.call = isCall;
      }
      result.push(token);
    });
    return result;
  }

  /** Nest the tokens in brackets: { open, children, close }. */
  function buildTree(tokens) {
    const root = { children: [] };
    const stack = [root];
    for (const token of tokens) {
      const current = stack[stack.length - 1];
      if (token.kind === "symbol" && CLOSING[token.text]) {
        const bracket = { open: token, children: [], close: null };
        current.children.push(bracket);
        stack.push(bracket);
      } else if (isSymbol(token, ")", "]", "}")) {
        if (!current.open || CLOSING[current.open.text] !== token.text) throw unexpected(token.text);
        current.close = token;
        stack.pop();
      } else {
        current.children.push(token);
      }
    }
    if (stack.length > 1) throw new Error(`The bracket ${stack[stack.length - 1].open.text} is not closed`);
    return root.children;
  }

  /** Values need an operator or comma in between, unless it's not a query or multiple ones. */
  function checkOperands(nodes) {
    nodes.forEach((node, i) => {
      const previous = nodes[i - 1];
      if (!endsOperand(previous) || !(endsOperand(node) || isSymbol(node, "!"))) return;
      if (previous.placeholder || node.placeholder) return;
      if (isBracket(node) && (node.open.text === "[" || (node.open.text === "(" && previous.call))) return;
      throw unexpected(firstToken(node).text);
    });
  }

  const firstToken = node => isBracket(node) ? node.open : node;

  function commentLines(comments) {
    return comments.map((comment, i) => [i ? (comment.blank ? BLANKLINE : HARDLINE) : "", comment.text]);
  }

  /** The text of a token with its comments. */
  function tokenDoc(token) {
    const doc = [];
    if (token.leading.length) {
      const inline = !token.newline && !token.leading[token.leading.length - 1].line;
      doc.push(commentLines(token.leading), inline ? " " : token.blank ? BLANKLINE : HARDLINE);
    }
    doc.push(token.text, trailingDoc(token));
    return doc;
  }

  /** The comments that follow a token on the same line. */
  function trailingDoc(token) {
    return token.trailing.map(comment => [
      comment.line ? lineSuffix(comment.text) : " " + comment.text,
      !comment.line && /^[([]$/.test(token.text) ? " " : "",
    ]);
  }

  function split(nodes, isSeparator) {
    const parts = [{ separator: null, nodes: [] }];
    nodes.forEach((node, i) => {
      if (isSeparator(node, i)) parts.push({ separator: node, nodes: [] });
      else parts[parts.length - 1].nodes.push(node);
    });
    return parts;
  }

  function bracketDoc(bracket, previous) {
    const { open, children, close } = bracket;
    const closing = [
      close.leading.length ? indent([HARDLINE, commentLines(close.leading)]) : "",
      close.leading.length ? HARDLINE : "",
    ];
    const end = close.text;
    const after = trailingDoc(close); // Not in the group, so that it doesn't get broken
    const start = tokenDoc(open);
    if (!children.length) return [start, closing, end, after];

    if (open.text === "(" && isKeyword(children[0]) && (CLAUSES.has(children[0].text) || children[0].text === "WITH")) {
      const clauses = splitClauses(children);
      const single = clauses.length === 1 && !isKeyword(children[0], "FOR");
      const edge = single && !close.leading.length ? SOFTLINE : HARDLINE;
      return [group([start, indent([edge, clausesDoc(clauses)]), close.leading.length ? closing : edge, end]), after];
    }

    checkOperands(children);
    // Array operators like [*], [* FILTER ... ], and [? ... ], and indexed access
    if (open.text === "[" && endsOperand(previous)) {
      if (isSymbol(children[0], "?") || /^\*+$/.test(children[0].text || "")) {
        const parts = split(children.slice(1), node => isKeyword(node, "FILTER", "LIMIT", "RETURN"));
        const content = parts.map(({ separator, nodes }) => {
          if (!separator) return nodes.length ? [" ", listDoc(nodes)] : "";
          return [LINE, tokenDoc(separator), " ", listDoc(nodes)];
        });
        const edge = close.leading.length ? closing : parts.length > 1 ? SOFTLINE : "";
        return [group([start, tokenDoc(children[0]), indent(content), edge, end]), after];
      }
      return [start, listDoc(children), closing, end, after];
    }

    const items = split(children, node => isSymbol(node, ","));
    const only = items.length === 1 && items[0].nodes.length === 1 && items[0].nodes[0];
    if (open.text === "(" && only && !close.leading.length
        && (isBracket(only) || !(only.leading.length || only.trailing.length))) {
      return [start, nodesDoc(items[0].nodes), end, after];
    }
    const isObject = open.text === "{";
    const edge = isObject ? LINE : SOFTLINE;
    // Long arrays of plain values, like embeddings, don't get a line per value
    const isPlainArray = open.text === "[" && items.length > 1 && items.every(({ nodes }) =>
      nodes.length <= 2 && nodes.every(node => !isBracket(node) && /^(?:m|s.|kc|o|err)$/.test(node.cls) && !node.leading.length));
    const content = items.map(({ separator, nodes }) => {
      const item = isObject ? propertyDoc(nodes) : expressionDoc(nodes);
      if (!separator) return item;
      if (!nodes.length) return tokenDoc(separator); // Trailing comma
      return [tokenDoc(separator), isPlainArray ? fill(item) : [LINE, item]];
    });
    // Objects that start on a new line in the input stay expanded
    const expanded = isObject && firstToken(children[0]).newline;
    return [group([start, indent([edge, content]), close.leading.length ? closing : edge, end], expanded), after];
  }

  function propertyDoc(nodes) {
    const colon = nodes.findIndex(node => isSymbol(node, ":", "?"));
    if (colon < 0 || nodes[colon].text !== ":") return expressionDoc(nodes);
    return [nodesDoc(nodes.slice(0, colon)), tokenDoc(nodes[colon]), " ", expressionDoc(nodes.slice(colon + 1))];
  }

  /** An expression that breaks before the ternary or logical operators of the lowest precedence. */
  function expressionDoc(nodes) {
    const question = nodes.findIndex(node => isSymbol(node, "?"));
    if (question > 0) {
      let depth = 0;
      const colon = nodes.findIndex((node, i) => {
        if (i < question) return false;
        if (isSymbol(node, "?")) depth++;
        else if (isSymbol(node, ":")) depth--;
        return depth === 0;
      });
      if (colon > 0) {
        return group([
          expressionDoc(nodes.slice(0, question)),
          indent([
            LINE, tokenDoc(nodes[question]), " ", expressionDoc(nodes.slice(question + 1, colon)),
            LINE, tokenDoc(nodes[colon]), " ", expressionDoc(nodes.slice(colon + 1)),
          ]),
        ]);
      }
    }
    for (const [word, symbol] of [["OR", "||"], ["AND", "&&"]]) {
      const parts = split(nodes, node => isKeyword(node, word) || isSymbol(node, symbol));
      if (parts.length > 1) {
        const [first, ...rest] = parts;
        return group([
          expressionDoc(first.nodes),
          indent(rest.map(part => [LINE, tokenDoc(part.separator), " ", expressionDoc(part.nodes)])),
        ]);
      }
    }
    return nodesDoc(nodes);
  }

  /** Nodes on a single line, with the spaces between them. */
  function nodesDoc(nodes) {
    return nodes.map((node, i) => {
      const previous = nodes[i - 1];
      const doc = isBracket(node) ? bracketDoc(node, previous) : tokenDoc(node);
      if (!previous) return doc;
      const isUnary = isSymbol(previous, "!") || (isSymbol(previous, "-", "+") && !endsOperand(nodes[i - 2]));
      const isAccess = isSymbol(previous, ".", "..") || isSymbol(node, ".", "..");
      const isCallOrIndex = isBracket(node) && ((node.open.text === "(" && previous.call) || (node.open.text === "[" && endsOperand(previous)));
      return isUnary || isAccess || isCallOrIndex ? doc : [" ", doc];
    });
  }

  /** Comma-separated expressions outside of brackets, filling the lines. */
  function listDoc(nodes) {
    return split(nodes, node => isSymbol(node, ",")).map(({ separator, nodes: item }) =>
      separator ? [tokenDoc(separator), indent(fill(expressionDoc(item)))] : expressionDoc(item));
  }

  /** Split a (sub)query into its operations. */
  function splitClauses(nodes) {
    const clauses = [];
    nodes.forEach((node, i) => {
      const current = clauses[clauses.length - 1];
      const isStart = !current
        || (isKeyword(node) && CLAUSES.has(node.text) && !isKeyword(nodes[i - 1], "UPSERT"))
        || (isKeyword(node, "OPTIONS") && isKeyword(current[0], "SEARCH", "PRUNE"))
        || (isKeyword(node, "AGGREGATE") && isKeyword(current[0], "WINDOW"));
      if (isStart) clauses.push([node]);
      else current.push(node);
    });
    return clauses;
  }

  function clauseDoc(nodes) {
    // A comment at the end doesn't need to break anything
    const lastNode = nodes[nodes.length - 1];
    const last = isBracket(lastNode) ? lastNode.close : lastNode;
    const after = trailingDoc(last);
    last.trailing = [];

    const operation = isKeyword(nodes[0]) ? nodes[0].text : "";
    const parts = split(nodes.slice(operation ? 1 : 0), node =>
      isKeyword(node) && (CLAUSE_PARTS.has(node.text) || (operation === "COLLECT" && node.text === "INTO")));
    // WITH COUNT INTO belongs together
    for (let i = parts.length - 1; i > 0; i--) {
      if (isKeyword(parts[i].separator, "INTO") && isKeyword(parts[i - 1].nodes[0], "COUNT")) {
        parts[i - 1].nodes.push(parts[i].separator, ...parts[i].nodes);
        parts.splice(i, 1);
      }
    }
    if (operation) parts[0].separator = nodes[0];
    // Graph queries have a start node followed by edge collections
    if (operation !== "FOR") parts.forEach(part => checkOperands(part.nodes));
    const docs = parts.map(({ separator, nodes: content }, i) => {
      let doc = separator ? tokenDoc(separator) : "";
      if (content.length) {
        const items = split(content, node => isSymbol(node, ","));
        if (items.length > 1 && isKeyword(separator, "COLLECT", "AGGREGATE", "SORT")) {
          doc = [doc, group(indent(items.map(item =>
            [item.separator ? tokenDoc(item.separator) : "", LINE, expressionDoc(item.nodes)])))];
        } else {
          doc = [doc, separator ? " " : "", listDoc(content)];
        }
      }
      if (!i) return doc;
      // UPDATE ... WITH { ... }: break the object instead
      if (isKeyword(separator, "WITH") && isBracket(content[0])) return [" ", doc];
      return indent(fill(doc));
    });
    return [docs, after];
  }

  function clausesDoc(clauses) {
    // Everything that follows a FOR operation is in its scope
    const [first, ...rest] = clauses;
    if (!first) return "";
    const doc = clauseDoc(first);
    if (!rest.length) return doc;
    const token = firstToken(rest[0][0]);
    const blank = token.leading.length ? token.leading[0].blank : token.blank;
    const following = [blank ? BLANKLINE : HARDLINE, clausesDoc(rest)];
    return [doc, isKeyword(first[0], "FOR") ? indent(following) : following];
  }

  // What must not change: all tokens except for the case of unquoted words, and the comments
  function fingerprint(query) {
    const code = [];
    const comments = [];
    for (const { cls, text } of tokenize(query)) {
      if (cls === "c1" || cls === "cm") comments.push(text.trimEnd());
      else if (cls !== "") code.push(/^["'`´@]/.test(text) ? text : text.toLowerCase().replace(/\s+/g, "\0"));
    }
    return code.join("\0") + "\0\0" + comments.join("\0");
  }

  /** Format a query like the examples in the docs. Throws an error if that's not possible. */
  function format(query) {
    query = query.replace(/\r\n?/g, "\n");
    const { tokens, comments } = prepareTokens(query);
    const doc = clausesDoc(splitClauses(buildTree(classifyTokens(tokens))));
    const formatted = print(comments.length
      ? [doc, tokens.length ? (comments[0].blank ? BLANKLINE : HARDLINE) : "", commentLines(comments)]
      : doc);
    if (fingerprint(formatted) !== fingerprint(query)) throw new Error("The query is not supported");
    return formatted;
  }

  /*
   * Output
   */
  const escapeHtml = text => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

  function tokenStyle(style) {
    return `color: ${style.color};`
      + (style.bold ? " font-weight: bold;" : "")
      + (style.italic ? " font-style: italic;" : "");
  }

  function highlight(query, palette) {
    return tokenize(query).map(({ cls, text }) =>
      cls ? `<span style="${tokenStyle(palette[cls])}">${escapeHtml(text)}</span>` : escapeHtml(text)).join("");
  }

  /** The source code of an HTML element, e.g. for an HTML block in a CMS. */
  function toHtml(query, palette, font) {
    return `<pre style="font-family: ${escapeHtml(font)}; background: none;"><code style="font-family: inherit; background: none;">`
      + `${highlight(query, palette)}</code></pre>`;
  }

  /**
   * HTML for the clipboard, for office applications like PowerPoint, Word, and
   * Google Docs and Slides. In the form that code editors use: an element per
   * line and non-breaking spaces, because white-space is ignored. The font is
   * set for all text because it's not always inherited.
   */
  function toRichText(query, palette, font) {
    const fontStyle = `font-family: ${escapeHtml(font)};`;
    const lines = [""];
    for (const { cls, text } of tokenize(query)) {
      const style = cls ? `${fontStyle} ${tokenStyle(palette[cls])}` : fontStyle;
      // Comments and strings can span multiple lines
      text.split("\n").forEach((part, i) => {
        if (i) lines.push("");
        if (!part) return;
        let content = part.replace(/\t/g, "    ").replace(/ (?= )/g, "\u00a0");
        if (!lines[lines.length - 1]) content = content.replace(/^ /, "\u00a0");
        lines[lines.length - 1] += `<span style="${style}">${escapeHtml(content)}</span>`;
      });
    }
    return `<div style="${fontStyle}">${lines.map(line => line ? `<div>${line}</div>` : "<br>").join("")}</div>`;
  }

  /** Text copied from websites or slides can have non-breaking spaces, which AQL doesn't support. */
  function toPlainText(query) {
    return tokenize(query).map(({ cls, text }) => cls ? text : text.replace(/[^\S\n]/g, char => char === "\t" ? char : " ")).join("");
  }

  /*
   * User interface
   */
  function init(root) {
    const input = root.querySelector(".aql-highlighter-input");
    const preview = root.querySelector(".aql-highlighter-preview");
    const status = root.querySelector(".aql-highlighter-status");
    const palettes = JSON.parse(root.querySelector(".aql-highlighter-palettes").textContent);
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-code").trim().replace(/"/g, "'");

    const paletteName = () => root.querySelector(".aql-highlighter-palette input:checked").value;
    const query = () => toPlainText(input.value).trimEnd();

    function showStatus(message, isError) {
      status.textContent = message;
      status.classList.toggle("error", !!isError);
    }

    function render() {
      const name = paletteName();
      preview.dataset.palette = name;
      preview.innerHTML = highlight(query(), palettes[name]);
      root.querySelectorAll("[data-action]").forEach(button => { button.disabled = !query(); });
    }

    const actions = {
      format() {
        let formatted;
        try {
          formatted = format(query());
        } catch (e) {
          showStatus(`Cannot format the query. ${e.message}.`, true);
          return;
        }
        if (formatted !== input.value) {
          // Unlike setting the value, this can be undone with the keyboard
          input.focus();
          input.select();
          if (!document.execCommand("insertText", false, formatted)) input.value = formatted;
          render();
        }
        showStatus("Formatted");
      },
      async copy() {
        const type = (mime, text) => ({ [mime]: new Blob([text], { type: mime }) });
        await navigator.clipboard.write([new ClipboardItem({
          ...type("text/html", toRichText(query(), palettes[paletteName()], font)),
          ...type("text/plain", query()),
        })]);
        showStatus("Copied with colors");
      },
      async "copy-html"() {
        await navigator.clipboard.writeText(toHtml(query(), palettes[paletteName()], font));
        showStatus("Copied HTML source code");
      },
    };

    root.addEventListener("click", async event => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      try {
        await actions[button.dataset.action]();
      } catch (e) {
        console.error(e);
        showStatus("Cannot access the clipboard", true);
      }
    });
    input.addEventListener("input", () => {
      showStatus("");
      render();
    });
    root.querySelector(".aql-highlighter-palette").addEventListener("change", render);
    render();
    root.classList.add("ready");
  }

  return { init, tokenize, format, toHtml, toRichText, toPlainText };
})();
