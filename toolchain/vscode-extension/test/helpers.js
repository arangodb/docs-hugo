'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SITE = path.join(__dirname, '..', '..', '..', 'site');
const CONTENT = path.join(SITE, 'content');

/** All pages of the documentation */
function* pages() {
  for (const name of fs.readdirSync(CONTENT, { recursive: true })) {
    if (!name.endsWith('.md')) continue;
    const file = path.join(CONTENT, name);
    yield { name, file, text: fs.readFileSync(file, 'utf8') };
  }
}

module.exports = { SITE, CONTENT, pages };
