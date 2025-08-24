const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- Chat Elements & Variables ---
const chatLog = document.getElementById('chat-log');
const chatInput = document.getElementById('chat-input');
let chatHistory = [];

// --- Game Objects & Variables ---
const player = {
    x: canvas.width / 2 - 15,
    y: canvas.height - 40,
    width: 30,
    height: 30,
    color: 'blue',
    dx: 0, dy: 0, jumpStrength: 15,
    isJumping: false, isCharging: false, chargePower: 0, maxCharge: 100,
    direction: 'right'
};

const platforms = [];
const backgroundStars = [];
const distanceMarkers = [];
const debris = [];
let keys = {};
const gravity = 0.5;

let cameraY = 0, score = 0, highScore = 0, highestY = player.y;
let nextMarkerScore = 100, platformGenerationY = canvas.height, deathY = canvas.height;
let isMusicStarted = false;

// --- CHAT FUNCTIONS ---
function initChat() {
    const savedChat = localStorage.getItem('jumpKingChatHistory');
    if (savedChat) {
        chatHistory = JSON.parse(savedChat);
        renderChat();
    }

    chatInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
}

function sendMessage() {
    const message = chatInput.value.trim();
    if (message !== '') {
        chatHistory.push(message);
        localStorage.setItem('jumpKingChatHistory', JSON.stringify(chatHistory));
        renderChat();
        chatInput.value = '';
        chatInput.blur(); // Remove focus from chat input after sending
    }
}

function renderChat() {
    chatLog.innerHTML = '';
    chatHistory.forEach(msg => {
        const msgElement = document.createElement('div');
        msgElement.className = 'chat-message';
        msgElement.textContent = msg;
        chatLog.appendChild(msgElement);
    });
    chatLog.scrollTop = chatLog.scrollHeight; // Auto-scroll to bottom
}

// --- GAME FUNCTIONS ---
function resetGame() {
    const savedScore = localStorage.getItem('jumpKingHighScore');
    highScore = savedScore ? parseInt(savedScore) : 0;
    cameraY = 0; score = 0; keys = {}; deathY = canvas.height;
    distanceMarkers.length = 0; debris.length = 0; nextMarkerScore = 100;

    createPlatforms();
    createBackground();

    const startPlatform = platforms[0];
    player.x = startPlatform.x + (startPlatform.width / 2) - (player.width / 2);
    player.y = startPlatform.y - player.height;
    player.dx = 0; player.dy = 0; player.isJumping = false; player.direction = 'right';
    highestY = player.y;
}

function createPlatforms() {
    platforms.length = 0;
    platforms.push({ x: canvas.width / 2 - 60, y: canvas.height - 20, width: 120, height: 20, isMoving: false, isBreakable: false });
    for (let i = canvas.height - 150; i > -5000; i -= 80) generateNewPlatform(i);
    platformGenerationY = -5000;
}

function createBackground() {
    backgroundStars.length = 0;
    for (let i = 0; i < 800; i++) backgroundStars.push({ x: Math.random() * canvas.width, y: Math.random() * (canvas.height * 8) - (canvas.height * 4), size: Math.random() * 2 + 1, speed: Math.random() * 0.5 + 0.1 });
}

function generateNewPlatform(y) {
    const p = { x: Math.random() * (canvas.width - 100), y: y, width: 80 + Math.random() * 40, height: 10, isMoving: false, isBreakable: false, isBreaking: false, isDestroyed: false, breakTimer: 60, respawnTimer: 180, dx: 0 };
    const rand = Math.random();
    if (rand < 0.2 && y < canvas.height - 100) { p.isMoving = true; p.initialX = p.x; p.moveRange = 50 + Math.random() * 50; p.moveSpeed = 0.5 + Math.random() * 0.5; }
    else if (rand > 0.75 && y < canvas.height - 100) { p.isBreakable = true; }
    platforms.push(p);
}

