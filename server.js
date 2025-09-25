// ✅ Combined server.js with Express REST + Socket.io real-time
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
app.use(cors());
app.use(express.json());

// Create HTTP + Socket.io server
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// ---------------------------
// In-memory game storage
// ---------------------------
const rooms = new Map();

// Word pairs for the game (civilian word, imposter word)
const WORD_PAIRS = [
  { civilian: "Apple", imposter: "Orange" },
  { civilian: "Guitar", imposter: "Piano" },
  { civilian: "Ocean", imposter: "Lake" },
  { civilian: "Lion", imposter: "Tiger" },
  { civilian: "Coffee", imposter: "Tea" },
  { civilian: "Basketball", imposter: "Football" },
  { civilian: "Rose", imposter: "Tulip" },
  { civilian: "Pizza", imposter: "Burger" },
  { civilian: "Doctor", imposter: "Nurse" },
  { civilian: "Car", imposter: "Truck" },
  { civilian: "Movie", imposter: "Series" },
  { civilian: "Summer", imposter: "Spring" },
  { civilian: "Cat", imposter: "Dog" },
  { civilian: "Book", imposter: "Magazine" },
  { civilian: "Rain", imposter: "Snow" },
  { civilian: "Airplane", imposter: "Helicopter" },
  { civilian: "Cake", imposter: "Cookie" },
  { civilian: "Mountain", imposter: "Hill" },
  { civilian: "Shoes", imposter: "Socks" },
  { civilian: "Fire", imposter: "Ice" }
];

// ---------------------------
// Utility functions
// ---------------------------
function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}
function getRandomWordPair() {
  return WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)];
}
function selectRandomImposter(players) {
  const playerIds = players.map(p => p.id);
  return playerIds[Math.floor(Math.random() * playerIds.length)];
}

// ---------------------------
// Basic REST-based game management (same as your HEAD)
// ---------------------------
function createRoom(hostId, hostName) {
  const roomId = generateRoomId();
  const room = {
    id: roomId,
    players: [{
      id: hostId,
      name: hostName,
      isHost: true,
      word: null,
      clue: null,
      vote: null,
      isImposter: false
    }],
    gameStarted: false,
    currentRound: 1,
    maxRounds: 3,
    phase: 'lobby', // lobby, words, clues, voting, results, gameOver
    wordPair: null,
    imposterId: null,
    votes: {},
    gameEnded: false,
    winner: null,
    createdAt: Date.now()
  };
  rooms.set(roomId, room);
  return room;
}
function getRoom(roomId) {
  return rooms.get(roomId);
}
function addPlayerToRoom(roomId, playerId, playerName) {
  const room = getRoom(roomId);
  if (!room) return null;

  // Check if already in
  if (room.players.find(p => p.id === playerId)) return room;

  if (room.gameStarted && room.phase !== 'lobby') {
    throw new Error('Game already in progress');
  }

  room.players.push({
    id: playerId,
    name: playerName,
    isHost: false,
    word: null,
    clue: null,
    vote: null,
    isImposter: false
  });
  return room;
}
function removePlayerFromRoom(roomId, playerId) {
  const room = getRoom(roomId);
  if (!room) return null;

  room.players = room.players.filter(p => p.id !== playerId);
  if (room.players.length > 0 && !room.players.find(p => p.isHost)) {
    room.players[0].isHost = true;
  }
  if (room.players.length === 0) {
    rooms.delete(roomId);
    return null;
  }
  return room;
}
function assignWordsAndImposter(room) {
  if (room.currentRound === 1 || !room.wordPair) {
    room.wordPair = getRandomWordPair();
    room.imposterId = selectRandomImposter(room.players);

    room.players.forEach(player => {
      player.isImposter = player.id === room.imposterId;
      player.word = player.isImposter ? room.wordPair.imposter : room.wordPair.civilian;
      player.clue = null;
      player.vote = null;
    });
  } else {
    room.players.forEach(player => {
      player.clue = null;
      player.vote = null;
    });
  }
  room.votes = {};
}
function startGameInRoom(roomId) {
  const room = getRoom(roomId);
  if (!room || room.players.length < 3) {
    throw new Error('Need at least 3 players to start');
  }
  room.gameStarted = true;
  room.currentRound = 1;
  room.phase = 'words';
  room.gameEnded = false;
  room.winner = null;

  assignWordsAndImposter(room);

  // Auto-move to clue phase after 10s
  setTimeout(() => {
    if (room.phase === 'words') {
      room.phase = 'clues';
    }
  }, 10000);
  return room;
}
function submitClueInRoom(roomId, playerId, clue) {
  const room = getRoom(roomId);
  if (!room || room.phase !== 'clues') return null;
  const player = room.players.find(p => p.id === playerId);
  if (!player) return null;

  player.clue = clue;
  if (room.players.every(p => p.clue)) {
    room.phase = 'voting';
  }
  return room;
}
function submitVoteInRoom(roomId, playerId, targetPlayerId) {
  const room = getRoom(roomId);
  if (!room || room.phase !== 'voting') return null;

  const player = room.players.find(p => p.id === playerId);
  if (!player) return null;

  player.vote = targetPlayerId;
  room.votes[targetPlayerId] = (room.votes[targetPlayerId] || 0) + 1;

  if (room.players.every(p => p.vote)) {
    processVotingResults(room);
  }
  return room;
}
function processVotingResults(room) {
  room.phase = 'results';

  let maxVotes = 0;
  let mostVotedPlayer = null;
  for (const [playerId, count] of Object.entries(room.votes)) {
    if (count > maxVotes) {
      maxVotes = count;
      mostVotedPlayer = playerId;
    }
  }
  const imposterCaught = mostVotedPlayer === room.imposterId;
  if (imposterCaught) {
    room.phase = 'gameOver';
    room.gameEnded = true;
    room.winner = 'civilians';
  } else {
    if (room.currentRound >= room.maxRounds) {
      room.phase = 'gameOver';
      room.gameEnded = true;
      room.winner = 'imposter';
    } else {
      setTimeout(() => {
        room.currentRound++;
        room.phase = 'words';
        room.votes = {};
        assignWordsAndImposter(room);
        setTimeout(() => {
          if (room.phase === 'words') {
            room.phase = 'clues';
          }
        }, 10000);
      }, 5000);
    }
  }
}
function resetGameInRoom(roomId) {
  const room = getRoom(roomId);
  if (!room) return null;

  room.gameStarted = false;
  room.currentRound = 1;
  room.phase = 'lobby';
  room.wordPair = null;
  room.imposterId = null;
  room.votes = {};
  room.gameEnded = false;
  room.winner = null;

  room.players.forEach(player => {
    player.word = null;
    player.clue = null;
    player.vote = null;
    player.isImposter = false;
  });
  return room;
}

