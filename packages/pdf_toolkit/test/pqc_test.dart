// Post-quantum envelope tests, driven by the committed golden fixture.
// The fixture is emitted by scripts/pqc-crosscheck.mjs, which also proves
// byte parity with the TypeScript twin (packages/pdf-toolkit/src/crypto) —
// these tests pin the Dart side: identical rebuild from injected
// randomness, exact-restore decryption, and the failure taxonomy
// (retriable PqcEnvelopeException vs. terminal PqcDataException).
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:test/test.dart';
import 'package:pdf_toolkit/pdf_toolkit.dart';

Uint8List fx(String name) =>
    Uint8List.fromList(File('test/fixtures/$name').readAsBytesSync());

Uint8List hx(String h) {
  final out = Uint8List(h.length ~/ 2);
  for (var i = 0; i < out.length; i++) {
    out[i] = int.parse(h.substring(i * 2, i * 2 + 2), radix: 16);
  }
  return out;
}

/// Offset of [pattern] in [b], or -1. The meta JSON is the only plaintext
/// run in an envelope, so this locates it without re-walking the records.
int indexOfBytes(List<int> b, List<int> pattern) {
  outer:
  for (var i = 0; i + pattern.length <= b.length; i++) {
    for (var j = 0; j < pattern.length; j++) {
      if (b[i + j] != pattern[j]) continue outer;
    }
    return i;
  }
  return -1;
}

