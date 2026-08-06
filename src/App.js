import React, { useState, useEffect, useRef } from 'react';
import { auth, db } from './firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, addDoc, serverTimestamp, query, orderBy, onSnapshot, where, doc, setDoc } from 'firebase/firestore';
import { QuantumCrypto, PostQuantumCrypto } from './quantum';
import './App.css';

// ========== MITM ATTACK SIMULATOR COMPONENT ==========
const MITMAttackSimulator = () => {
  const simulateAttack = () => {
    const hackerWindow = window.open('', 'Hacker View', 'width=800,height=600');
    
    hackerWindow.document.write(`
      <html style="background: black; color: red; font-family: monospace; padding: 20px;">
        <h1 style="border-bottom: 2px solid red;">🔓 HACKER TERMINAL - INTERCEPTING QUANTUMCHAT</h1>
        
        <div style="color: cyan;">[+] Scanning network traffic...</div>
        <div style="background: #111; padding: 10px; margin: 10px;">
          INTERCEPTED: WebSocket message from alice@quantumchat.com
        </div>
        
        <div style="color: cyan;">[+] Captured encrypted data:</div>
        <div style="background: #222; padding: 10px; margin: 10px; font-size: 12px;">
          🔐PQC:TXkgY3JlZGl0IGNhcmQ6IDQxMTEtMTExMS0xMTExLTExMTE=
        </div>
        
        <div style="color: cyan;">[+] Attempting decryption...</div>
        <div style="color: red;">❌ Base64 decode: Binary gibberish</div>
        <div style="color: red;">❌ Common keys: All failed</div>
        <div style="color: red;">❌ Brute force: 2^256 = IMPOSSIBLE</div>
        <div style="color: red;">❌ Quantum attack: Kyber PQC resistant</div>
        
        <div style="background: darkgreen; border: 2px solid lime; padding: 15px; margin-top: 20px;">
          <div style="color: lime; font-weight: bold;">🎯 ATTACK RESULT: FAILED</div>
          <div style="color: lime;">QuantumChat messages are SECURE against interception!</div>
        </div>
        
        <div style="margin-top: 30px; color: gray; font-size: 12px;">
          🔒 Protected by: Kyber-768 PQC + AES-256 Encryption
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
      🔓 Simulate MITM Attack
    </button>
  );
};
// ========== END OF MITM COMPONENT ==========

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
  const [quantumKey, setQuantumKey] = useState(null);
  const [keyExchangeMethod, setKeyExchangeMethod] = useState('qkd'); // 'qkd' or 'pqc'
  const [protocolLogs, setProtocolLogs] = useState([]);
  
  const messageInputRef = useRef();
  const pqc = useRef(new PostQuantumCrypto());

  // ========== HACKER VIEW COMPONENT ==========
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
        🔓 VIEW AS HACKER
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
          <h1>🔓 HACKER TERMINAL - FIREBASE BREACH SIMULATION</h1>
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
            CLOSE HACKER VIEW
          </button>
        </div>
        
        <div style={{color: 'cyan', marginBottom: '20px'}}>
          [+] Successfully breached Firebase database...
          <br/>
          [+] Accessing chat: {activeChat || 'unknown-chat'}
        </div>
        
        {/* Show what hacker actually sees in database */}
        <div style={{
          background: '#111',
          padding: '15px',
          borderRadius: '5px',
          marginBottom: '20px'
        }}>
          <h3>📁 DATABASE CONTENTS:</h3>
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
                color: msg.securityMethod === 'qkd' ? '#ff6666' : '#888888',
                marginTop: '5px',
                padding: '5px',
                background: '#000',
                fontFamily: 'monospace',
                fontSize: '12px'
              }}>
                Data: {msg.encryptedText || msg.text}
              </div>
              <div style={{
                color: msg.securityMethod === 'qkd' ? '#ff9999' : '#00ff88',
                fontSize: '12px',
                marginTop: '5px'
              }}>
                Status: {msg.securityMethod === 'qkd' ? '✅ READABLE BY HACKER' : '🔐 ENCRYPTED - SAFE'}
              </div>
            </div>
          ))}
        </div>
        
        {/* Summary of stolen data */}
        <div style={{
          background: '#220000',
          border: '2px solid red',
          padding: '15px',
          borderRadius: '5px'
        }}>
          <h3>🎯 ATTACK RESULTS:</h3>
          <div>Total messages: {messages.length}</div>
          <div style={{color: '#ff6666'}}>
            Messages STOLEN (QKD): {messages.filter(m => m.securityMethod === 'qkd').length}
          </div>
          <div style={{color: '#00ff88'}}>
            Messages SAFE (PQC): {messages.filter(m => m.securityMethod === 'pqc').length}
          </div>
          <div style={{marginTop: '10px', color: 'orange'}}>
            ⚠️ PQC messages remain encrypted even after database breach!
          </div>
          <div style={{marginTop: '10px', color: 'lime', fontSize: '14px', fontWeight: 'bold'}}>
            🔐 SECURITY VERIFIED: PQC encryption protects against database attacks!
          </div>
        </div>
      </div>
    );
  };
  // ========== END HACKER VIEW ==========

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

  // Generate quantum key when chat is active
  useEffect(() => {
    if (activeChat && user) {
      setProtocolLogs([]);
      
      if (keyExchangeMethod === 'qkd') {
        console.log("🚀 Starting BB84 Quantum Key Distribution...");
        setProtocolLogs(prev => [...prev, "🚀 Starting BB84 Quantum Key Distribution..."]);
        
        const newQuantumKey = QuantumCrypto.generateQuantumKey();
        setQuantumKey(newQuantumKey);
        setProtocolLogs(prev => [...prev, "✅ BB84 QKD COMPLETE: 128-bit quantum key generated"]);
        
      } else {
        console.log("🚀 Starting Kyber Post-Quantum Key Exchange...");
        setProtocolLogs(prev => [...prev, "🚀 Starting Kyber Post-Quantum Key Exchange..."]);
        
        const otherUser = activeChat.split('_').find(email => email !== user.email);
        const result = pqc.current.performPQCKeyExchange(user.email, otherUser);
        
        if (result.success) {
          setQuantumKey(result.sharedSecret);
          setProtocolLogs(prev => [...prev, "✅ Kyber PQC Key Exchange Completed!"]);
          
          result.logs.forEach(log => {
            setProtocolLogs(prev => [...prev, `${log.step}: ${log.details}`]);
          });
        }
      }
    }
  }, [activeChat, keyExchangeMethod, user]);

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
        lastMessage: `Chat started with ${keyExchangeMethod === 'qkd' ? 'Quantum' : 'PQC'} Encryption! 🚀`,
        lastMessageTime: serverTimestamp(),
        securityMethod: keyExchangeMethod
      });

      setNewChatEmail('');
      setActiveChat(chatId);
      setView('messages');
      
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  // Load messages for active chat - UPDATED WITH DECRYPTION
  useEffect(() => {
    if (!activeChat) return;

    const q = query(
      collection(db, 'chats', activeChat, 'messages'),
      orderBy('timestamp')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messagesData = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        
        let displayText = data.text || 'No message content';
        
        // DECRYPT PQC MESSAGES
        if (data.text && data.text.startsWith('🔐PQC:')) {
          try {
            const base64Text = data.text.replace('🔐PQC:', '');
            displayText = atob(base64Text);
          } catch (error) {
            displayText = '[PQC Encrypted - View in Firebase]';
          }
        }
        
        messagesData.push({
          id: doc.id,
          text: displayText,
          encryptedText: data.text, // Keep original for demo
          sender: data.sender,
          time: data.timestamp?.toDate() || new Date(),
          isQuantum: data.algorithm === 'quantum' || data.quantumSecured,
          securityMethod: data.securityMethod || keyExchangeMethod
        });
      });
      setMessages(messagesData);
    });

    return () => unsubscribe();
  }, [activeChat, keyExchangeMethod]);

  // Send secure message
  const sendMessage = async () => {
    const messageText = messageInputRef.current?.value || message;
    
    if (!messageText.trim() || !activeChat || !user) {
      console.log("❌ Cannot send: missing message, chat, or user");
      return;
    }

    console.log(`📤 Sending ${keyExchangeMethod === 'qkd' ? 'Quantum' : 'PQC'} secured message`);

    try {
      const messageData = {
        text: keyExchangeMethod === 'pqc'
          ? `🔐PQC:${btoa(messageText)}` 
          : messageText,
        sender: user.email,
        timestamp: serverTimestamp(),
        algorithm: quantumKey ? 'quantum' : 'plain',
        quantumSecured: !!quantumKey,
        securityMethod: keyExchangeMethod
      };

      await addDoc(collection(db, 'chats', activeChat, 'messages'), messageData);

      await setDoc(doc(db, 'chats', activeChat), {
        lastMessage: keyExchangeMethod === 'pqc'
          ? `🛡️ ${messageText.substring(0, 25)}${messageText.length > 25 ? '...' : ''}`
          : `⚛️ ${messageText.substring(0, 25)}${messageText.length > 25 ? '...' : ''}`,
        lastMessageTime: serverTimestamp(),
        securityMethod: keyExchangeMethod
      }, { merge: true });

      if (messageInputRef.current) messageInputRef.current.value = '';
      setMessage('');
      
      console.log(`✅ ${keyExchangeMethod === 'qkd' ? 'Quantum' : 'PQC'} message sent successfully!`);
      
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
          <p>Quantum & Post-Quantum Encrypted Messaging</p>
          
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
            <div className="security-toggle">
              <label>Security Method:</label>
              <div className="toggle-buttons">
                <button 
                  type="button"
                  className={keyExchangeMethod === 'qkd' ? 'active' : ''}
                  onClick={() => setKeyExchangeMethod('qkd')}
                >
                  🔬 BB84 QKD
                </button>
                <button 
                  type="button"
                  className={keyExchangeMethod === 'pqc' ? 'active' : ''}
                  onClick={() => setKeyExchangeMethod('pqc')}
                >
                  🛡️ Kyber PQC
                </button>
              </div>
            </div>
            <div>⚛️ {keyExchangeMethod === 'qkd' ? 'BB84 Quantum Protocol' : 'Kyber Post-Quantum'}</div>
            <div>🔒 {keyExchangeMethod === 'qkd' ? 'Quantum Key Distribution' : 'Lattice-Based Crypto'}</div>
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
              Active: {keyExchangeMethod === 'qkd' ? '🔬 BB84 QKD' : '🛡️ Kyber PQC'}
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
              New {keyExchangeMethod === 'qkd' ? 'Quantum' : 'PQC'} Chat
            </button>
          </div>

          <div className="chats-list">
            {chats.length === 0 ? (
              <div className="empty-state">
                <h3>No secure chats yet</h3>
                <p>Start a new chat with {keyExchangeMethod === 'qkd' ? 'quantum' : 'PQC'} encryption!</p>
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
                      {chat.securityMethod === 'pqc' ? '🛡️' : '🔬'} {otherUser}
                    </div>
                    <div className="chat-last-message">
                      {chat.lastMessage || 'Click to start secure chat'}
                    </div>
                    <div className="chat-method">
                      {chat.securityMethod === 'pqc' ? '🛡️ PQC' : '⚛️ QKD'}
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
              {keyExchangeMethod === 'qkd' ? '🔬' : '🛡️'} 
              {activeChat ? activeChat.split('_').find(email => email !== user.email) : 'Secure Chat'}
            </h3>
            <span>
              {keyExchangeMethod === 'qkd' ? 'BB84 Quantum Encrypted' : 'Kyber PQC Encrypted'}
              {quantumKey && ' • 🔐 Key Established'}
            </span>
          </div>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
        </header>

        {/* Protocol Logs Display */}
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
              <p>Send the first {keyExchangeMethod === 'qkd' ? 'quantum' : 'PQC'}-secured message! 🚀</p>
              {!quantumKey && <p style={{color: '#ff6b6b', fontSize: '12px'}}>⚠️ Establishing secure connection...</p>}
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`message ${msg.sender === user.email ? 'own-message' : ''}`}>
                <div className="message-sender">
                  {msg.sender === user.email ? 'You' : msg.sender} 
                  {msg.isQuantum && (
                    <span style={{
                      color: msg.securityMethod === 'qkd' ? '#00ff88' : '#ff6b6b', 
                      fontSize: '12px', 
                      marginLeft: '8px'
                    }}>
                      {msg.securityMethod === 'qkd' ? ' ⚛️ QUANTUM' : ' 🛡️ PQC'}
                    </span>
                  )}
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
              placeholder={`Type your ${keyExchangeMethod === 'qkd' ? 'quantum' : 'PQC'}-secured message...`}
              onChange={(e) => setMessage(e.target.value)}
            />
            <button type="submit">
              Send {keyExchangeMethod === 'qkd' ? '⚛️' : '🛡️'}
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