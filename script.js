const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HUD Elements
const levelText = document.getElementById("level");
const scoreText = document.getElementById("score");
const timerText = document.getElementById("timer");
const noiseText = document.getElementById("noiseText");
const noiseBar = document.getElementById("noiseBar");
const packageStatus = document.getElementById("packageStatus");

const gameMessage = document.getElementById("gameMessage");
const messageTitle = document.getElementById("messageTitle");
const messageText = document.getElementById("messageText");
const startBtn = document.getElementById("startBtn");

// Game settings
const WIDTH = canvas.width;
const HEIGHT = canvas.height;

let gameRunning = false;
let gameOver = false;
let score = 0;
let timeLeft = 120;
let noise = 0;
let lastTime = 0;
let animationId = null;

const keys = {};

const player = {
    x: 65,
    y: 465,
    width: 28,
    height: 34,
    speed: 190,
    color: "#38bdf8",
    carrying: false
};

const packageItem = {
    x: 145,
    y: 95,
    width: 25,
    height: 25,
    delivered: false
};

const destination = {
    x: 805,
    y: 75,
    width: 65,
    height: 65
};

// Obstacles
const obstacles = [
    { x: 190, y: 0, width: 35, height: 260 },
    { x: 190, y: 340, width: 35, height: 200 },

    { x: 350, y: 120, width: 35, height: 320 },

    { x: 510, y: 0, width: 35, height: 200 },
    { x: 510, y: 280, width: 35, height: 260 },

    { x: 680, y: 150, width: 35, height: 300 },

    { x: 270, y: 455, width: 150, height: 25 }
];

// Sound sensors
const sensors = [
    { x: 290, y: 80, radius: 105 },
    { x: 440, y: 255, radius: 100 },
    { x: 610, y: 85, radius: 100 },
    { x: 760, y: 365, radius: 110 }
];

// Keyboard controls
document.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (
        ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
        .includes(key)
    ) {
        event.preventDefault();
    }

    keys[key] = true;

    if (key === "e" && !event.repeat) {
        interact();
    }

    if (key === "r" && !event.repeat) {
        resetGame();
    }
});

document.addEventListener("keyup", (event) => {
    keys[event.key.toLowerCase()] = false;
});

// Start button
startBtn.addEventListener("click", () => {
    resetGame();
});

// Restart button
document.getElementById("restartBtn")
    .addEventListener("click", resetGame);

// Start game
function resetGame() {
    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    player.x = 65;
    player.y = 465;
    player.carrying = false;

    packageItem.x = 145;
    packageItem.y = 95;
    packageItem.delivered = false;

    score = 0;
    timeLeft = 120;
    noise = 0;

    gameRunning = true;
    gameOver = false;

    for (const key in keys) {
        keys[key] = false;
    }

    gameMessage.style.display = "none";

    updateHUD();

    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
}

// Player and package interaction
function interact() {
    if (!gameRunning || gameOver) return;

    const distance = Math.hypot(
        player.x + player.width / 2 -
        (packageItem.x + packageItem.width / 2),

        player.y + player.height / 2 -
        (packageItem.y + packageItem.height / 2)
    );

    if (!player.carrying && !packageItem.delivered && distance < 55) {
        player.carrying = true;
        noise = Math.min(100, noise + 8);
        updateHUD();
        return;
    }

    const destinationDistance = Math.hypot(
        player.x + player.width / 2 -
        (destination.x + destination.width / 2),

        player.y + player.height / 2 -
        (destination.y + destination.height / 2)
    );

    if (player.carrying && destinationDistance < 65) {
        player.carrying = false;
        packageItem.delivered = true;
        score += 100;

        updateHUD();
        endGame(true);
    }
}

// Collision detection
function isColliding(x, y, width, height, obstacle) {
    return (
        x < obstacle.x + obstacle.width &&
        x + width > obstacle.x &&
        y < obstacle.y + obstacle.height &&
        y + height > obstacle.y
    );
}

// Check all obstacle collisions
function checkCollision(x, y) {
    if (
        x < 0 ||
        y < 0 ||
        x + player.width > WIDTH ||
        y + player.height > HEIGHT
    ) {
        return true;
    }

    return obstacles.some(obstacle =>
        isColliding(
            x,
            y,
            player.width,
            player.height,
            obstacle
        )
    );
}

// Player movement
function movePlayer(deltaTime) {
    let dx = 0;
    let dy = 0;

    if (keys["arrowleft"] || keys["a"]) dx--;
    if (keys["arrowright"] || keys["d"]) dx++;
    if (keys["arrowup"] || keys["w"]) dy--;
    if (keys["arrowdown"] || keys["s"]) dy++;

    const moving = dx !== 0 || dy !== 0;

    if (!moving) return;

    // Normalize diagonal movement
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;

    // Shift = slow movement
    const slowMode = keys["shift"];
    const speed = slowMode ? 85 : player.speed;

    const moveX = dx * speed * deltaTime;
    const moveY = dy * speed * deltaTime;

    const nextX = player.x + moveX;
    const nextY = player.y + moveY;

    // Horizontal collision
    if (!checkCollision(nextX, player.y)) {
        player.x = nextX;
    }

    // Vertical collision
    if (!checkCollision(player.x, nextY)) {
        player.y = nextY;
    }

    // Noise generation
    if (slowMode) {
        noise += 7 * deltaTime;
    } else {
        noise += 25 * deltaTime;
    }

    noise = Math.min(100, noise);
}

// Sound sensor detection
function checkSensors() {
    for (const sensor of sensors) {
        const distance = Math.hypot(
            player.x + player.width / 2 - sensor.x,
            player.y + player.height / 2 - sensor.y
        );

        if (distance < sensor.radius && noise >= 45) {
            endGame(false);
            return;
        }
    }
}

