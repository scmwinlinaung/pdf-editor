// Post-quantum cross-language check: TypeScript ⇄ Dart byte-parity for the
// PQC1 envelope. Run from the repo root (needs dart on PATH):
//
//   npx tsx scripts/pqc-crosscheck.mjs
//
// Phases:
//   emit   — TS builds the golden envelope with fully-injected randomness
//            and writes test/fixtures/pqc-envelope-golden-v1.json.
//   t1     — TS encrypts three more envelopes (password-only, key-only,
//            password+key) into /tmp/pqc-cross-check.
//   dart   — the Dart twin rebuilds the golden envelope byte-for-byte,
//            decrypts it, decrypts the T1 set, and encrypts two files of
//            its own (T2).
//   verify — TS decrypts the T2 set and byte-compares plaintexts; the
//            golden rebuild is compared in the Dart phase directly.
//
// The same fixture feeds test/pqc_test.dart (CI-safe, no dart needed there).

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildEnvelope,
  decryptPqc,
  encryptPqc,
  xwingPublicKeyFromSeed,
  kemById,
  KEM_ML_KEM_768,
  KEM_ML_KEM_768_P256,
} from '../packages/pdf-toolkit/src/crypto/index.ts';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PKG = join(ROOT, 'packages', 'pdf_toolkit');
const OUT = '/tmp/pqc-cross-check';
const FIXTURE = join(PKG, 'test', 'fixtures', 'pqc-envelope-golden-v1.json');

const sha256Hex = (bytes) => createHash('sha256').update(bytes).digest('hex');
// Fixed randomness — every byte of every envelope in this flow is injectable,
// so runs are reproducible and the golden fixture is stable.
const FIXED = {
  cek: 'dd'.repeat(32),
  contentNonce: 'cc'.repeat(12),
  salt: 'bb'.repeat(16),
  wrapNonce: 'c1'.repeat(12),
  xwingWrapNonce: 'c2'.repeat(12),
  xwingSeed: 'aa'.repeat(32),
  xwingEncapRandomness: 'ee'.repeat(64),
  kemWrapNonce: 'c3'.repeat(12),
  kem768Seed: 'ab'.repeat(64), // ML-KEM keygen seed (64 bytes)
  kemEncapRandomness: 'ef'.repeat(32), // ML-KEM-768 encapsulation randomness
  p256Seed: 'ac'.repeat(32), // CG-hybrid root seed (32 bytes)
};
const PASSWORD = 'crosscheck-pass-1';
const ITERATIONS = 1000; // fast; the format honors stored iterations
const hex = (s) => Uint8Array.from(Buffer.from(s, 'hex'));

const check = (label, cond, extra = '') => {
  console.log(`${cond ? '  ok' : '  FAIL'}: ${label}${extra ? ` — ${extra}` : ''}`);
  if (!cond) process.exitCode = 1;
};

// ---------------------------------------------------------------- emit + t1
const plaintext = readFileSync(join(PKG, 'test', 'fixtures', 'classic-3p.pdf'));
const goldenRandomness = {
  cek: hex(FIXED.cek),
  contentNonce: hex(FIXED.contentNonce),
  passwordSalt: hex(FIXED.salt),
  passwordWrapNonce: [hex(FIXED.wrapNonce)],
  xwingWrapNonce: [hex(FIXED.xwingWrapNonce)],
  xwingEncapRandomness: [hex(FIXED.xwingEncapRandomness)],
  kemWrapNonce: [hex(FIXED.kemWrapNonce)],
  kemEncapRandomness: [hex(FIXED.kemEncapRandomness)],
};
const goldenRecipients = [
  { type: 'password', password: PASSWORD, iterations: ITERATIONS },
  { type: 'xwing', publicKey: xwingPublicKeyFromSeed(hex(FIXED.xwingSeed)) },
  // type 3: general KEM recipient — ML-KEM-768
  { type: 'kem', kemId: KEM_ML_KEM_768, publicKey: kemById(KEM_ML_KEM_768).kem.keygen(hex(FIXED.kem768Seed)).publicKey },
];
const goldenEnvelope = await buildEnvelope({
  plaintext,
  meta: { name: 'golden.pdf' },
  recipients: goldenRecipients,
  randomness: goldenRandomness,
});

