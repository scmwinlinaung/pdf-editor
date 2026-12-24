// Post-quantum encryption subpath — PQC1 envelope + engines. Deliberately
// NOT re-exported from the root barrel or the engines barrel: importing
// here is what keeps the ML-KEM subset (~40 KB) out of every other page.
// Import explicitly: `import { encryptPqc } from '@winlinaung/pdf-toolkit/crypto'`.
export {
  ENVELOPE_MAGIC,
  ENVELOPE_VERSION,
  RECIPIENT_PASSWORD,
  RECIPIENT_XWING,
  KDF_PBKDF2_SHA256,
  DEFAULT_ITERATIONS,
  MIN_ITERATIONS,
  MAX_ITERATIONS,
  MAX_RECIPIENTS,
  isEnvelope,
  buildEnvelope,
  parseEnvelope,
  inspectEnvelope,
} from './envelope';
export type {
  EnvelopeRecipient,
  EnvelopeRecipientPassword,
  EnvelopeRecipientXwing,
  EnvelopeRecipientKem,
  EnvelopeRandomness,
  EnvelopeMeta,
  InspectedEnvelope,
} from './envelope';
export {
  RECIPIENT_KEM,
  KEM_ML_KEM_768,
  KEM_ML_KEM_1024,
  KEM_ML_KEM_768_X25519,
  KEM_ML_KEM_768_P256,
  KEM_ML_KEM_1024_P384,
  KEM_REGISTRY,
  kemById,
  kemNameById,
} from './kems';
export type { KemDefinition } from './kems';
export { XWING_KEK_LABEL, kemKekLabel, deriveKemKek } from './kdf';
export {
  EnvelopeFormatError,
  PqcUnlockError,
  PqcDataError,
} from './errors';
export {
  generateXwingKeypair,
  xwingPublicKeyFromSeed,
  keyFingerprint,
  bytesToHex,
  hexToBytes,
} from './keys';
export { encryptPqc } from './encrypt';
export type { EncryptPqcOptions } from './encrypt';
export { decryptPqc } from './decrypt';
export type { DecryptPqcOptions } from './decrypt';
