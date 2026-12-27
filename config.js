// Verbindung zwischen den Geräten. Ohne Eintrag wird der kostenlose PeerJS-Vermittlungsserver genutzt.
// Eigener Server:  { host: 'peer.example.de', port: 443, secure: true, path: '/' }
// Eigenes TURN:    { config: { iceServers: [{ urls: 'turn:…', username: '…', credential: '…' }] } }
window.PEER_OPTIONEN = {};
