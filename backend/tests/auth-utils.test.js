const test = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword } = require('../utils/passwords');
const { createAccessToken, createRefreshToken, verify } = require('../utils/authTokens');

test('password hashes are salted and verify only the matching password', () => {
  const first = hashPassword('correct horse battery staple');
  const second = hashPassword('correct horse battery staple');
  assert.notEqual(first, second);
  assert.equal(verifyPassword('correct horse battery staple', first), true);
  assert.equal(verifyPassword('wrong password', first), false);
});

test('access and refresh tokens are signed and have distinct token purposes', () => {
  const user = { _id: '507f1f77bcf86cd799439011', role: 'OPERATOR' };
  const access = verify(createAccessToken(user));
  const refresh = verify(createRefreshToken(user));
  assert.equal(access.typ, 'access');
  assert.equal(access.sub, String(user._id));
  assert.equal(refresh.typ, 'refresh');
  assert.equal(verify(`${createAccessToken(user)}x`), null);
});
