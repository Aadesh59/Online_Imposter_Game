// Get DOM elements
const landing = document.getElementById("landing");
const lobby = document.getElementById("lobby");
const game = document.getElementById("game");
const loading = document.getElementById("loading");
const errorDisplay = document.getElementById("errorDisplay");
const joinForm = document.getElementById("joinForm");
const displayRoomId = document.getElementById("displayRoomId");
const playerCount = document.getElementById("playerCount");
const playersList = document.getElementById("playersList");
const startGameBtn = document.getElementById("startGameBtn");

// Show join form
function showJoinForm() {
    joinForm.classList.toggle("hidden");
}

// Simple navigation logic
function showScreen(screen) {
    [landing, lobby, game, loading].forEach(s => s.classList.remove("active"));
    screen.classList.add("active");
}

// Create lobby (mock)
function createLobby() {
    const playerName = document.getElementById("playerName").value.trim();
    if (!playerName) return showError("Please enter your name!");
    showScreen(loading);
    setTimeout(() => {
        displayRoomId.textContent = generateRoomId();
        playerCount.textContent = 1;
        playersList.innerHTML = `<div class="player-item">${playerName}</div>`;
        startGameBtn.disabled = false;
        showScreen(lobby);
    }, 1000);
}

// Join lobby (mock)
function joinLobby() {
    const playerName = document.getElementById("playerName").value.trim();
    const roomId = document.getElementById("roomId").value.trim();
    if (!playerName || !roomId) return showError("Please enter your name and room ID!");
    showScreen(loading);
    setTimeout(() => {
        displayRoomId.textContent = roomId;
        playerCount.textContent = 2;
        playersList.innerHTML = `<div class="player-item">Player1</div><div class="player-item">${playerName}</div>`;
        startGameBtn.disabled = true; // Only creator can start
        showScreen(lobby);
    }, 1000);
}

// Leave lobby
function leaveLobby() {
    showScreen(landing);
}

// Generate random 6-digit room ID
function generateRoomId() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Show error
function showError(msg) {
    errorDisplay.textContent = msg;
    errorDisplay.classList.remove("hidden");
    setTimeout(() => errorDisplay.classList.add("hidden"), 3000);
}

// Start game (mock)
startGameBtn.addEventListener("click", () => {
    showScreen(game);
    // Mock word display
    document.getElementById("playerWord").textContent = "APPLE";
    document.getElementById("wordSection").classList.remove("hidden");
});
