// Post-quantum encrypt/decrypt over the PQC1 envelope (see envelope.dart
// for the byte format). These are the FIRST ASYNC operations in this
// package — PBKDF2 at 600 000 iterations must not block a host app's UI
// isolate, so everything here returns Futures. Envelopes are byte-identical
// to the TypeScript twin in packages/pdf-toolkit/src/crypto/.

// Names deliberately mirror the TypeScript twin's constants.
// ignore_for_file: constant_identifier_names
import 'dart:convert';
import 'dart:typed_data';

import 'package:cryptography/cryptography.dart';
// both packages export an `Hmac` — this file only ever means AES-PBKDF2's
import 'package:post_quantum_cryptography/post_quantum_cryptography.dart'
    hide Hmac;

import 'envelope.dart';
import 'errors.dart';

/// KEK label for X-Wing recipients — must match the TypeScript twin's
/// `XWING_KEK_LABEL` (shake256(label || sharedSecret) → 32 bytes).
const String XWING_KEK_LABEL = 'pqc-envelope-v1/xwing-kek';

final AesGcm _aesGcm = AesGcm.with256bits();

/// A recipient to encrypt for. Mirrors the TypeScript `EnvelopeRecipient`:
/// encrypting "to yourself" takes the 32-byte X-Wing SECRET key — the
/// public key is derived from it locally.
sealed class PqcRecipient {
  const PqcRecipient();
}

class RecipientPassword extends PqcRecipient {
  final String password;
  final int? iterations;
  const RecipientPassword(this.password, {this.iterations});
}

class RecipientXwing extends PqcRecipient {
  final Uint8List secretKey;
  const RecipientXwing(this.secretKey);
}

/// Everything random in an envelope, injectable so goldens rebuild it
/// byte-for-byte. Lists are consumed in recipient order.
class PqcRandomness {
  final Uint8List? cek;
  final Uint8List? contentNonce;
  final Uint8List? passwordSalt;
  final List<Uint8List> passwordWrapNonce;
  final List<Uint8List> xwingWrapNonce;
  final List<Uint8List> xwingEncapRandomness;
  const PqcRandomness({
    this.cek,
    this.contentNonce,
    this.passwordSalt,
    this.passwordWrapNonce = const [],
    this.xwingWrapNonce = const [],
    this.xwingEncapRandomness = const [],
  });
}

/// 8-byte public-key fingerprint = sha3_256(publicKey)[0..8).
Uint8List xwingFingerprint(Uint8List publicKey) =>
    Uint8List.sublistView(sha3_256([publicKey]), 0, KEY_FP_LEN);

/// The public key a 32-byte secret seed decrypts with.
Uint8List xwingPublicKeyFromSeed(Uint8List secretKey) =>
    mlKem768X25519.keygen(secretKey).publicKey;

Future<Uint8List> _deriveKekPassword(
    String password, Uint8List salt, int iterations) async {
  final pbkdf2 =
      Pbkdf2(macAlgorithm: Hmac.sha256(), iterations: iterations, bits: 256);
  final sk =
      await pbkdf2.deriveKeyFromPassword(password: password, nonce: salt);
  return Uint8List.fromList(await sk.extractBytes());
}

Uint8List _deriveKekXwing(Uint8List sharedSecret) => shake256(
    [Uint8List.fromList(utf8.encode(XWING_KEK_LABEL)), sharedSecret], 32);

/// AES-256-GCM seal with empty AAD → ct || tag (the wrap format).
Future<Uint8List> _seal(Uint8List key, Uint8List nonce, Uint8List clearText,
    [List<int> aad = const []]) async {
  final box = await _aesGcm.encrypt(
    clearText,
    secretKey: SecretKey(key),
    nonce: nonce,
    aad: aad,
  );
  return concatBytes([
    Uint8List.fromList(box.cipherText),
    Uint8List.fromList(box.mac.bytes),
  ]);
}

/// AES-256-GCM open; null on authentication failure (wrong key or
/// tampered bytes).
Future<Uint8List?> _open(Uint8List key, Uint8List nonce, Uint8List sealed,
    [List<int> aad = const []]) async {
  try {
    final body = Uint8List.sublistView(sealed, 0, sealed.length - TAG_LEN);
    final tag = Uint8List.sublistView(sealed, sealed.length - TAG_LEN);
    final plain = await _aesGcm.decrypt(
      SecretBox(body, nonce: nonce, mac: Mac(tag)),
      secretKey: SecretKey(key),
      aad: aad,
    );
    return Uint8List.fromList(plain);
  } on SecretBoxAuthenticationError {
    return null;
  }
}

