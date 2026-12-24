// PQC1 envelope format v1 — the post-quantum container behind
// pdfeditor.asia's "Post-Quantum Encrypt". Byte-identical to the TypeScript
// twin in packages/pdf-toolkit/src/crypto/envelope.ts; CHANGE THE FORMAT
// ONLY IN BOTH FILES AT ONCE (spec lives at the top of each file).
//
// This file is the sync, dependency-light half of the format: constants,
// types, fail-closed parsing and the header-only inspector. Building and
// opening envelopes needs AES-GCM + PBKDF2, which are async — see pqc.dart.
//
// Layout (big-endian; content AAD = bytes[0 .. ciphertextOffset)):
//   magic "PQC1" | version u8=1 | recipientCount u8 (1..8)
//   per recipient: type u8 (1=password, 2=xwing, 3=kem)
//     password: kdfId u8=1 | iterations u32 | saltLen u8=16 | salt(16)
//               | wrapNonce(12) | wrapLen u16=48 | wrappedCEK(48)
//     xwing:    keyFp(8) | kemCt(1120) | wrapNonce(12) | wrapLen u16=48
//               | wrappedCEK(48)
//     kem:      kemId u8 | keyFp(8) | kemCtLen u16 | kemCt(kemCtLen)
//               | wrapNonce(12) | wrapLen u16=48 | wrappedCEK(48)
//   metaLen u16 | meta JSON {"name": "..."} (plaintext, authenticated)
//   contentNonce(12) | AES-256-GCM(CEK, contentNonce, plaintext, AAD) ct||tag

// Names deliberately mirror the TypeScript twin's constants (single source
// of truth for both implementations, byte-for-byte parity).
// ignore_for_file: constant_identifier_names
import 'dart:convert';
import 'dart:typed_data';

import 'package:post_quantum_cryptography/post_quantum_cryptography.dart';

import 'errors.dart';

const String ENVELOPE_MAGIC = 'PQC1';
const int ENVELOPE_VERSION = 1;
const int RECIPIENT_PASSWORD = 1;
const int RECIPIENT_XWING = 2;
const int RECIPIENT_KEM = 3;
const int KDF_PBKDF2_SHA256 = 1;
const int DEFAULT_ITERATIONS = 600000; // OWASP 2023 recommendation
const int MIN_ITERATIONS = 1000;
const int MAX_ITERATIONS = 10000000;
const int SALT_LEN = 16;
const int CEK_LEN = 32;
const int MAX_RECIPIENTS = 8;
const int MAX_META_LEN = 4096;
const int KEY_FP_LEN = 8;
const int XWING_CT_LEN = 1120; // ml_kem768_x25519 ciphertext
const int NONCE_LEN = 12;
const int TAG_LEN = 16;
const int MIN_CIPHER_LEN = TAG_LEN + 1;

// Envelope-local KEM ids for recipient type 3 — a cross-language contract,
// never renumber (mirrors packages/pdf-toolkit/src/crypto/kems.ts).
const int KEM_ML_KEM_768 = 1;
const int KEM_ML_KEM_1024 = 2;
const int KEM_ML_KEM_768_X25519 =
    3; // general-form X-Wing (encrypt keeps emitting type 2)
const int KEM_ML_KEM_768_P256 = 4; // RESERVED — post_quantum_cryptography ≥ 0.4
const int KEM_ML_KEM_1024_P384 =
    5; // RESERVED — post_quantum_cryptography ≥ 0.4

/// Wire-format facts about a KEM id. [implemented] is false for reserved ids
/// the parser must fail closed on until the crypto package ships them.
class KemSpec {
  final int id;
  final String name;
  final int ctLen;
  final bool implemented;
  const KemSpec({
    required this.id,
    required this.name,
    required this.ctLen,
    required this.implemented,
  });
}

final List<KemSpec> kemSpecs = [
  KemSpec(
      id: KEM_ML_KEM_768,
      name: 'ML-KEM-768',
      ctLen: mlKem768.cipherTextLength,
      implemented: true),
  KemSpec(
      id: KEM_ML_KEM_1024,
      name: 'ML-KEM-1024',
      ctLen: mlKem1024.cipherTextLength,
      implemented: true),
  const KemSpec(
      id: KEM_ML_KEM_768_X25519,
      name: 'ML-KEM-768-X25519 (X-Wing)',
      ctLen: 1120, // HybridKem.cipherTextLength
      implemented: true),
  KemSpec(
      id: KEM_ML_KEM_768_P256,
      name: 'ML-KEM-768-P256',
      ctLen: mlKem768P256.cipherTextLength,
      implemented: true),
  KemSpec(
      id: KEM_ML_KEM_1024_P384,
      name: 'ML-KEM-1024-P384',
      ctLen: mlKem1024P384.cipherTextLength,
      implemented: true),
];

