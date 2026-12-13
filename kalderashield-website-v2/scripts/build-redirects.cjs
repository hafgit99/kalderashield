#!/usr/bin/env node
'use strict';

/**
 * Writes deploy/nginx/redirects.conf from scripts/legacy-redirects.cjs.
 *
 * The rules are generated rather than hand-written so that the nginx config,
 * the coverage check in check-v2.cjs and the table that describes the change
 * are the same thing. A hand-written rule that nobody tests is how a site
 * replacement loses its old URLs one section at a time.
 */

const fs = require('node:fs');
const path = require('node:path');
const { nginxRedirects } = require('./legacy-redirects.cjs');

const ROOT = path.resolve(__dirname, '..');
const target = path.join(ROOT, 'deploy', 'nginx', 'redirects.conf');

fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, nginxRedirects(), 'utf8');
console.log(`wrote ${path.relative(ROOT, target)}`);
