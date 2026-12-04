import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildMemoAttestationTx,
  decodeBase58,
  encodeBase58,
  isValidSolanaAddress,
  MEMO_PROGRAM_ID,
} from '../src/services/solana.mjs';
import { SAMPLE_BLOCKHASH, SAMPLE_MINT, SAMPLE_WALLET } from './fixtures.mjs';

test('Base58 encode/decode roundtrips 32-byte Solana addresses', () => {
  assert.equal(isValidSolanaAddress(SAMPLE_MINT), true);
  assert.equal(isValidSolanaAddress(MEMO_PROGRAM_ID), true);
  assert.equal(isValidSolanaAddress('not-a-solana-address'), false);
  assert.equal(isValidSolanaAddress('0x1234567890abcdef'), false);

  const bytes = decodeBase58(SAMPLE_MINT);
  assert.equal(bytes.length, 32);
  assert.equal(encodeBase58(bytes), SAMPLE_MINT);
});

test('buildMemoAttestationTx emits a valid unsigned legacy Solana wire transaction', () => {
  const memo = 'TailLens|TAIL|score=88|Data by CoinGecko API';
  const b64 = buildMemoAttestationTx({
    payerPubkey: SAMPLE_WALLET,
    memoText: memo,
    recentBlockhash: SAMPLE_BLOCKHASH,
  });

  const wire = Buffer.from(b64, 'base64');
  // Byte 0: sig count = 1; Bytes 1..64: empty signature placeholder (64 zero bytes)
  assert.equal(wire[0], 1);
  assert.equal(wire.subarray(1, 65).every((b) => b === 0), true);
  // Header starts at byte 65: [1, 0, 1, 2, ...]
  assert.equal(wire[65], 1);
  assert.equal(wire[66], 0);
  assert.equal(wire[67], 1);
  assert.equal(wire[68], 2);
  // Memo UTF-8 text is embedded at the end of the wire transaction
  assert.ok(wire.toString('utf8').includes(memo));
});