/// Whole-file post-quantum encryption: wraps [input] in a PQC1 envelope
/// locked for [recipients] (a password, X-Wing quantum keys, or both).
/// Returns `<fileName without extension>.pqc`.
Future<({String name, Uint8List bytes})> encryptPqc(
  List<int> input, {
  required List<PqcRecipient> recipients,
  String fileName = 'document.pdf',
  int iterations = DEFAULT_ITERATIONS,
  PqcRandomness? randomness,
}) async {
  if (recipients.isEmpty || recipients.length > MAX_RECIPIENTS) {
    throw ArgumentError('Envelope needs 1-$MAX_RECIPIENTS recipients');
  }
  if (iterations < MIN_ITERATIONS || iterations > MAX_ITERATIONS) {
    throw ArgumentError('Iterations must be $MIN_ITERATIONS-$MAX_ITERATIONS');
  }
  final plain = input is Uint8List ? input : Uint8List.fromList(input);
  if (isEnvelope(plain)) {
    throw ArgumentError(
        'This file is already quantum-encrypted. Decrypt it first.');
  }

  final nameBytes = utf8.encode(fileName);
  if (nameBytes.isEmpty || nameBytes.length > 255) {
    throw ArgumentError('File name must be 1-255 bytes');
  }
  final rnd = randomness ?? const PqcRandomness();

  final cek = rnd.cek ?? randomBytes(CEK_LEN);
  if (cek.length != CEK_LEN) throw ArgumentError('CEK must be 32 bytes');
  final contentNonce = rnd.contentNonce ?? randomBytes(NONCE_LEN);
  if (contentNonce.length != NONCE_LEN) {
    throw ArgumentError('Content nonce must be 12 bytes');
  }

  // All password records share one salt (mirrors the TS twin: the KDF
  // params are per-record, but a single salt dedupes derivation work and
  // keeps goldens deterministic).
  final pwSalt = rnd.passwordSalt ?? randomBytes(SALT_LEN);
  if (pwSalt.length != SALT_LEN) throw ArgumentError('Salt must be 16 bytes');

  final records = BytesBuilder();
  var pwWrapIdx = 0;
  var xwWrapIdx = 0;
  var xwEncIdx = 0;
  for (final rec in recipients) {
    switch (rec) {
      case RecipientPassword():
        final wrapNonce = pwWrapIdx < rnd.passwordWrapNonce.length
            ? rnd.passwordWrapNonce[pwWrapIdx++]
            : randomBytes(NONCE_LEN);
        if (wrapNonce.length != NONCE_LEN) {
          throw ArgumentError('Wrap nonce must be 12 bytes');
        }
        final kek = await _deriveKekPassword(
            rec.password, pwSalt, rec.iterations ?? iterations);
        final wrapped = await _seal(kek, wrapNonce, cek);
        final b = BytesBuilder();
        b.addByte(RECIPIENT_PASSWORD);
        b.addByte(KDF_PBKDF2_SHA256);
        b.add(_u32(rec.iterations ?? iterations));
        b.addByte(SALT_LEN);
        b.add(pwSalt);
        b.add(wrapNonce);
        b.add(_u16(wrapped.length));
        b.add(wrapped);
        records.add(b.takeBytes());
      case RecipientXwing():
        final pk = rec.secretKey.length == 1216
            ? rec.secretKey
            : xwingPublicKeyFromSeed(rec.secretKey);
        if (pk.length != 1216) {
          throw ArgumentError(
              'X-Wing secret key must be 32 bytes (or pass a 1216-byte public key)');
        }
        final encRand = xwEncIdx < rnd.xwingEncapRandomness.length
            ? rnd.xwingEncapRandomness[xwEncIdx++]
            : null;
        final enc = encRand != null
            ? mlKem768X25519.encapsulate(pk, encRand)
            : mlKem768X25519.encapsulate(pk);
        final wrapNonce = xwWrapIdx < rnd.xwingWrapNonce.length
            ? rnd.xwingWrapNonce[xwWrapIdx++]
            : randomBytes(NONCE_LEN);
        if (wrapNonce.length != NONCE_LEN) {
          throw ArgumentError('Wrap nonce must be 12 bytes');
        }
        final kek = _deriveKekXwing(enc.sharedSecret);
        final wrapped = await _seal(kek, wrapNonce, cek);
        final b = BytesBuilder();
        b.addByte(RECIPIENT_XWING);
        b.add(xwingFingerprint(pk));
        b.add(Uint8List.fromList(enc.cipherText));
        b.add(wrapNonce);
        b.add(_u16(wrapped.length));
        b.add(wrapped);
        records.add(b.takeBytes());
    }
  }

  // header | records | metaLen | meta | contentNonce | body
  final metaJson =
      Uint8List.fromList(utf8.encode('{"name":"${_escapeName(fileName)}"}'));
  if (metaJson.length > MAX_META_LEN) throw ArgumentError('Metadata too large');
  final head = BytesBuilder();
  head.add(utf8.encode(ENVELOPE_MAGIC));
  head.addByte(ENVELOPE_VERSION);
  head.addByte(recipients.length);
  head.add(records.toBytes());
  head.add(_u16(metaJson.length));
  head.add(metaJson);
  head.add(contentNonce);
  final aad = head.toBytes();
  final ciphertext = await _seal(cek, contentNonce, plain, aad);
  final out = BytesBuilder();
  out.add(aad);
  out.add(ciphertext);

  final base =
      fileName.replaceFirst(RegExp(r'\.(pdf|pqc)$', caseSensitive: false), '');
  return (name: '$base.pqc', bytes: out.toBytes());
}