/// Look up a KEM by envelope kemId. Throws [PqcEnvelopeException] for
/// unknown or reserved (not-yet-implemented) ids — the parser fails closed.
KemSpec kemSpecById(int kemId) {
  for (final spec in kemSpecs) {
    if (spec.id == kemId) {
      if (!spec.implemented) {
        _fail('${spec.name} requires a newer post_quantum_cryptography');
      }
      return spec;
    }
  }
  _fail('Unknown KEM id $kemId');
}

bool _asciiEquals(List<int> bytes, String s) {
  if (bytes.length != s.length) return false;
  for (var i = 0; i < s.length; i++) {
    if (bytes[i] != s.codeUnitAt(i)) return false;
  }
  return true;
}

/// Quick container check: magic + minimum length, no parsing.
bool isEnvelope(List<int> bytes) =>
    bytes.length >= 4 + 2 && _asciiEquals(bytes.sublist(0, 4), ENVELOPE_MAGIC);

/// A recipient as recorded in a parsed envelope.
sealed class ParsedRecipient {
  const ParsedRecipient();
}

class ParsedPasswordRecipient extends ParsedRecipient {
  final int iterations;
  final Uint8List salt;
  final Uint8List wrapNonce;
  final Uint8List wrappedCek;
  const ParsedPasswordRecipient({
    required this.iterations,
    required this.salt,
    required this.wrapNonce,
    required this.wrappedCek,
  });
}

class ParsedXwingRecipient extends ParsedRecipient {
  final Uint8List keyFp;
  final Uint8List kemCt;
  final Uint8List wrapNonce;
  final Uint8List wrappedCek;
  const ParsedXwingRecipient({
    required this.keyFp,
    required this.kemCt,
    required this.wrapNonce,
    required this.wrappedCek,
  });
}

class ParsedKemRecipient extends ParsedRecipient {
  final int kemId;
  final Uint8List keyFp;
  final Uint8List kemCt;
  final Uint8List wrapNonce;
  final Uint8List wrappedCek;
  const ParsedKemRecipient({
    required this.kemId,
    required this.keyFp,
    required this.kemCt,
    required this.wrapNonce,
    required this.wrappedCek,
  });
}

/// A fully parsed envelope. [aad] is the body's AEAD associated data:
/// bytes[0 .. ciphertextOffset).
class ParsedEnvelope {
  final int version;
  final String name;
  final List<ParsedRecipient> recipients;
  final Uint8List contentNonce;
  final Uint8List aad;
  final Uint8List ciphertext;
  const ParsedEnvelope({
    required this.version,
    required this.name,
    required this.recipients,
    required this.contentNonce,
    required this.aad,
    required this.ciphertext,
  });
}

class InspectedRecipient {
  final String type; // 'password' | 'xwing' | 'kem'
  final String? keyFpHex;
  final int? kemId;
  final String? kemName;
  const InspectedRecipient(this.type,
      [this.keyFpHex, this.kemId, this.kemName]);
}

/// Header-only look (no keys needed) — powers "this file unlocks with …" UIs.
class InspectedEnvelope {
  final int version;
  final String name;
  final List<InspectedRecipient> recipients;
  const InspectedEnvelope({
    required this.version,
    required this.name,
    required this.recipients,
  });
}

Never _fail(String m) => throw PqcEnvelopeException(m);