function createDebris(platform) {
    for (let i = 0; i < 6; i++) debris.push({ x: platform.x + platform.width / 2, y: platform.y, size: Math.random() * 4 + 2, dx: (Math.random() - 0.5) * 8, dy: (Math.random() - 0.5) * 5 });
}

function generateMorePlatforms() {
    let y = platformGenerationY;
    while (y > cameraY - canvas.height) { generateNewPlatform(y); y -= 80 + Math.random() * 40; }
    platformGenerationY = y;
}

function update() {
    // Platform & Debris Logic
    for (let i = platforms.length - 1; i >= 0; i--) {
        const p = platforms[i];
        if (p.isMoving && !p.isDestroyed) { const oldX = p.x; p.x = p.initialX + p.moveRange * Math.sin(Date.now() / 1000 * p.moveSpeed); p.dx = p.x - oldX; } else { p.dx = 0; }
        if (p.isBreaking) { p.breakTimer--; if (p.breakTimer <= 0) { createDebris(p); p.isBreaking = false; p.isDestroyed = true; p.respawnTimer = 180; } }
        if (p.isDestroyed) { p.respawnTimer--; if (p.respawnTimer <= 0) { p.isDestroyed = false; p.breakTimer = 60; } }
    }
    for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.x += d.dx; d.y += d.dy; d.dy += gravity * 0.5; if (d.y > cameraY + canvas.height) debris.splice(i, 1); }

    // Player Input-Dependent Logic (only if chat input is not focused)
    if (document.activeElement !== chatInput) {
        // Player Ground Movement
        let onPlatformDx = 0;
        if (!player.isJumping) {
            platforms.forEach(p => { if (!p.isDestroyed && player.y + player.height > p.y - 1 && player.y + player.height < p.y + 1 && player.x < p.x + p.width && player.x + p.width > p.x) { onPlatformDx = p.dx; } });
            player.x += onPlatformDx;
            if (!player.isCharging) { if (keys['ArrowLeft']) { player.x -= 3; player.direction = 'left'; } if (keys['ArrowRight']) { player.x += 3; player.direction = 'right'; } }
        }

        // Jump Charging & Execution
        if (keys[' '] && !player.isJumping) {
            if (!isMusicStarted) { const bgm = document.getElementById('bgm'); if (bgm) { bgm.play().catch(e => console.error("BGM play failed", e)); } isMusicStarted = true; }
            player.isCharging = true; if (player.chargePower < player.maxCharge) player.chargePower += 2;
        } else {
            if (player.isCharging) {
                player.isCharging = false; player.isJumping = true;
                const jumpSound = document.getElementById('jump-sound'); if (jumpSound) { jumpSound.currentTime = 0; jumpSound.play(); }
                const jumpAngle = player.direction === 'left' ? -1 : 1; player.dx = 5 * jumpAngle; player.dy = -player.jumpStrength * (player.chargePower / player.maxCharge); player.chargePower = 0;
            }
        }
    }

    // Physics (always runs)
    player.dy += gravity; player.x += player.dx; player.y += player.dy;

    // Camera, World Gen, Score (always runs)
    cameraY = player.y - canvas.height / 2;
    if (player.y < highestY) {
        highestY = player.y; score = Math.floor((deathY - highestY) / 10);
        if (score > highScore) highScore = score;
        if (score >= nextMarkerScore) { distanceMarkers.push({ y: highestY, label: nextMarkerScore + 'm' }); nextMarkerScore += 100; }
    }
    if (cameraY < platformGenerationY + canvas.height) generateMorePlatforms();

    // Star Movement (always runs)
    backgroundStars.forEach(star => { star.y += star.speed * 0.5; });

    // Collisions & Boundaries (always runs)
    if (player.dy > 0) {
        platforms.forEach(platform => {
            if (!platform.isDestroyed && player.x < platform.x + platform.width && player.x + player.width > platform.x && player.y + player.height > platform.y && player.y + player.height < platform.y + player.dy + 1) {
                player.isJumping = false; player.dy = 0; player.dx = 0; player.y = platform.y - player.height;
                if (platform.isBreakable && !platform.isBreaking) { platform.isBreaking = true; }
            }
        });
    }
    if (player.x < 0) { player.x = 0; player.dx *= -0.5; }
    if (player.x + player.width > canvas.width) { player.x = canvas.width - player.width; player.dx *= -0.5; }
    if (player.y > deathY + 100) { localStorage.setItem('jumpKingHighScore', highScore); resetGame(); }

    draw();
    requestAnimationFrame(update);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Background
    backgroundStars.forEach(star => { const drawY = star.y - cameraY * star.speed; const wrappedY = (drawY % canvas.height + canvas.height) % canvas.height; ctx.fillStyle = `rgba(150, 150, 150, ${star.speed * 1.5})`; ctx.beginPath(); ctx.arc(star.x, wrappedY, star.size, 0, Math.PI * 2); ctx.fill(); });

    ctx.save();
    ctx.translate(0, -cameraY);

    // Debris
    ctx.fillStyle = '#8B4513';
    debris.forEach(d => { ctx.fillRect(d.x, d.y, d.size, d.size); });

    // Distance Markers
    ctx.fillStyle = '#c2c2c2'; ctx.font = '12px Arial';
    distanceMarkers.forEach(marker => { ctx.fillRect(0, marker.y, 20, 1); ctx.fillText(marker.label, 25, marker.y + 4); });

    // Platforms
    platforms.forEach(p => {
        if (p.isDestroyed && p.respawnTimer > 60) { /* Don't draw */ } else {
            let alpha = 1.0; if (p.isDestroyed) { alpha = 1.0 - (p.respawnTimer / 60); }
            let baseColor = p.isMoving ? '106, 142, 127' : '0, 128, 0';
            if (p.isBreakable) { baseColor = p.isBreaking ? '210, 105, 30' : '139, 69, 19'; }
            ctx.fillStyle = `rgba(${baseColor}, ${alpha})`;
            ctx.fillRect(p.x, p.y, p.width, p.height);
        }
    });

    // Player
    ctx.fillStyle = player.color;
    let pX = player.x, pY = player.y, pW = player.width, pH = player.height;
    if (player.isCharging) { pH = player.height * 0.8; pW = player.width * 1.2; pY = player.y + (player.height - pH); pX = player.x - (pW - player.width) / 2; }
    ctx.fillRect(pX, pY, pW, pH);
    ctx.fillStyle = 'white'; const eyeSize = 5;
    let eyeX = player.direction === 'right' ? pX + pW - eyeSize * 1.5 : pX + eyeSize * 0.5;
    ctx.fillRect(eyeX, pY + pH / 4, eyeSize, eyeSize);

    ctx.restore();

    // UI
    ctx.fillStyle = 'black'; ctx.font = '20px Arial'; ctx.textAlign = 'left';
    ctx.fillText('Score: ' + score + 'm', 10, 30);
    ctx.fillText('Best: ' + highScore + 'm', 10, 55);

    if (player.isCharging) { const chargeBarY = player.y - cameraY - 20; ctx.fillStyle = 'gray'; ctx.fillRect(player.x, chargeBarY, player.width, 10); ctx.fillStyle = 'red'; ctx.fillRect(player.x, chargeBarY, player.width * (player.chargePower / player.maxCharge), 10); }
}

// --- INIT & START ---
function init() {
    initChat();
    resetGame();
    update();
}

// --- Event Listeners ---
window.addEventListener('keydown', e => {
    // Process game input only if chat input is not focused
    if (document.activeElement !== chatInput) {
        keys[e.key] = true;
        // Prevent default browser actions for arrow keys and spacebar
        if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
            e.preventDefault();
        }
    }
});
window.addEventListener('keyup', e => {
    if (document.activeElement !== chatInput) {
        keys[e.key] = false;
    }
});

init();