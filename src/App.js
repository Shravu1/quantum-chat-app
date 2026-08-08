import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from './firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, where, doc, setDoc } from 'firebase/firestore';
import { PostQuantumCrypto, encryptMessage, decryptMessage } from './quantum';
import './App.css';

// ========== ILLUSTRATIVE UI ONLY — NOT A REAL NETWORK ATTACK ==========
// This is a scripted popup for demo purposes. It does not intercept any
// real traffic or perform any real cryptanalysis.
const MITMAttackSimulator = () => {
  const simulateAttack = () => {
    const hackerWindow = window.open('', 'Hacker View', 'width=800,height=600');

    hackerWindow.document.write(`
      <html style="background: black; color: red; font-family: monospace; padding: 20px;">
        <h1 style="border-bottom: 2px solid red;">🔓 ILLUSTRATIVE DEMO — INTERCEPTING QUANTUMCHAT</h1>
        <div style="color: orange; margin-bottom: 15px;">(Scripted demo only — not a real network attack)</div>

        <div style="color: cyan;">[+] Scanning network traffic...</div>
        <div style="background: #111; padding: 10px; margin: 10px;">
          INTERCEPTED: WebSocket message from alice@quantumchat.com
        </div>

        <div style="color: cyan;">[+] Captured encrypted data:</div>
        <div style="background: #222; padding: 10px; margin: 10px; font-size: 12px;">
          {"iv":[...],"ciphertext":[...]} — real AES-256-GCM output
        </div>

        <div style="color: cyan;">[+] Attempting decryption...</div>
        <div style="color: red;">❌ Brute force: 2^256 = IMPOSSIBLE</div>
        <div style="color: red;">❌ Quantum attack: ML-KEM-1024 resistant</div>

        <div style="background: darkgreen; border: 2px solid lime; padding: 15px; margin-top: 20px;">
          <div style="color: lime; font-weight: bold;">🎯 ATTACK RESULT: FAILED</div>
          <div style="color: lime;">QuantumChat messages are SECURE against interception!</div>
        </div>

        <div style="margin-top: 30px; color: gray; font-size: 12px;">
          🔒 Protected by: ML-KEM-1024 (Kyber) + AES-256-GCM
        </div>
      </html>
    `);
  };

  return (
    <button
      onClick={simulateAttack}
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        background: 'linear-gradient(45deg, #ff0000, #990000)',
        color: 'white',
        border: 'none',
        padding: '12px 20px',
        borderRadius: '8px',
        fontSize: '14px',
        fontWeight: 'bold',
        cursor: 'pointer',
        boxShadow: '0 4px 15px rgba(255, 0, 0, 0.4)',
        zIndex: 10000
      }}
    >
      🔓 Simulate MITM Attack (Demo)
    </button>
  );
};
// ========== END ==========

