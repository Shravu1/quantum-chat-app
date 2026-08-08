# 🛡️ QuantumChat

A real-time messaging app secured with **post-quantum cryptography** — designed to stay secure even against attacks from future quantum computers.

> **Note on terminology:** this project uses *post-quantum* cryptography, not *quantum* cryptography. It runs entirely on classical (normal) hardware — no quantum computer or quantum hardware is involved. "Post-quantum" means the underlying math is believed to resist attacks *from* quantum computers, unlike older algorithms like RSA.

---

## How it works

QuantumChat uses a **hybrid encryption model** — the same general approach used in real-world systems like Chrome's post-quantum TLS and Signal's PQXDH protocol:

1. **Key exchange — ML-KEM-1024**
   When two users open a chat, they perform a key exchange using **ML-KEM-1024** (the NIST-standardized algorithm, FIPS 203, formerly known as **Kyber**). This is a lattice-based algorithm — its security relies on a math problem that has no known efficient solution even for quantum computers, unlike RSA or ECC, which Shor's algorithm can break.

   - A key pair (public + secret key) is generated
   - The public key is used to *encapsulate* a shared secret, producing a ciphertext
   - The ciphertext is *decapsulated* using the secret key to recover the same shared secret
   - Both users now hold an identical secret, without ever transmitting it directly

2. **Message encryption — AES-256-GCM**
   ML-KEM is a *key encapsulation mechanism* — it's designed to securely establish a shared key, not to encrypt arbitrary message text directly. So the shared secret from step 1 becomes the key for **AES-256-GCM**, which handles the actual encryption of every message before it's stored in Firestore.

3. **Storage**
   Only ciphertext (never plaintext) is written to Firestore. Firestore Security Rules also require authentication (`request.auth != null`) for all reads/writes, so the data is protected at both the application layer (encryption) and the database layer (access control).

### Implementation note

The ML-KEM-1024 algorithm itself is provided by [`@noble/post-quantum`](https://github.com/paulmillr/noble-post-quantum), an open-source library implementing the NIST spec — the cryptographic primitive isn't hand-rolled from scratch, since implementing lattice-based cryptography correctly and safely from first principles is a genuinely specialized task even for experienced cryptographers. What *is* built here is the key-exchange flow, the message encryption/decryption pipeline, and the integration with Firebase Auth and Firestore.

---

## Tech stack

- **Frontend:** React.js
- **Backend / Auth / DB:** Firebase (Authentication + Firestore)
- **Cryptography:** `@noble/post-quantum` (ML-KEM-1024), Web Crypto API (AES-256-GCM)

---

## Features

- Post-quantum secure key exchange per chat (ML-KEM-1024)
- Real AES-256-GCM message encryption
- Firebase Authentication (email/password)
- Real-time messaging via Firestore listeners
- Locked-down Firestore rules requiring authentication

---

## Running locally

```bash
git clone https://github.com/Shravu1/quantum-chat-app.git
cd quantum-chat-app
npm install
```

Create a `.env` file in the project root (see `.env.example` for the required variable names) with your own Firebase project credentials, then:

```bash
npm start
```

Open `http://localhost:3000`. Since the app uses the Web Crypto API, it must be served over `http://localhost` or `https://` — it will not work over a plain `http://` non-localhost address.

---

## Why this project

This started as a way to explore what "quantum-resistant" security actually means in practice, beyond the buzzword — implementing a real NIST-standardized algorithm, understanding why key encapsulation and bulk encryption are separate steps, and seeing what it takes to move from a conceptual prototype to something that actually works end-to-end.
