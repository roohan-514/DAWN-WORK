#!/usr/bin/env node
/* Print the SHA-256 hash to paste into public/js/owner.js (OWNER_HASH).
   usage: node tools/hash_pass.mjs [passphrase]
   default passphrase: dawn-owner-2026                                  */
import { createHash } from 'node:crypto';

const pass = process.argv[2] ?? 'dawn-owner-2026';
const hex = createHash('sha256').update(pass, 'utf8').digest('hex');
console.log('passphrase : ' + pass);
console.log('OWNER_HASH : ' + hex);
console.log('');
console.log('Paste into owner.js ->  const OWNER_HASH=\'' + hex + '\';');
