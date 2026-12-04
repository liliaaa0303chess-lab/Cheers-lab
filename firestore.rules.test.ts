/**
 * Firestore Security Rules Specification Tests (Chess Lab)
 * Validates static structural invariants and schema contracts mirrored between
 * firestore.rules, firebase-blueprint.json, and security_spec.md.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const rulesText = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(path.join(root, 'firebase-blueprint.json'), 'utf8'));

// 1. UserProfile rules & blueprint parity
const userProps = blueprint.entities.UserProfile.properties;
assert.equal(userProps.goldEffectIds.maxItems, 256);
assert.equal(userProps.disabledGoldEffects.maxItems, 256);
assert.equal(userProps.botRebellion16Unlocked.type, 'boolean');
assert.equal(userProps.botRespectUnlocked.type, 'boolean');
assert.equal(userProps.ultraRewardIds.maxItems, 64);

// 2. Default deny & verified user primitives exist
assert.match(rulesText, /allow read, write:\s*if false;/);
assert.match(rulesText, /function isVerifiedUser\(\)/);
assert.match(rulesText, /data\.goldEffectIds\.size\(\)\s*<=\s*256/);
assert.match(rulesText, /data\.disabledGoldEffects\.size\(\)\s*<=\s*256/);
assert.match(rulesText, /data\.ultraRewardIds\.size\(\)\s*<=\s*64/);

// 3. Anti-update-gap parity between isValidUserProfile and /users/{userId} update affectedKeys
for (const key of [
  'goldEffectIds',
  'disabledGoldEffects',
  'botRebellionUnlocked',
  'botRebellion16Unlocked',
  'botRespectUnlocked',
  'ultraRewardIds',
  'equippedUltraTitle',
]) {
  const occurrences = rulesText.split(`'${key}'`).length - 1;
  assert.ok(
    occurrences >= 2,
    `Expected '${key}' in both isValidUserProfile hasOnly and update affectedKeys.hasOnly (found ${occurrences})`
  );
}

// 4. LeaderboardEntry goldCoins parity across blueprint and rules
const lbProps = blueprint.entities.LeaderboardEntry.properties;
assert.equal(lbProps.goldCoins.type, 'integer');
assert.match(
  rulesText,
  /function isValidLeaderboardEntry[\s\S]*?'goldCoins'[\s\S]*?data\.goldCoins is int && data\.goldCoins >= 0 && data\.goldCoins <= 1000000/
);

console.log('firestore.rules.test.ts: all security invariants verified.');