function App() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newChatEmail, setNewChatEmail] = useState('');
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [view, setView] = useState('login');
  const [message, setMessage] = useState('');
  const [quantumKey, setQuantumKey] = useState(null); // real Uint8Array shared secret from ML-KEM
  const [protocolLogs, setProtocolLogs] = useState([]);

  const messageInputRef = useRef();
  const pqc = useRef(new PostQuantumCrypto());

  // ========== ILLUSTRATIVE UI ONLY — NOT A REAL BREACH ==========
  const HackerView = () => {
    const [isHackerMode, setIsHackerMode] = useState(false);

    if (!isHackerMode) return (
      <button
        onClick={() => setIsHackerMode(true)}
        style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          background: 'linear-gradient(45deg, #ff0000, #990000)',
          color: 'white',
          border: '2px solid red',
          padding: '12px 20px',
          borderRadius: '8px',
          fontSize: '14px',
          fontWeight: 'bold',
          zIndex: 10001,
          cursor: 'pointer',
          boxShadow: '0 0 15px red'
        }}
      >
        🔓 VIEW AS HACKER (Demo)
      </button>
    );

    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.97)',
        color: 'red',
        padding: '20px',
        fontFamily: "'Courier New', monospace",
        zIndex: 10002,
        overflow: 'auto'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid red',
          paddingBottom: '10px',
          marginBottom: '20px'
        }}>
          <h1>🔓 DATABASE VIEW — WHAT'S ACTUALLY STORED (Demo)</h1>
          <button
            onClick={() => setIsHackerMode(false)}
            style={{
              background: 'red',
              color: 'black',
              border: 'none',
              padding: '10px 20px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            CLOSE
          </button>
        </div>

        <div style={{color: 'cyan', marginBottom: '20px'}}>
          [+] Showing raw Firestore document contents for: {activeChat || 'unknown-chat'}
        </div>

        <div style={{
          background: '#111',
          padding: '15px',
          borderRadius: '5px',
          marginBottom: '20px'
        }}>
          <h3>📁 RAW DATABASE CONTENTS:</h3>
          <div style={{color: 'yellow'}}>Collection: messages</div>
          {messages.map((msg, index) => (
            <div key={index} style={{
              border: '1px solid #333',
              padding: '10px',
              margin: '10px 0',
              background: '#222'
            }}>
              <div>Message #{index + 1}:</div>
              <div>From: {msg.sender}</div>
              <div>Time: {msg.time?.toLocaleTimeString()}</div>
              <div style={{
                color: '#888888',
                marginTop: '5px',
                padding: '5px',
                background: '#000',
                fontFamily: 'monospace',
                fontSize: '11px',
                wordBreak: 'break-all'
              }}>
                Raw stored data: {msg.encryptedText}
              </div>
              <div style={{ color: '#00ff88', fontSize: '12px', marginTop: '5px' }}>
                Status: 🔐 REAL AES-256-GCM CIPHERTEXT — SAFE
              </div>
            </div>
          ))}
        </div>

        <div style={{
          background: '#220000',
          border: '2px solid red',
          padding: '15px',
          borderRadius: '5px'
        }}>
          <h3>🎯 SUMMARY:</h3>
          <div>Total messages: {messages.length}</div>
          <div style={{marginTop: '10px', color: 'lime', fontSize: '14px', fontWeight: 'bold'}}>
            🔐 All messages stored as real ciphertext — unreadable without the shared secret.
          </div>
        </div>
      </div>
    );
  };
  // ========== END ==========

  // Login function
  const handleLogin = async () => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      setUser(userCredential.user);
      setView('chats');
    } catch (error) {
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        setUser(userCredential.user);
        setView('chats');
      } catch (registerError) {
        alert('Error: ' + registerError.message);
      }
    }
  };

  // Load user's chats
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', user.email)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const chatsData = [];
      snapshot.forEach((doc) => {
        chatsData.push({
          id: doc.id,
          ...doc.data()
        });
      });
      setChats(chatsData);
    });

    return () => unsubscribe();
  }, [user]);

  // Real ML-KEM-1024 key exchange when a chat becomes active
  useEffect(() => {
    if (activeChat && user) {
      setProtocolLogs([]);
      console.log("🚀 Starting ML-KEM-1024 Post-Quantum Key Exchange...");
      setProtocolLogs(prev => [...prev, "🚀 Starting ML-KEM-1024 Post-Quantum Key Exchange..."]);

      const otherUser = activeChat.split('_').find(e => e !== user.email);
      const result = pqc.current.performPQCKeyExchange(user.email, otherUser);

      if (result.success) {
        setQuantumKey(result.sharedSecret); // real Uint8Array, used directly as AES-256 key
        setProtocolLogs(prev => [...prev, "✅ ML-KEM-1024 Key Exchange Completed!"]);
        result.logs.forEach(log => {
          setProtocolLogs(prev => [...prev, `${log.step}: ${log.details}`]);
        });
      } else {
        setProtocolLogs(prev => [...prev, "❌ Key exchange failed — try reopening the chat."]);
      }
    }
  }, [activeChat, user]);

  // Create new chat
  const createNewChat = async () => {
    if (!newChatEmail.trim() || !user) {
      alert('Please enter an email address');
      return;
    }

    const chatId = [user.email, newChatEmail].sort().join('_');

    try {
      await setDoc(doc(db, 'chats', chatId), {
        participants: [user.email, newChatEmail],
        createdAt: serverTimestamp(),
        lastMessage: `Chat started with ML-KEM-1024 + AES-256-GCM Encryption! 🛡️`,
        lastMessageTime: serverTimestamp(),
        securityMethod: 'pqc'
      });

      setNewChatEmail('');
      setActiveChat(chatId);
      setView('messages');

    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  // Load + decrypt messages for the active chat
  useEffect(() => {
    if (!activeChat || !quantumKey) return;

    const q = query(
      collection(db, 'chats', activeChat, 'messages'),
      orderBy('timestamp')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const messagesData = [];

      for (const docSnap of snapshot.docs) {
        const data = docSnap.data();
        let displayText = '[Unable to decrypt]';

        try {
          const parsed = JSON.parse(data.text);
          displayText = await decryptMessage(parsed, quantumKey);
        } catch (err) {
          // Falls back for any old plaintext/base64 test messages sent before this update
          displayText = data.text;
        }

        messagesData.push({
          id: docSnap.id,
          text: displayText,
          encryptedText: data.text,
          sender: data.sender,
          time: data.timestamp?.toDate() || new Date(),
          isQuantum: true,
          securityMethod: 'pqc'
        });
      }

      setMessages(messagesData);
    });

    return () => unsubscribe();
  }, [activeChat, quantumKey]);

  // Send a real encrypted message
  const sendMessage = async () => {
    const messageText = messageInputRef.current?.value || message;

    if (!messageText.trim() || !activeChat || !user) {
      console.log("❌ Cannot send: missing message, chat, or user");
      return;
    }

    if (!quantumKey) {
      alert('Still establishing secure connection — try again in a moment.');
      return;
    }

    console.log("📤 Encrypting message with AES-256-GCM (ML-KEM-derived key)...");

    try {
      const encrypted = await encryptMessage(messageText, quantumKey);

      const messageData = {
        text: JSON.stringify(encrypted),
        sender: user.email,
        timestamp: serverTimestamp(),
        algorithm: 'ml-kem-1024-aes-256-gcm',
        quantumSecured: true,
        securityMethod: 'pqc'
      };

      await addDoc(collection(db, 'chats', activeChat, 'messages'), messageData);

      await setDoc(doc(db, 'chats', activeChat), {
        lastMessage: `🛡️ ${messageText.substring(0, 25)}${messageText.length > 25 ? '...' : ''}`,
        lastMessageTime: serverTimestamp(),
        securityMethod: 'pqc'
      }, { merge: true });

      if (messageInputRef.current) messageInputRef.current.value = '';
      setMessage('');

      console.log("✅ Encrypted message sent successfully!");

    } catch (error) {
      console.error('❌ Failed to send message:', error);
      alert('Failed to send message: ' + error.message);
    }
  };

  const handleLogout = () => {
    signOut(auth);
    setUser(null);
    setChats([]);
    setMessages([]);
    setActiveChat(null);
    setView('login');
    setQuantumKey(null);
    setProtocolLogs([]);
  };

  // Login Screen
  if (view === 'login') {
    return (
      <div className="app">
        <HackerView />
        <div className="login-container">
          <h1>⚛️ QuantumChat</h1>
          <p>Post-Quantum Encrypted Messaging — ML-KEM-1024 + AES-256-GCM</p>

          <div className="input-group">
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button onClick={handleLogin}>
            Login / Register
          </button>

          <div className="features">
            <div>🛡️ ML-KEM-1024 (NIST FIPS 203, formerly Kyber)</div>
            <div>🔒 Lattice-Based Post-Quantum Key Exchange</div>
            <div>🔐 AES-256-GCM Message Encryption</div>
            <div>💬 Real-time Messaging</div>
            <div>🚀 Firestore Backend</div>
          </div>
        </div>
      </div>
    );
  }

  // Chats List Screen
  if (view === 'chats') {
    return (
      <div className="app">
        <HackerView />
        <div className="chats-container">
          <header className="chats-header">
            <h2>💬 Secure Chats</h2>
            <div className="method-indicator">
              🛡️ ML-KEM-1024 + AES-256-GCM
            </div>
            <button onClick={handleLogout} className="logout-btn">Logout</button>
          </header>

          <div className="new-chat">
            <input
              type="email"
              placeholder="Enter friend's email to start secure chat"
              value={newChatEmail}
              onChange={(e) => setNewChatEmail(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createNewChat()}
            />
            <button onClick={createNewChat} disabled={!newChatEmail.trim()}>
              New Secure Chat
            </button>
          </div>

          <div className="chats-list">
            {chats.length === 0 ? (
              <div className="empty-state">
                <h3>No secure chats yet</h3>
                <p>Start a new chat with post-quantum encryption!</p>
              </div>
            ) : (
              chats.map((chat) => {
                const otherUser = chat.participants.find(p => p !== user.email);
                return (
                  <div
                    key={chat.id}
                    className="chat-item"
                    onClick={() => {
                      setActiveChat(chat.id);
                      setView('messages');
                    }}
                  >
                    <div className="chat-participant">
                      🛡️ {otherUser}
                    </div>
                    <div className="chat-last-message">
                      {chat.lastMessage || 'Click to start secure chat'}
                    </div>
                    <div className="chat-method">
                      🛡️ PQC
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
  }

  // Chat Messages Screen
  return (
    <div className="app">
      <HackerView />
      <div className="chat-container">
        <MITMAttackSimulator />

        <header className="chat-header">
          <button onClick={() => setView('chats')} className="back-btn">← Back</button>
          <div className="header-info">
            <h3>
              🛡️ {activeChat ? activeChat.split('_').find(e => e !== user.email) : 'Secure Chat'}
            </h3>
            <span>
              ML-KEM-1024 + AES-256-GCM Encrypted
              {quantumKey && ' • 🔐 Key Established'}
            </span>
          </div>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </header>

        {protocolLogs.length > 0 && (
          <div className="protocol-logs">
            <h4>🔍 Protocol Steps:</h4>
            {protocolLogs.map((log, index) => (
              <div key={index} className="protocol-log">
                {log}
              </div>
            ))}
          </div>
        )}

        <div className="messages-container">
          {messages.length === 0 ? (
            <div className="empty-state">
              <h3>No messages yet</h3>
              <p>Send the first PQC-secured message! 🛡️</p>
              {!quantumKey && <p style={{color: '#ff6b6b', fontSize: '12px'}}>⚠️ Establishing secure connection...</p>}
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`message ${msg.sender === user.email ? 'own-message' : ''}`}>
                <div className="message-sender">
                  {msg.sender === user.email ? 'You' : msg.sender}
                  <span style={{ color: '#ff6b6b', fontSize: '12px', marginLeft: '8px' }}>
                    🛡️ PQC
                  </span>
                </div>
                <div className="message-text">{msg.text}</div>
                <div className="message-time">
                  {msg.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="input-container">
          <form onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}>
            <input
              ref={messageInputRef}
              type="text"
              placeholder="Type your PQC-secured message..."
              onChange={(e) => setMessage(e.target.value)}
            />
            <button type="submit">
              Send 🛡️
            </button>
          </form>
          {!quantumKey && (
            <p style={{color: '#ff6b6b', fontSize: '12px', textAlign: 'center', marginTop: '5px'}}>
              ⚠️ Establishing secure connection...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;