void main() {
  final golden = jsonDecode(
          File('test/fixtures/pqc-envelope-golden-v1.json').readAsStringSync())
      as Map<String, dynamic>;
  final plaintext = hx(golden['plaintextHex'] as String);
  final envelope = hx(golden['envelopeHex'] as String);
  final password = golden['password'] as String;
  final seed = hx(golden['xwingSeedHex'] as String);

  group('envelope format', () {
    test('isEnvelope / inspect parity with the fixture', () {
      expect(isEnvelope(envelope), isTrue);
      expect(isEnvelope(plaintext), isFalse);
      final info = inspectEnvelope(envelope);
      expect(info.version, 1);
      expect(info.name, 'golden.pdf');
      expect(info.recipients.length, 2);
      expect(info.recipients[0].type, 'password');
      expect(info.recipients[1].type, 'xwing');
      expect(info.recipients[1].keyFpHex, hasLength(16));
    });

    test('truncated header is rejected', () {
      expect(() => inspectEnvelope(envelope.sublist(0, 7)),
          throwsA(isA<PqcEnvelopeException>()));
      expect(() => inspectEnvelope(Uint8List(0)),
          throwsA(isA<PqcEnvelopeException>()));
    });

    test('plain PDF is not an envelope', () {
      expect(() => inspectEnvelope(fx('classic-3p.pdf')),
          throwsA(isA<PqcEnvelopeException>()));
    });

    test('unknown recipient type rejected', () {
      final bad = Uint8List.fromList(envelope);
      bad[6] = 9; // first recipient's type byte
      expect(() => inspectEnvelope(bad), throwsA(isA<PqcEnvelopeException>()));
    });

    test('metadata not valid JSON rejected', () {
      // The meta JSON is plaintext after both recipient records — corrupt
      // the ':' after "name" so the object no longer parses.
      final metaAt = indexOfBytes(envelope, '{"name"'.codeUnits);
      expect(metaAt, greaterThan(0));
      final bad = Uint8List.fromList(envelope);
      bad[metaAt + 8] = 0x78; // opening quote of the value → 'x'
      expect(() => inspectEnvelope(bad), throwsA(isA<PqcEnvelopeException>()));
    });
  });

  group('golden', () {
    test('rebuild from injected randomness is byte-identical', () async {
      final out = await encryptPqc(
        plaintext,
        recipients: [
          RecipientPassword(password, iterations: golden['iterations'] as int),
          RecipientXwing(seed),
        ],
        fileName: golden['fileName'] as String,
        iterations: golden['iterations'] as int,
        randomness: PqcRandomness(
          cek: hx(golden['cekHex'] as String),
          contentNonce: hx(golden['contentNonceHex'] as String),
          passwordSalt: hx(golden['saltHex'] as String),
          passwordWrapNonce: [hx(golden['passwordWrapNonceHex'] as String)],
          xwingWrapNonce: [hx(golden['xwingWrapNonceHex'] as String)],
          xwingEncapRandomness: [
            hx(golden['xwingEncapRandomnessHex'] as String)
          ],
        ),
      );
      expect(out.name, 'golden.pqc');
      expect(out.bytes, envelope);
    });

    test('decrypt with the password restores exact bytes + name', () async {
      final out = await decryptPqc(envelope,
          password: password, fileName: 'golden.pqc');
      expect(out.name, 'golden.pdf');
      expect(out.bytes, plaintext);
    });

    test('decrypt with the seed key restores exact bytes', () async {
      final out = await decryptPqc(envelope,
          secretKeys: [seed], fileName: 'golden.pqc');
      expect(out.name, 'golden.pdf');
      expect(out.bytes, plaintext);
    });
  });

  group('failures', () {
    test('wrong password → retriable PqcEnvelopeException (not data)',
        () async {
      await expectLater(
        decryptPqc(envelope,
            password: 'definitely-wrong', fileName: 'golden.pqc'),
        throwsA(allOf(
          isA<PqcEnvelopeException>(),
          isNot(isA<PqcDataException>()),
        )),
      );
    });

    test('no credentials → unlock error', () async {
      await expectLater(
        decryptPqc(envelope, fileName: 'golden.pqc'),
        throwsA(isA<PqcEnvelopeException>()),
      );
    });

    test('tampered wrapped CEK → unlock error (wrap auth fails)', () async {
      final bad = Uint8List.fromList(envelope);
      bad[50] ^= 0xff; // inside the password record's wrappedCEK
      await expectLater(
        decryptPqc(bad, password: password, fileName: 'golden.pqc'),
        throwsA(allOf(
          isA<PqcEnvelopeException>(),
          isNot(isA<PqcDataException>()),
        )),
      );
    });

    test('tampered body → PqcDataException (corruption)', () async {
      final bad = Uint8List.fromList(envelope);
      bad[bad.length - 10] ^= 0xff; // inside the encrypted body
      await expectLater(
        decryptPqc(bad, password: password, fileName: 'golden.pqc'),
        throwsA(isA<PqcDataException>()),
      );
    });

    test('tampered wrap nonce (the wrap IV) → retriable unlock error',
        () async {
      final bad = Uint8List.fromList(envelope);
      bad[30] ^= 0x01; // inside the password record's wrap nonce
      await expectLater(
        decryptPqc(bad, password: password, fileName: 'golden.pqc'),
        throwsA(allOf(
          isA<PqcEnvelopeException>(),
          isNot(isA<PqcDataException>()),
        )),
      );
    });

    test('tampered meta (AAD) → PqcDataException', () async {
      // The meta is authenticated as part of the body's AAD: change the
      // stored name without breaking JSON, so the CEK still unwraps but
      // the body verification must fail.
      final metaAt = indexOfBytes(envelope, '{"name"'.codeUnits);
      final bad = Uint8List.fromList(envelope);
      bad[metaAt + 10] ^= 0x20; // 'o' → 'O' inside "golden.pdf"
      await expectLater(
        decryptPqc(bad, password: password, fileName: 'golden.pqc'),
        throwsA(isA<PqcDataException>()),
      );
    });

    test('plain PDF input hints at unlockPdf', () async {
      await expectLater(
        decryptPqc(fx('classic-3p.pdf'),
            password: 'x', fileName: 'classic-3p.pdf'),
        throwsA(isA<PqcEnvelopeException>()
            .having((e) => e.message, 'message', contains('unlockPdf'))),
      );
    });
  });

  group('encrypt guards', () {
    test('refuses already-encrypted input', () async {
      await expectLater(
        encryptPqc(envelope,
            recipients: [const RecipientPassword('password-123')],
            fileName: 'x.pdf'),
        throwsArgumentError,
      );
    });

    test('needs at least one recipient', () async {
      await expectLater(
        encryptPqc(plaintext, recipients: [], fileName: 'x.pdf'),
        throwsArgumentError,
      );
    });

    test('rejects iterations outside the sane range', () async {
      await expectLater(
        encryptPqc(plaintext,
            recipients: [const RecipientPassword('password-123')],
            fileName: 'x.pdf',
            iterations: 10),
        throwsArgumentError,
      );
    });

    test('rejects a wrong-length injected CEK', () async {
      await expectLater(
        encryptPqc(plaintext,
            recipients: [const RecipientPassword('password-123')],
            fileName: 'x.pdf',
            randomness: PqcRandomness(cek: Uint8List(8))),
        throwsArgumentError,
      );
    });
  });

  group('random round-trip', () {
    test('encrypt → decrypt restores source bytes', () async {
      final src = fx('objstm-4p.pdf');
      final sealed = await encryptPqc(src,
          recipients: [const RecipientPassword('round-trip-pass')],
          fileName: 'objstm-4p.pdf');
      expect(sealed.name, 'objstm-4p.pqc');
      final out = await decryptPqc(sealed.bytes,
          password: 'round-trip-pass', fileName: sealed.name);
      expect(out.name, 'objstm-4p.pdf');
      expect(out.bytes, src);
    });

    test('randomness defaults differ between runs (fresh nonces)', () async {
      final a = await encryptPqc(plaintext,
          recipients: [const RecipientPassword('password-123')],
          fileName: 'x.pdf');
      final b = await encryptPqc(plaintext,
          recipients: [const RecipientPassword('password-123')],
          fileName: 'x.pdf');
      expect(a.bytes, isNot(equals(b.bytes)));
    });
  });
}