/// Parse and validate a PQC1 envelope. Fail-closed: every field is checked,
/// truncation anywhere throws [PqcEnvelopeException].
ParsedEnvelope parseEnvelope(List<int> input) {
  final bytes = input is Uint8List ? input : Uint8List.fromList(input);
  if (bytes.length < 4 + 1 + 1) {
    _fail('File is too short to be an encrypted container');
  }
  if (!_asciiEquals(bytes.sublist(0, 4), ENVELOPE_MAGIC)) {
    _fail('Not a quantum-encrypted container');
  }
  if (bytes[4] != ENVELOPE_VERSION) {
    _fail('Unsupported envelope version ${bytes[4]}');
  }
  final count = bytes[5];
  if (count < 1 || count > MAX_RECIPIENTS) {
    _fail('Invalid recipient count $count');
  }

  final r = _Reader(bytes, o: 6);
  final recipients = <ParsedRecipient>[];
  for (var i = 0; i < count; i++) {
    r.need(1, 'recipient record');
    final type = r.u8();
    if (type == RECIPIENT_PASSWORD) {
      r.need(1 + 4 + 1, 'password record');
      final kdfId = r.u8();
      if (kdfId != KDF_PBKDF2_SHA256) _fail('Unsupported KDF $kdfId');
      final iterations = r.u32();
      if (iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
        _fail('Invalid iteration count');
      }
      final saltLen = r.u8();
      if (saltLen != SALT_LEN) _fail('Unsupported salt length $saltLen');
      r.need(SALT_LEN + NONCE_LEN + 2, 'password record');
      final salt = r.take(SALT_LEN);
      final wrapNonce = r.take(NONCE_LEN);
      final wrapLen = r.u16();
      if (wrapLen != CEK_LEN + TAG_LEN) _fail('Invalid wrap length');
      r.need(wrapLen, 'wrapped key');
      final wrappedCek = r.take(wrapLen);
      recipients.add(ParsedPasswordRecipient(
        iterations: iterations,
        salt: salt,
        wrapNonce: wrapNonce,
        wrappedCek: wrappedCek,
      ));
    } else if (type == RECIPIENT_XWING) {
      r.need(KEY_FP_LEN + XWING_CT_LEN + NONCE_LEN + 2, 'key record');
      final keyFp = r.take(KEY_FP_LEN);
      final kemCt = r.take(XWING_CT_LEN);
      final wrapNonce = r.take(NONCE_LEN);
      final wrapLen = r.u16();
      if (wrapLen != CEK_LEN + TAG_LEN) _fail('Invalid wrap length');
      r.need(wrapLen, 'wrapped key');
      final wrappedCek = r.take(wrapLen);
      recipients.add(ParsedXwingRecipient(
        keyFp: keyFp,
        kemCt: kemCt,
        wrapNonce: wrapNonce,
        wrappedCek: wrappedCek,
      ));
    } else if (type == RECIPIENT_KEM) {
      r.need(1 + KEY_FP_LEN + 2 + NONCE_LEN + 2, 'kem record');
      final kemId = r.u8();
      final spec = kemSpecById(kemId); // _fail()s on unknown/reserved ids
      final keyFp = r.take(KEY_FP_LEN);
      final kemCtLen = r.u16();
      if (kemCtLen != spec.ctLen) {
        _fail('Invalid ${spec.name} ciphertext length $kemCtLen');
      }
      r.need(kemCtLen, 'kem ciphertext');
      final kemCt = r.take(kemCtLen);
      r.need(NONCE_LEN + 2, 'kem record');
      final wrapNonce = r.take(NONCE_LEN);
      final wrapLen = r.u16();
      if (wrapLen != CEK_LEN + TAG_LEN) _fail('Invalid wrap length');
      r.need(wrapLen, 'wrapped key');
      final wrappedCek = r.take(wrapLen);
      recipients.add(ParsedKemRecipient(
        kemId: kemId,
        keyFp: keyFp,
        kemCt: kemCt,
        wrapNonce: wrapNonce,
        wrappedCek: wrappedCek,
      ));
    } else {
      _fail('Unknown recipient type $type');
    }
  }

  r.need(2, 'metadata length');
  final metaLen = r.u16();
  if (metaLen > MAX_META_LEN) _fail('Metadata too large');
  r.need(metaLen, 'metadata');
  final metaBytes = r.take(metaLen);
  final name = _parseName(metaBytes);

  r.need(NONCE_LEN, 'content nonce');
  final contentNonce = r.take(NONCE_LEN);
  final aad = Uint8List.sublistView(bytes, 0, r.o);
  final ciphertext = Uint8List.sublistView(bytes, r.o);
  if (ciphertext.length < MIN_CIPHER_LEN) _fail('Encrypted body is too short');
  return ParsedEnvelope(
    version: bytes[4],
    name: name,
    recipients: recipients,
    contentNonce: contentNonce,
    aad: aad,
    ciphertext: ciphertext,
  );
}

String _parseName(Uint8List metaBytes) {
  try {
    final obj = jsonDecode(utf8.decode(metaBytes));
    if (obj is! Map) _fail('Corrupt envelope metadata');
    final name = obj['name'];
    if (name is! String || name.isEmpty || name.length > 255) {
      _fail('Corrupt envelope metadata');
    }
    return name;
  } on PqcEnvelopeException {
    rethrow;
  } catch (_) {
    _fail('Corrupt envelope metadata');
  }
}

/// Header-only inspector: what unlock methods the file accepts, with no
/// keys involved. Mirrors inspectEnvelope() in the TypeScript twin.
InspectedEnvelope inspectEnvelope(List<int> input) {
  final env = parseEnvelope(input);
  return InspectedEnvelope(
    version: env.version,
    name: env.name,
    recipients: env.recipients.map((rec) {
      if (rec is ParsedXwingRecipient) {
        return InspectedRecipient('xwing', bytesToHex(rec.keyFp));
      }
      if (rec is ParsedKemRecipient) {
        return InspectedRecipient('kem', bytesToHex(rec.keyFp), rec.kemId,
            kemSpecById(rec.kemId).name);
      }
      return const InspectedRecipient('password');
    }).toList(),
  );
}

class _Reader {
  final Uint8List b;
  int o;
  _Reader(this.b, {this.o = 0});

  void need(int n, String what) {
    if (o + n > b.length) _fail('Truncated $what');
  }

  int u8() => b[o++];
  int u16() {
    final v = (b[o] << 8) | b[o + 1];
    o += 2;
    return v;
  }

  int u32() {
    final v = (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3];
    o += 4;
    return v;
  }

  Uint8List take(int n) {
    final out = Uint8List.fromList(b.sublist(o, o + n));
    o += n;
    return out;
  }
}
