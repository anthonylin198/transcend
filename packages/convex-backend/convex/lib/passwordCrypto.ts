import { scrypt } from "hash-wasm";

// Lucia's Scrypt parameters. The hex salt string is passed through as-is so
// hashes created by earlier Convex Auth versions keep verifying.
const SCRYPT_COST_FACTOR = 16384;
const SCRYPT_BLOCK_SIZE = 16;
const SCRYPT_PARALLELISM = 1;
const SCRYPT_HASH_LENGTH = 64;
const SALT_BYTES = 16;

async function derivePasswordKey(password: string, salt: string) {
  return await scrypt({
    password: password.normalize("NFKC"),
    salt,
    costFactor: SCRYPT_COST_FACTOR,
    blockSize: SCRYPT_BLOCK_SIZE,
    parallelism: SCRYPT_PARALLELISM,
    hashLength: SCRYPT_HASH_LENGTH,
    outputType: "hex",
  });
}

function createSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(SALT_BYTES)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) {
    return false;
  }

  let mismatch = 0;
  for (let i = 0; i < left.length; i++) {
    mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return mismatch === 0;
}

function isHex(value: string) {
  return value.length > 0 && /^[0-9a-f]+$/i.test(value);
}

export const passwordCrypto = {
  hashSecret: async (password: string) => {
    const salt = createSalt();
    return `${salt}:${await derivePasswordKey(password, salt)}`;
  },
  verifySecret: async (password: string, hash: string) => {
    const separator = hash.indexOf(":");
    if (separator <= 0 || separator === hash.length - 1) {
      return false;
    }

    const salt = hash.slice(0, separator);
    const key = hash.slice(separator + 1);
    if (!isHex(salt) || !isHex(key)) {
      return false;
    }

    return constantTimeEqual(
      await derivePasswordKey(password, salt),
      key.toLowerCase(),
    );
  },
};