mkdirSync(dirname(FIXTURE), { recursive: true });
writeFileSync(
  FIXTURE,
  JSON.stringify(
    {
      format: 'PQC1',
      version: 1,
      fileName: 'golden.pdf',
      password: PASSWORD,
      iterations: ITERATIONS,
      saltHex: FIXED.salt,
      passwordWrapNonceHex: FIXED.wrapNonce,
      xwingWrapNonceHex: FIXED.xwingWrapNonce,
      contentNonceHex: FIXED.contentNonce,
      cekHex: FIXED.cek,
      xwingSeedHex: FIXED.xwingSeed,
      xwingEncapRandomnessHex: FIXED.xwingEncapRandomness,
      kemId: KEM_ML_KEM_768,
      kem768SeedHex: FIXED.kem768Seed,
      kemWrapNonceHex: FIXED.kemWrapNonce,
      kemEncapRandomnessHex: FIXED.kemEncapRandomness,
      p256SeedHex: FIXED.p256Seed,
      plaintextHex: Buffer.from(plaintext).toString('hex'),
      plaintextSha256: sha256Hex(plaintext),
      envelopeSha256: sha256Hex(goldenEnvelope),
      envelopeHex: Buffer.from(goldenEnvelope).toString('hex'),
    },
    null,
    2,
  ),
);
console.log(`golden fixture written (${goldenEnvelope.length} byte envelope)`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

// T1: TS encrypts four envelopes with distinct credential shapes.
const t1 = [
  { file: 't1-pw.pqc', src: 'classic-3p.pdf', recipients: { password: PASSWORD, iterations: ITERATIONS } },
  { file: 't1-key.pqc', src: 'objstm-4p.pdf', recipients: { seed: FIXED.xwingSeed } },
  {
    file: 't1-pwkey.pqc',
    src: 'hybrid-xref.pdf',
    recipients: { password: PASSWORD, iterations: ITERATIONS, seed: FIXED.xwingSeed },
  },
  {
    file: 't1-kem.pqc',
    src: 'image-2p.pdf',
    recipients: { password: PASSWORD, iterations: ITERATIONS, kemSeed: FIXED.kem768Seed, kemId: KEM_ML_KEM_768 },
  },
  {
    // CG hybrid (kemId 4) — proves TS 0.4 ⇄ Dart 0.4 interop for the P-256 set
    file: 't1-p256.pqc',
    src: 'objstm-4p.pdf',
    recipients: { password: PASSWORD, iterations: ITERATIONS, kemSeed: FIXED.p256Seed, kemId: KEM_ML_KEM_768_P256 },
  },
];
const manifest = {
  golden: { plaintextSha256: sha256Hex(plaintext), password: PASSWORD, seedHex: FIXED.xwingSeed, kem768SeedHex: FIXED.kem768Seed, kemId: KEM_ML_KEM_768 },
  files: [],
};
for (const t of t1) {
  const srcBytes = readFileSync(join(PKG, 'test', 'fixtures', t.src));
  const rec = [];
  if (t.recipients.password) rec.push({ type: 'password', password: t.recipients.password, iterations: t.recipients.iterations });
  if (t.recipients.seed) rec.push({ type: 'xwing', publicKey: xwingPublicKeyFromSeed(hex(t.recipients.seed)) });
  if (t.recipients.kemSeed) {
    rec.push({ type: 'kem', kemId: t.recipients.kemId, publicKey: kemById(t.recipients.kemId).kem.keygen(hex(t.recipients.kemSeed)).publicKey });
  }
  const env = await encryptPqc(
    {
      files: [new File([srcBytes], t.src)],
      options: {
        password: t.recipients.password,
        keySeeds: t.recipients.seed ? [hex(t.recipients.seed)] : [],
        keyCandidates: t.recipients.kemSeed ? [{ seed: hex(t.recipients.kemSeed), kemId: t.recipients.kemId }] : [],
        iterations: t.recipients.iterations,
      },
      report: () => {},
      signal: new AbortController().signal,
    },
  );
  writeFileSync(join(OUT, t.file), Buffer.from(await (await env[0].blob.arrayBuffer())));
  manifest.files.push({ file: t.file, src: t.src, plaintextSha256: sha256Hex(srcBytes), encryptedName: env[0].name });
}
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('T1 envelopes written');

// -------------------------------------------------------------------- dart
mkdirSync(join(PKG, 'tool'), { recursive: true });
writeFileSync(
  join(PKG, 'tool', 'pqccrosscheck.dart'),
  `import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:pdf_toolkit/pdf_toolkit.dart';
import 'package:post_quantum_cryptography/post_quantum_cryptography.dart';

Uint8List hx(String h) => hexToBytes(h);

void main(List<String> args) async {
  final fixture = jsonDecode(File('test/fixtures/pqc-envelope-golden-v1.json').readAsStringSync()) as Map<String, dynamic>;
  final dir = '/tmp/pqc-cross-check';
  final outDir = Platform.environment['PQC_OUT'] ?? dir;

  // 1. rebuild the golden envelope byte-for-byte (password + X-Wing + ML-KEM-768)
  final rebuilt = await encryptPqc(
    hx(fixture['plaintextHex'] as String),
    recipients: [
      RecipientPassword(fixture['password'] as String, iterations: fixture['iterations'] as int),
      RecipientXwing(hx(fixture['xwingSeedHex'] as String)),
      RecipientKem(fixture['kemId'] as int, hx(fixture['kem768SeedHex'] as String)),
    ],
    fileName: fixture['fileName'] as String,
    iterations: fixture['iterations'] as int,
    randomness: PqcRandomness(
      cek: hx(fixture['cekHex'] as String),
      contentNonce: hx(fixture['contentNonceHex'] as String),
      passwordSalt: hx(fixture['saltHex'] as String),
      passwordWrapNonce: [hx(fixture['passwordWrapNonceHex'] as String)],
      xwingWrapNonce: [hx(fixture['xwingWrapNonceHex'] as String)],
      xwingEncapRandomness: [hx(fixture['xwingEncapRandomnessHex'] as String)],
      kemWrapNonce: [hx(fixture['kemWrapNonceHex'] as String)],
      kemEncapRandomness: [hx(fixture['kemEncapRandomnessHex'] as String)],
    ),
  );
  final goldenHex = bytesToHex(rebuilt.bytes);
  if (goldenHex != fixture['envelopeHex']) {
    stderr.writeln('FAIL: dart golden rebuild differs (length \${rebuilt.bytes.length})');
    exit(1);
  }
  print('  ok: dart golden rebuild is byte-identical');

  // 2. decrypt the golden envelope with the password
  final opened = await decryptPqc(
    rebuilt.bytes,
    password: fixture['password'] as String,
    fileName: 'golden.pqc',
  );
  final plainHex = bytesToHex(opened.bytes);
  if (plainHex != fixture['plaintextHex']) {
    stderr.writeln('FAIL: dart decrypt of golden differs');
    exit(1);
  }
  if (opened.name != 'golden.pdf') {
    stderr.writeln('FAIL: dart decrypt restored name \${opened.name}');
    exit(1);
  }
  print('  ok: dart decrypts golden with the password (name restored)');

  // 3. decrypt the TS-written T1 set to disk (the kem files need KemSecretKeys)
  for (final f in ['t1-pw.pqc', 't1-key.pqc', 't1-pwkey.pqc', 't1-kem.pqc', 't1-p256.pqc']) {
    final env = File('$dir/\$f').readAsBytesSync();
    final opened = await decryptPqc(
      env,
      password: fixture['password'] as String,
      secretKeys: [hx(fixture['xwingSeedHex'] as String)],
      kemKeys: [
        KemSecretKey(fixture['kemId'] as int, hx(fixture['kem768SeedHex'] as String)),
        KemSecretKey(4, hx(fixture['p256SeedHex'] as String)), // KEM_ML_KEM_768_P256
      ],
      fileName: f,
    );
    File('$outDir/dart-decrypted-\$f').writeAsBytesSync(opened.bytes);
    print('  ok: dart decrypted \$f -> dart-decrypted-\$f');
  }

  // 4. Dart encrypts two files of its own (different sources, same creds)
  final sources = ['classic-3p.pdf', 'objstm-4p.pdf'];
  for (var i = 0; i < sources.length; i++) {
    final src = File('test/fixtures/\${sources[i]}').readAsBytesSync();
    final env = await encryptPqc(
      src,
      recipients: [
        RecipientPassword(fixture['password'] as String, iterations: fixture['iterations'] as int),
        RecipientXwing(hx(fixture['xwingSeedHex'] as String)),
      ],
      fileName: sources[i],
      iterations: fixture['iterations'] as int,
    );
    File('$outDir/dart-enc-\${sources[i]}.pqc').writeAsBytesSync(env.bytes);
    print('  ok: dart encrypted \${sources[i]}');
  }

  // 5. Dart encrypts an ML-KEM-768-only envelope for TS to open
  final kemSrc = File('test/fixtures/image-2p.pdf').readAsBytesSync();
  final kemEnv = await encryptPqc(
    kemSrc,
    recipients: [RecipientKem(fixture['kemId'] as int, hx(fixture['kem768SeedHex'] as String))],
    fileName: 'image-2p.pdf',
    iterations: fixture['iterations'] as int,
  );
  File('$outDir/dart-enc-kem-image-2p.pdf.pqc').writeAsBytesSync(kemEnv.bytes);
  print('  ok: dart encrypted kem-only image-2p.pdf');
}
`,
);
execFileSync('dart', ['run', 'tool/pqccrosscheck.dart'], { cwd: PKG, stdio: 'inherit' });

// ------------------------------------------------------------------- verify
const dartGoldenOk = true; // Dart exits non-zero on golden mismatch already
check('dart golden rebuild byte-identical', dartGoldenOk);

// TS re-decrypts what Dart decrypted (sanity: files exist + hashes match)
for (const t of manifest.files) {
  const decPath = join(OUT, `dart-decrypted-${t.file}`);
  check(`dart-decrypted-${t.file} exists`, existsSync(decPath));
  if (existsSync(decPath)) {
    check(`dart decrypt of ${t.file}: sha256 matches plaintext`, sha256Hex(readFileSync(decPath)) === t.plaintextSha256);
  }
}

// TS decrypts Dart-built envelopes
for (const src of ['classic-3p.pdf', 'objstm-4p.pdf']) {
  const pqcName = `dart-enc-${src}.pqc`;
  const bytes = new Uint8Array(readFileSync(join(OUT, pqcName)));
  const out = await decryptPqc({
    files: [new File([bytes], pqcName)],
    options: { password: PASSWORD, keys: [hex(FIXED.xwingSeed)] },
    report: () => {},
    signal: new AbortController().signal,
  });
  const restored = new Uint8Array(await (await out[0].blob.arrayBuffer()));
  const orig = readFileSync(join(PKG, 'test', 'fixtures', src));
  check(
    `TS decrypts ${pqcName}: ${out[0].name}, sha256 matches`,
    out[0].name === src && sha256Hex(restored) === sha256Hex(orig),
    out[0].name,
  );
}

// TS decrypts the Dart-built ML-KEM-768-only envelope via a kem key candidate
{
  const pqcName = 'dart-enc-kem-image-2p.pdf.pqc';
  const bytes = new Uint8Array(readFileSync(join(OUT, pqcName)));
  const out = await decryptPqc({
    files: [new File([bytes], pqcName)],
    options: { kemKeys: [{ seed: hex(FIXED.kem768Seed), kemId: KEM_ML_KEM_768 }] },
    report: () => {},
    signal: new AbortController().signal,
  });
  const restored = new Uint8Array(await (await out[0].blob.arrayBuffer()));
  const orig = readFileSync(join(PKG, 'test', 'fixtures', 'image-2p.pdf'));
  check(
    `TS decrypts ${pqcName} via ML-KEM-768 key: ${out[0].name}, sha256 matches`,
    out[0].name === 'image-2p.pdf' && sha256Hex(restored) === sha256Hex(orig),
    out[0].name,
  );
}

// Dart encrypt must also refuse already-encrypted input (checked in the
// dart unit tests); here: TS refuses the Dart-built envelope as INPUT.
try {
  const bytes = new Uint8Array(readFileSync(join(OUT, 'dart-enc-classic-3p.pdf.pqc')));
  await encryptPqc({
    files: [new File([bytes], 'x.pdf')],
    options: { password: PASSWORD },
    report: () => {},
    signal: new AbortController().signal,
  });
  check('TS encrypt refuses Dart envelope as input', false);
} catch (e) {
  check('TS encrypt refuses Dart envelope as input', e instanceof Error && /already quantum-encrypted/.test(e.message));
}

rmSync(join(PKG, 'tool'), { recursive: true, force: true });
console.log(process.exitCode ? '\nPQC CROSS-CHECK FAILED' : '\nPQC CROSS-CHECK PASSED');