// Update game
function update(deltaTime) {
    if (!gameRunning || gameOver) return;

    movePlayer(deltaTime);

    // Noise decreases when player is not moving
    const moving =
        keys["arrowleft"] ||
        keys["arrowright"] ||
        keys["arrowup"] ||
        keys["arrowdown"] ||
        keys["w"] ||
        keys["a"] ||
        keys["s"] ||
        keys["d"];

    if (!moving) {
        noise -= 22 * deltaTime;
    }

    noise = Math.max(0, Math.min(100, noise));

    // Check sound sensors
    checkSensors();

    // Timer
    timeLeft -= deltaTime;

    if (timeLeft <= 0) {
        timeLeft = 0;
        endGame(false);
    }

    updateHUD();
}

// Drawing background
function drawBackground() {
    ctx.fillStyle = "#172554";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Floor grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
    ctx.lineWidth = 1;

    for (let x = 0; x < WIDTH; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, HEIGHT);
        ctx.stroke();
    }

    for (let y = 0; y < HEIGHT; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
    }
}

// Draw obstacles
function drawObstacles() {
    for (const obstacle of obstacles) {
        ctx.fillStyle = "#64748b";
        ctx.fillRect(
            obstacle.x,
            obstacle.y,
            obstacle.width,
            obstacle.height
        );

        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.strokeRect(
            obstacle.x,
            obstacle.y,
            obstacle.width,
            obstacle.height
        );
    }
}

// Draw sound sensors
function drawSensors() {
    for (const sensor of sensors) {
        // Detection zone
        ctx.beginPath();
        ctx.arc(
            sensor.x,
            sensor.y,
            sensor.radius,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "rgba(239, 68, 68, 0.10)";
        ctx.fill();

        ctx.strokeStyle = "rgba(248, 113, 113, 0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Sensor device
        ctx.beginPath();
        ctx.arc(sensor.x, sensor.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = "#ef4444";
        ctx.fill();

        ctx.fillStyle = "white";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText("S", sensor.x, sensor.y + 4);
    }
}

// Draw destination
function drawDestination() {
    ctx.fillStyle = "#14532d";
    ctx.fillRect(
        destination.x,
        destination.y,
        destination.width,
        destination.height
    );

    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = 3;
    ctx.strokeRect(
        destination.x,
        destination.y,
        destination.width,
        destination.height
    );

    ctx.fillStyle = "#4ade80";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
        "GOAL",
        destination.x + destination.width / 2,
        destination.y + 40
    );
}

// Draw package
function drawPackage() {
    if (packageItem.delivered || player.carrying) return;

    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(
        packageItem.x,
        packageItem.y,
        packageItem.width,
        packageItem.height
    );

    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 3;
    ctx.strokeRect(
        packageItem.x,
        packageItem.y,
        packageItem.width,
        packageItem.height
    );

    ctx.fillStyle = "#111827";
    ctx.font = "bold 17px Arial";
    ctx.textAlign = "center";
    ctx.fillText(
        "P",
        packageItem.x + 12,
        packageItem.y + 18
    );
}

// Draw player
function drawPlayer() {
    // Player body
    ctx.fillStyle = player.color;

    ctx.fillRect(
        player.x,
        player.y,
        player.width,
        player.height
    );

    // Head
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(
        player.x + 14,
        player.y + 8,
        7,
        0,
        Math.PI * 2
    );
    ctx.fill();

    // Package carried by player
    if (player.carrying) {
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(
            player.x + 19,
            player.y - 8,
            17,
            17
        );
    }
}

// Draw game
function draw() {
    drawBackground();
    drawDestination();
    drawSensors();
    drawObstacles();
    drawPackage();
    drawPlayer();

    // Interaction instruction
    ctx.fillStyle = "white";
    ctx.font = "14px Arial";
    ctx.textAlign = "left";

    if (!player.carrying && !packageItem.delivered) {
        ctx.fillText("Go near package and press E", 15, 25);
    } else if (player.carrying) {
        ctx.fillText("Reach GOAL and press E", 15, 25);
    }
}

// Update HUD
function updateHUD() {
    levelText.textContent = "01";
    scoreText.textContent = score;
    timerText.textContent = Math.ceil(timeLeft);
    noiseText.textContent = Math.round(noise) + "%";

    noiseBar.style.width = noise + "%";

    if (noise < 45) {
        noiseBar.style.background = "#22c55e";
    } else {
        noiseBar.style.background = "#ef4444";
    }

    packageStatus.textContent =
        packageItem.delivered ? "DELIVERED" :
        player.carrying ? "CARRYING" :
        "NOT PICKED";
}

// End game
function endGame(won) {
    if (gameOver) return;

    gameOver = true;
    gameRunning = false;

    gameMessage.style.display = "flex";

    if (won) {
        messageTitle.textContent = "🎉 DELIVERY SUCCESS!";
        messageText.textContent =
            "You delivered the package silently! Score: " + score;
        startBtn.textContent = "PLAY AGAIN";
    } else {
        messageTitle.textContent = "🚨 MISSION FAILED!";
        messageText.textContent =
            timeLeft <= 0
                ? "Time is over! Try again."
                : "A sound sensor detected you! Try again.";
        startBtn.textContent = "RETRY GAME";
    }
}

// Main game loop
function gameLoop(currentTime) {
    const deltaTime = Math.min(
        (currentTime - lastTime) / 1000,
        0.05
    );

    lastTime = currentTime;

    update(deltaTime);
    draw();

    if (gameRunning && !gameOver) {
        animationId = requestAnimationFrame(gameLoop);
    }
}

// Initial screen
draw();
updateHUD();