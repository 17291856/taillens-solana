/**
 * Pure-JS Solana Base58 utilities, live Solana Mainnet JSON-RPC inspection,
 * and unsigned Solana Actions / Blink Memo transaction builder.
 */

const BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const BASE58_MAP = new Map(BASE58_ALPHABET.split('').map((c, i) => [c, i]));

export const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
export const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';

export function decodeBase58(str) {
  if (typeof str !== 'string' || str.length === 0) {
    throw new Error('Base58 input must be a non-empty string');
  }
  const bytes = [];
  for (const ch of str) {
    const val = BASE58_MAP.get(ch);
    if (val === undefined) {
      throw new Error(`Invalid Base58 character: ${ch}`);
    }
    let carry = val;
    for (let i = 0; i < bytes.length; i += 1) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const ch of str) {
    if (ch !== '1') break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

export function encodeBase58(bytes) {
  const input = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  if (input.length === 0) return '';
  const digits = [0];
  for (const byte of input) {
    let carry = byte;
    for (let i = 0; i < digits.length; i += 1) {
      carry += digits[i] << 8;
      digits[i] = carry % 58;
      carry = Math.floor(carry / 58);
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = Math.floor(carry / 58);
    }
  }
  let out = '';
  for (const byte of input) {
    if (byte !== 0) break;
    out += '1';
  }
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    out += BASE58_ALPHABET[digits[i]];
  }
  return out;
}

export function isValidSolanaAddress(address) {
  if (typeof address !== 'string' || address.length < 32 || address.length > 44) return false;
  try {
    return decodeBase58(address).length === 32;
  } catch {
    return false;
  }
}

function encodeShortVec(len) {
  const out = [];
  let rem = len;
  while (true) {
    let elem = rem & 0x7f;
    rem >>= 7;
    if (rem === 0) {
      out.push(elem);
      break;
    }
    out.push(elem | 0x80);
  }
  return out;
}

/**
 * Builds a valid unsigned legacy Solana wire transaction containing a single
 * SPL Memo instruction so wallets can sign and attest a TailLens snapshot on-chain.
 */
export function buildMemoAttestationTx({ payerPubkey, memoText, recentBlockhash }) {
  if (!isValidSolanaAddress(payerPubkey)) {
    throw new Error('Invalid payer Solana public key');
  }
  if (!isValidSolanaAddress(recentBlockhash)) {
    throw new Error('Invalid recentBlockhash');
  }
  const payerBytes = decodeBase58(payerPubkey);
  const memoProgramBytes = decodeBase58(MEMO_PROGRAM_ID);
  const blockhashBytes = decodeBase58(recentBlockhash);
  const dataBytes = new TextEncoder().encode(String(memoText).slice(0, 400));

  const message = [];
  // Message header: numRequiredSignatures=1, numReadonlySignedAccounts=0, numReadonlyUnsignedAccounts=1
  message.push(1, 0, 1);
  // Account addresses compact array (2 keys: [payer (signer, writable), memoProgram (readonly, unsigned)])
  message.push(...encodeShortVec(2));
  message.push(...payerBytes, ...memoProgramBytes);
  // Recent blockhash (32 bytes)
  message.push(...blockhashBytes);
  // Instructions compact array (1 instruction)
  message.push(...encodeShortVec(1));
  // Instruction: programIdIndex=1, accounts=[0], data=memo UTF-8
  message.push(1);
  message.push(...encodeShortVec(1), 0);
  message.push(...encodeShortVec(dataBytes.length), ...dataBytes);

  // Full wire transaction: signature count = 1, 64 zero bytes placeholder, then message
  const wire = [
    ...encodeShortVec(1),
    ...new Uint8Array(64),
    ...message,
  ];
  return Buffer.from(wire).toString('base64');
}

export function createSolanaClient(config, cache, fetchImpl = fetch) {
  async function rpcCall(method, params) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetchImpl(config.solanaRpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const err = new Error(`Solana RPC HTTP ${res.status} on ${method}`);
        err.status = res.status;
        err.isTransient = res.status === 429 || res.status >= 500;
        throw err;
      }
      const json = await res.json();
      if (json.error) {
        const err = new Error(`Solana RPC error on ${method}: ${json.error.message || 'unknown'}`);
        err.status = 502;
        err.isTransient = json.error.code === -32005 || json.error.code === 429;
        throw err;
      }
      return json.result;
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async getMintSecurityProfile(mint) {
      if (!isValidSolanaAddress(mint)) {
        throw new Error('Invalid Solana mint address');
      }
      const res = await cache.getOrFetch(`sol:mint:${mint}`, 60_000, async () => {
        const [accountRes, supplyRes, largestRes] = await Promise.allSettled([
          rpcCall('getAccountInfo', [mint, { encoding: 'jsonParsed' }]),
          rpcCall('getTokenSupply', [mint]),
          rpcCall('getTokenLargestAccounts', [mint]),
        ]);

        const accountVal = accountRes.status === 'fulfilled' ? accountRes.value?.value : null;
        const ownerProgram = accountVal?.owner || null;
        const parsedInfo = accountVal?.data?.parsed?.info || null;
        const rawExtensions = Array.isArray(parsedInfo?.extensions) ? parsedInfo.extensions : [];
        const riskyExtensions = rawExtensions
          .map((e) => e?.extension)
          .filter((ext) =>
            ['permanentDelegate', 'transferHook', 'transferFeeConfig', 'nonTransferable'].includes(ext),
          );

        const supplyVal = supplyRes.status === 'fulfilled' ? supplyRes.value?.value : null;
        const totalSupplyUi = supplyVal?.uiAmount ?? (parsedInfo?.supply && parsedInfo?.decimals !== undefined
          ? Number(parsedInfo.supply) / 10 ** Number(parsedInfo.decimals)
          : null);

        const largestList = largestRes.status === 'fulfilled' ? largestRes.value?.value || [] : [];
        const topHolders = largestList.slice(0, 10).map((h) => ({
          address: h.address,
          uiAmount: Number(h.uiAmount || 0),
          pctOfSupply:
            totalSupplyUi && totalSupplyUi > 0 ? Number(((Number(h.uiAmount || 0) / totalSupplyUi) * 100).toFixed(2)) : null,
        }));

        const top10ConcentrationPct =
          totalSupplyUi && totalSupplyUi > 0 && largestList.length > 0
            ? Number(
                Math.min(
                  100,
                  (largestList.slice(0, 10).reduce((acc, h) => acc + Number(h.uiAmount || 0), 0) / totalSupplyUi) * 100,
                ).toFixed(2),
              )
            : null;

        const mintAuthority = parsedInfo ? parsedInfo.mintAuthority ?? null : undefined;
        const freezeAuthority = parsedInfo ? parsedInfo.freezeAuthority ?? null : undefined;

        return {
          mint,
          rpcAvailable: Boolean(parsedInfo),
          tokenProgram:
            ownerProgram === TOKEN_2022_PROGRAM_ID
              ? 'Token-2022'
              : ownerProgram === SPL_TOKEN_PROGRAM_ID
                ? 'SPL Token'
                : ownerProgram || 'Unknown',
          decimals: parsedInfo?.decimals ?? supplyVal?.decimals ?? null,
          totalSupplyUi,
          mintAuthority: mintAuthority === undefined ? null : mintAuthority,
          mintAuthorityRevoked: mintAuthority === undefined ? null : mintAuthority === null,
          freezeAuthority: freezeAuthority === undefined ? null : freezeAuthority,
          freezeAuthorityRevoked: freezeAuthority === undefined ? null : freezeAuthority === null,
          extensions: rawExtensions.map((e) => e?.extension).filter(Boolean),
          riskyExtensions,
          top10ConcentrationPct,
          topHolders: topHolders.slice(0, 5),
        };
      });

      return {
        data: res.value,
        meta: {
          source: 'Solana Mainnet JSON-RPC',
          endpoint: config.solanaRpcUrl,
          fetchedAt: res.fetchedAt,
          cached: res.cached,
          stale: res.stale,
        },
      };
    },

    async getWalletSplHoldings(walletAddress) {
      if (!isValidSolanaAddress(walletAddress)) {
        throw new Error('Invalid Solana wallet address');
      }
      const res = await cache.getOrFetch(`sol:wallet:${walletAddress}`, 30_000, async () => {
        const [balRes, splRes, t22Res] = await Promise.all([
          rpcCall('getBalance', [walletAddress]),
          rpcCall('getTokenAccountsByOwner', [
            walletAddress,
            { programId: SPL_TOKEN_PROGRAM_ID },
            { encoding: 'jsonParsed' },
          ]),
          rpcCall('getTokenAccountsByOwner', [
            walletAddress,
            { programId: TOKEN_2022_PROGRAM_ID },
            { encoding: 'jsonParsed' },
          ]).catch(() => ({ value: [] })),
        ]);

        const solBalance = Number(balRes?.value || 0) / 1e9;
        const accounts = [...(splRes?.value || []), ...(t22Res?.value || [])];
        const byMint = new Map();

        for (const acc of accounts) {
          const info = acc?.account?.data?.parsed?.info;
          const amount = Number(info?.tokenAmount?.uiAmount || 0);
          const mint = info?.mint;
          if (!mint || amount <= 0) continue;
          const prev = byMint.get(mint);
          byMint.set(mint, {
            mint,
            uiAmount: (prev?.uiAmount || 0) + amount,
            decimals: info?.tokenAmount?.decimals ?? 0,
            program: acc?.account?.owner === TOKEN_2022_PROGRAM_ID ? 'Token-2022' : 'SPL Token',
          });
        }

        return {
          walletAddress,
          solBalance,
          tokens: [...byMint.values()],
        };
      });

      return {
        data: res.value,
        meta: {
          source: 'Solana Mainnet JSON-RPC',
          endpoint: config.solanaRpcUrl,
          fetchedAt: res.fetchedAt,
          cached: res.cached,
          stale: res.stale,
        },
      };
    },

    async getLatestBlockhash() {
      const result = await rpcCall('getLatestBlockhash', [{ commitment: 'confirmed' }]);
      return result?.value?.blockhash;
    },
  };
}