/// Opens a PQC1 envelope and restores the exact original bytes. Tries
/// fingerprint-matched X-Wing keys first, then every password record.
/// Wrong credentials throw the RETRIABLE [PqcEnvelopeException].
Future<({String name, Uint8List bytes})> decryptPqc(
  List<int> input, {
  String? password,
  List<Uint8List> secretKeys = const [],
  String fileName = 'document.pqc',
}) async {
  final bytes = input is Uint8List ? input : Uint8List.fromList(input);
  if (!isEnvelope(bytes)) {
    if (bytes.length >= 4 &&
        bytes[0] == 0x25 &&
        bytes[1] == 0x50 &&
        bytes[2] == 0x44 &&
        bytes[3] == 0x46) {
      throw const PqcEnvelopeException(
        'This is a plain PDF. Use unlockPdf() for standard password-protected PDFs.',
      );
    }
    throw const PqcEnvelopeException(
        'This file is not a quantum-encrypted (.pqc) container.');
  }
  final env = parseEnvelope(bytes);

  Uint8List? cek;

  // X-Wing records whose fingerprint matches a provided key.
  for (final rec in env.recipients) {
    if (rec is! ParsedXwingRecipient) continue;
    final recFp = bytesToHex(rec.keyFp);
    for (final sk in secretKeys) {
      if (bytesToHex(xwingFingerprint(xwingPublicKeyFromSeed(sk))) != recFp) {
        continue;
      }
      try {
        final ss = mlKem768X25519.decapsulate(
            rec.kemCt, sk); // throws on low-order points
        cek = await _open(_deriveKekXwing(ss), rec.wrapNonce, rec.wrappedCek);
      } catch (_) {
        cek = null; // bad point / malformed record — try the next candidate
      }
      if (cek != null) break;
    }
    if (cek != null) break;
  }

  // Password records.
  final pw = password;
  if (cek == null && pw != null && pw.isNotEmpty) {
    for (final rec in env.recipients) {
      if (rec is! ParsedPasswordRecipient) continue;
      final kek = await _deriveKekPassword(pw, rec.salt, rec.iterations);
      cek = await _open(kek, rec.wrapNonce, rec.wrappedCek);
      if (cek != null) break;
    }
  }

  if (cek == null) {
    throw const PqcEnvelopeException(
      'That password or key did not unlock the file. Check it and try again.',
    );
  }

  final plainBytes =
      await _open(cek, env.contentNonce, env.ciphertext, env.aad);
  if (plainBytes == null) {
    throw const PqcDataException(
      'The encrypted contents failed verification — this .pqc file is corrupted.',
    );
  }
  return (
    name: _safeName(env.name) ?? '${_stripExt(fileName)}-decrypted.pdf',
    bytes: plainBytes
  );
}

String _stripExt(String name) =>
    name.replaceFirst(RegExp(r'\.pqc$', caseSensitive: false), '');

String? _safeName(String name) {
  if (name.isEmpty || name.length > 255) return null;
  if (RegExp(r'[\/\\\x00]').hasMatch(name)) return null;
  return name;
}

/// JSON-escape a file name for the metadata object (quotes and backslashes
/// are the only characters JSON requires escaping in this context).
String _escapeName(String name) =>
    name.replaceAll(r'\', r'\\').replaceAll('"', r'\"');

Uint8List _u16(int v) => Uint8List.fromList([(v >> 8) & 0xff, v & 0xff]);
Uint8List _u32(int v) => Uint8List.fromList([
      (v >> 24) & 0xff,
      (v >> 16) & 0xff,
      (v >> 8) & 0xff,
      v & 0xff,
    ]);
