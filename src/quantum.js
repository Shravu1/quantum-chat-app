import { ml_kem1024 } from '@noble/post-quantum/ml-kem.js';

// ============================================================
// REAL POST-QUANTUM CRYPTOGRAPHY — ML-KEM-1024 (NIST FIPS 203, formerly "Kyber")
// Key exchange uses genuine lattice-based math from @noble/post-quantum.
// The resulting shared secret is then used as a real AES-256-GCM key
// to encrypt/decrypt actual message content — this hybrid approach
// (PQC for key exchange + AES for bulk encryption) is the same pattern
// used in real post-quantum TLS and Signal's PQXDH.
// ============================================================

class PostQuantumCrypto {
  constructor() {
    this.logs = [];
  }

  log(step, details, data = null) {
    this.logs.push({ step, details, data, timestamp: Date.now() });
  }

  clearLogs() {
    this.logs = [];
  }

  // Generates a real ML-KEM-1024 key pair (lattice-based, quantum-resistant)
  generateKeyPair() {
    this.log('🛡️ PQC: Key Generation', 'Generating ML-KEM-1024 (Kyber) key pair');
    const keys = ml_kem1024.keygen();
    this.log('✅ PQC: Key Pair Ready', 'Real lattice-based keys generated', {
      algorithm: 'ML-KEM-1024 (Kyber)',
      security: 'NIST FIPS 203 standardized',
      publicKeySize: keys.publicKey.length + ' bytes',
      secretKeySize: keys.secretKey.length + ' bytes'
    });
    return keys; // { publicKey: Uint8Array, secretKey: Uint8Array }
  }

  // Sender: takes the recipient's public key, produces a ciphertext to send
  // them, plus a shared secret only the sender knows so far.
  encapsulate(publicKey) {
    this.log('📦 PQC: Key Encapsulation', 'Deriving shared secret from public key');
    const { cipherText, sharedSecret } = ml_kem1024.encapsulate(publicKey);
    this.log('✅ PQC: Encapsulated', 'Real 256-bit shared secret derived', {
      cipherTextSize: cipherText.length + ' bytes',
      sharedSecretSize: sharedSecret.length + ' bytes'
    });
    return { cipherText, sharedSecret };
  }

  // Recipient: uses their own secret key + the received ciphertext to
  // recover the SAME shared secret the sender derived.
  decapsulate(secretKey, cipherText) {
    this.log('📭 PQC: Key Decapsulation', 'Recovering shared secret from ciphertext');
    const sharedSecret = ml_kem1024.decapsulate(cipherText, secretKey);
    this.log('✅ PQC: Decapsulated', 'Shared secret recovered on recipient side');
    return sharedSecret;
  }

  // Full demo/verification flow: runs a real key exchange end-to-end
  // and confirms both sides land on the identical shared secret.
  performPQCKeyExchange(sender, receiver) {
    this.clearLogs();
    this.log('🌟 POST-QUANTUM KEY EXCHANGE START', `${sender} ⟷ ${receiver} using ML-KEM-1024`);

    const keyPair = this.generateKeyPair();
    const { cipherText, sharedSecret } = this.encapsulate(keyPair.publicKey);
    const recoveredSecret = this.decapsulate(keyPair.secretKey, cipherText);

    const match = sharedSecret.length === recoveredSecret.length &&
      sharedSecret.every((byte, i) => byte === recoveredSecret[i]);

    this.log('🎉 PQC KEY EXCHANGE: ' + (match ? 'SUCCESS' : 'MISMATCH'), 'Quantum-resistant key established', {
      algorithm: 'ML-KEM-1024 (Kyber)',
      standard: 'NIST FIPS 203',
      verified: match
    });

    return {
      success: match,
      sharedSecret,       // Uint8Array — use this as the AES key below
      cipherText,          // send this to the other party
      publicKey: keyPair.publicKey,
      secretKey: keyPair.secretKey,
      logs: [...this.logs]
    };
  }
}

// ============================================================
// Real symmetric encryption using the PQC-derived shared secret.
// Uses the browser's built-in Web Crypto API (SubtleCrypto) — this is
// genuine, standard AES-256-GCM, not a simulation.
// ============================================================

async function importAesKey(sharedSecretBytes) {
  // ML-KEM shared secret is 32 bytes — exactly right for AES-256
  return crypto.subtle.importKey(
    'raw',
    sharedSecretBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptMessage(message, sharedSecretBytes) {
  const key = await importAesKey(sharedSecretBytes);
  const iv = crypto.getRandomValues(new Uint8Array(12)); // random per-message
  const encoded = new TextEncoder().encode(message);
  const ciphertextBuffer = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);

  return {
    iv: Array.from(iv),
    ciphertext: Array.from(new Uint8Array(ciphertextBuffer))
  };
}

async function decryptMessage(encryptedPayload, sharedSecretBytes) {
  const key = await importAesKey(sharedSecretBytes);
  const iv = new Uint8Array(encryptedPayload.iv);
  const ciphertext = new Uint8Array(encryptedPayload.ciphertext);
  const plainBuffer = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(plainBuffer);
}

export { PostQuantumCrypto, encryptMessage, decryptMessage };