// ---------------------------
// REST endpoints
// ---------------------------
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});
app.post('/create-lobby', (req, res) => {
  try {
    const { playerId, playerName } = req.body;
    if (!playerId || !playerName) {
      return res.status(400).json({ error: 'Player ID and name are required' });
    }
    const room = createRoom(playerId, playerName);
    res.json({ success: true, roomId: room.id, room });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create lobby' });
  }
});
app.post('/join-lobby', (req, res) => {
  try {
    const { playerId, playerName, roomId } = req.body;
    if (!playerId || !playerName || !roomId) {
      return res.status(400).json({ error: 'Player ID, name, and room ID are required' });
    }
    const room = addPlayerToRoom(roomId, playerId, playerName);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ success: true, room });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post('/leave-lobby', (req, res) => {
  try {
    const { playerId, roomId } = req.body;
    if (!playerId || !roomId) {
      return res.status(400).json({ error: 'Player ID and room ID are required' });
    }
    removePlayerFromRoom(roomId, playerId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to leave lobby' });
  }
});
app.post('/start-game', (req, res) => {
  try {
    const { roomId, playerId } = req.body;
    if (!roomId || !playerId) {
      return res.status(400).json({ error: 'Room ID and player ID are required' });
    }
    const room = getRoom(roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isHost) {
      return res.status(403).json({ error: 'Only host can start the game' });
    }
    const updatedRoom = startGameInRoom(roomId);
    res.json({ success: true, room: updatedRoom });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.post('/submit-clue', (req, res) => {
  try {
    const { roomId, playerId, clue } = req.body;
    if (!roomId || !playerId || !clue) {
      return res.status(400).json({ error: 'Room ID, player ID, and clue are required' });
    }
    const room = submitClueInRoom(roomId, playerId, clue);
    if (!room) return res.status(404).json({ error: 'Room not found or invalid phase' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit clue' });
  }
});
app.post('/vote', (req, res) => {
  try {
    const { roomId, playerId, targetPlayerId } = req.body;
    if (!roomId || !playerId || !targetPlayerId) {
      return res.status(400).json({ error: 'Room ID, player ID, and target player ID are required' });
    }
    const room = submitVoteInRoom(roomId, playerId, targetPlayerId);
    if (!room) return res.status(404).json({ error: 'Room not found or invalid phase' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit vote' });
  }
});
app.post('/new-game', (req, res) => {
  try {
    const { roomId, playerId } = req.body;
    if (!roomId || !playerId) {
      return res.status(400).json({ error: 'Room ID and player ID are required' });
    }
    const room = getRoom(roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    const player = room.players.find(p => p.id === playerId);
    if (!player || !player.isHost) {
      return res.status(403).json({ error: 'Only host can start a new game' });
    }
    resetGameInRoom(roomId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to start new game' });
  }
});
app.get('/room/:roomId', (req, res) => {
  try {
    const room = getRoom(req.params.roomId);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ success: true, room });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get room data' });
  }
});

// Clean up old rooms periodically
setInterval(() => {
  const now = Date.now();
  const maxAge = 24 * 60 * 60 * 1000;
  for (const [roomId, room] of rooms.entries()) {
    if (now - room.createdAt > maxAge) {
      rooms.delete(roomId);
      console.log(`Cleaned up old room: ${roomId}`);
    }
  }
}, 60 * 60 * 1000);

// ---------------------------
// Socket.io: basic placeholder (optional)
// ---------------------------
io.on('connection', (socket) => {
  console.log('Socket connected:', socket.id);
  socket.on('disconnect', () => console.log('Socket disconnected:', socket.id));
});

// ---------------------------
// Start server
// ---------------------------
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Imposter game server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

module.exports = app;
