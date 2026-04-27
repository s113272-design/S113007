const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const gameInstructions = document.getElementById('gameInstructions');

// Image Assets
const playerImages = {};
const bulletImage = new Image();
const enemyImages = {}; // Changed to an object for multiple enemy types
let imagesLoaded = false;

// Function to load all images
function loadImages() {
    const imagePromises = [];

    // Player character images
    playerImages['dog'] = new Image();
    playerImages['dog'].src = 'images/dog.jpg';
    imagePromises.push(new Promise(resolve => { playerImages['dog'].onload = resolve; }));

    playerImages['cat'] = new Image();
    playerImages['cat'].src = 'images/cat.jpg';
    imagePromises.push(new Promise(resolve => { playerImages['cat'].onload = resolve; }));

    playerImages['penguin'] = new Image();
    playerImages['penguin'].src = 'images/penguin.png';
    imagePromises.push(new Promise(resolve => { playerImages['penguin'].onload = resolve; }));

    // Bullet image
    bulletImage.src = 'images/bomb.jpg';
    imagePromises.push(new Promise(resolve => { bulletImage.onload = resolve; }));

    // Enemy images
    enemyImages['fish'] = new Image();
    enemyImages['fish'].src = 'images/fish.png';
    imagePromises.push(new Promise(resolve => { enemyImages['fish'].onload = resolve; }));

    enemyImages['mouse'] = new Image();
    enemyImages['mouse'].src = 'images/mouse.png';
    imagePromises.push(new Promise(resolve => { enemyImages['mouse'].onload = resolve; }));

    enemyImages['bone'] = new Image();
    enemyImages['bone'].src = 'images/bone.png';
    imagePromises.push(new Promise(resolve => { enemyImages['bone'].onload = resolve; }));

    return Promise.all(imagePromises).then(() => {
        imagesLoaded = true;
        console.log('All images loaded!');
    }).catch(error => {
        console.error('Error loading images:', error);
    });
}

// Game States
const GAME_STATE_WAITING_TO_START = 'WAITING_TO_START';
const GAME_STATE_START = 'START';
const GAME_STATE_PLAYING = 'PLAYING';
const GAME_STATE_GAME_OVER = 'GAME_OVER';
let gameState = GAME_STATE_WAITING_TO_START;

// Player Class
class Player {
    constructor(x, y, width, height, color, speed, image = null) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
        this.speed = speed;
        this.dx = 0; // Delta x for movement
        this.image = image;
        this.maxHealth = 100;
        this.health = this.maxHealth; // Initial health
    }

    draw(ctx) {
        if (this.image) {
            ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
    }

    update(canvas) {
        this.x += this.dx;

        // Boundary detection
        if (this.x < 0) {
            this.x = 0;
        }
        if (this.x + this.width > canvas.width) {
            this.x = canvas.width - this.width;
        }
    }
}

// Bullet Class
class Bullet {
    constructor(x, y, width, height, color, speed, image = null) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
        this.speed = speed;
        this.image = image;
    }

    draw(ctx) {
        if (this.image) {
            ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
    }

    update() {
        this.y -= this.speed;
    }

    isOffscreen() {
        return this.y < 0;
    }
}

// Enemy Class
class Enemy {
    constructor(x, y, width, height, color, speed, image = null, type) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
        this.speed = speed;
        this.image = image;
        this.type = type; // New property for enemy type
    }

    draw(ctx) {
        if (this.image) {
            ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
        } else {
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
        }
    }

    update() {
        this.y += this.speed;
    }

    isOffscreen(canvas) {
        return this.y > canvas.height;
    }
}

// Game Objects
const player = new Player(canvas.width / 2 - 25, canvas.height - 60, 50, 50, 'cyan', 8);
const bullets = [];
const enemies = [];

// Game Settings
const bulletSpeed = 12; // Increased bullet speed
const enemyWidth = 50;
const enemyHeight = 50;
const enemySpeed = 4; // Increased enemy speed
let enemySpawnInterval = 1000; // Initial spawn interval (faster)
let lastEnemySpawnTime = 0;

// Character Selection
const characters = [
    { name: '狗狗', color: 'brown', imageKey: 'dog' },
    { name: '貓咪', color: 'orange', imageKey: 'cat' },
    { name: '企鵝', color: 'white', imageKey: 'penguin' }
];

// Diet Rules: what each character "eats" (gains health from) and "shoots" (gains score from)
const dietRules = {
    'penguin': { eats: 'fish', shoots: ['mouse', 'bone'] },
    'cat': { eats: 'mouse', shoots: ['fish', 'bone'] },
    'dog': { eats: 'bone', shoots: ['fish', 'mouse'] }
};

let selectedCharacterIndex = 0;

// Score
let score = 0;
let lastShotTime = 0;
const shootCooldown = 200; // 200 milliseconds cooldown

// --- Drawing Functions ---
function drawPlayer() {
    player.draw(ctx);
}

function drawBullets() {
    bullets.forEach(bullet => bullet.draw(ctx));
}

function drawEnemies() {
    enemies.forEach(enemy => enemy.draw(ctx));
}

function drawScore() {
    ctx.fillStyle = '#6A5ACD'; // Medium purple for score
    ctx.font = '24px sans-serif';
    ctx.fillText(`分數: ${score}`, 10, 30);
}

function drawHealth() {
    ctx.fillStyle = 'red';
    ctx.font = '24px sans-serif';
    ctx.fillText(`生命: ${player.health}`, 10, 60);
}

function drawWaitingToStartScreen() {
    ctx.fillStyle = '#6A5ACD'; // Medium purple for title
    ctx.font = '48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('毛茸茸爆破隊', canvas.width / 2, canvas.height / 2 - 50);

    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#8A2BE2'; // Softer purple for start prompt
    ctx.fillText('按空白鍵開始', canvas.width / 2, canvas.height / 2 + 20);
    gameInstructions.style.display = 'none'; // Hide instructions
}

function drawCharacterSelectionScreen() {
    ctx.fillStyle = '#6A5ACD'; // Medium purple for title
    ctx.font = '48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('毛茸茸爆破隊', canvas.width / 2, canvas.height / 2 - 80);

    ctx.fillStyle = '#6A5ACD'; // Medium purple for character selection prompt
    ctx.font = '24px sans-serif';
    ctx.fillText('選擇你的戰機:', canvas.width / 2, canvas.height / 2 - 20);

    // Draw selected character
    const selectedChar = characters[selectedCharacterIndex];
    const charImage = playerImages[selectedChar.imageKey];
    if (charImage && charImage.complete) {
        ctx.drawImage(charImage, canvas.width / 2 - 25, canvas.height / 2 + 10, 50, 50);
    } else {
        ctx.fillStyle = selectedChar.color;
        ctx.fillRect(canvas.width / 2 - 25, canvas.height / 2 + 10, 50, 50);
    }
    ctx.fillStyle = '#4B0082'; // Darker purple for text
    ctx.fillText(selectedChar.name, canvas.width / 2, canvas.height / 2 + 80);

    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#8A2BE2'; // Softer purple for instructions
    ctx.fillText('<-- 使用左右鍵選擇 -->', canvas.width / 2, canvas.height / 2 + 120);

    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#8A2BE2'; // Softer purple for start prompt
    ctx.fillText('按空白鍵開始', canvas.width / 2, canvas.height / 2 + 180);
    gameInstructions.style.display = 'block'; // Show instructions
}

function drawGameOverScreen() {
    ctx.fillStyle = '#6A5ACD'; // Medium purple for game over title
    ctx.font = '60px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('遊戲結束', canvas.width / 2, canvas.height / 2 - 50);
    ctx.font = '30px sans-serif';
    ctx.fillStyle = '#8A2BE2'; // Softer purple for final score
    ctx.fillText(`最終分數: ${score}`, canvas.width / 2, canvas.height / 2);
    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#8A2BE2'; // Softer purple for restart prompt
    ctx.fillText('按空白鍵重新開始', canvas.width / 2, canvas.height / 2 + 50);
    gameInstructions.style.display = 'none'; // Hide instructions
}

// --- Update Functions ---
function updateGameObjects() {
    player.update(canvas);

    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].update();
        if (bullets[i].isOffscreen()) {
            bullets.splice(i, 1);
        }
    }

    for (let i = enemies.length - 1; i >= 0; i--) {
        enemies[i].update();
        if (enemies[i].isOffscreen(canvas)) {
            enemies.splice(i, 1);
        }
    }
}

// --- Collision Detection ---
function detectCollisions() {
    // Bullet and Enemy collisions
    for (let i = bullets.length - 1; i >= 0; i--) {
        for (let j = enemies.length - 1; j >= 0; j--) {
            const bullet = bullets[i];
            const enemy = enemies[j];

            if (bullet.x < enemy.x + enemy.width &&
                bullet.x + bullet.width > enemy.x &&
                bullet.y < enemy.y + enemy.height &&
                bullet.y + bullet.height > enemy.y) {
                
                // Collision occurred
                bullets.splice(i, 1); // Remove bullet

                const selectedCharKey = characters[selectedCharacterIndex].imageKey;
                const rules = dietRules[selectedCharKey];

                if (enemy.type === rules.eats) {
                    // Player shot their food. No health gain, no score from shooting food.
                    // Just destroy it.
                } else if (rules.shoots.includes(enemy.type)) {
                    // Player shot something they are supposed to shoot, gain score
                    score += 10; 
                }
                // If player shoots something they shouldn't (not eats, not shoots), no score, no health, just destroy
                enemies.splice(j, 1); // Remove enemy
                break; // A single bullet can only hit one enemy
            }
        }
    }

    // Enemy and Player collisions
    for (let i = enemies.length - 1; i >= 0; i--) {
        const enemy = enemies[i];
        if (player.x < enemy.x + enemy.width &&
            player.x + player.width > enemy.x &&
            player.y < enemy.y + enemy.height &&
            player.y + player.height > enemy.y) {
            
            const selectedCharKey = characters[selectedCharacterIndex].imageKey;
            const rules = dietRules[selectedCharKey];

            if (enemy.type === rules.eats) {
                // Player touched their food, gain health, no score
                player.health = Math.min(player.maxHealth, player.health + 5); // Gain 5 health (reduced)
            } else {
                // Player touched something they don't eat, lose health
                player.health -= 30; // Lose 30 health (increased)
            }
            enemies.splice(i, 1); // Remove enemy

            if (player.health <= 0) {
                // Game Over
                gameState = GAME_STATE_GAME_OVER;
            }
        }
    }
}

// Enemy Types for spawning
const enemyTypes = ['fish', 'mouse', 'bone']; // All possible enemy types
const foodSpawnProbability = 0.2; // 20% chance for the player's food to spawn

// --- Enemy Spawning ---
function spawnEnemy() {
    const currentTime = Date.now();
    if (currentTime - lastEnemySpawnTime > enemySpawnInterval) {
        const x = Math.random() * (canvas.width - enemyWidth);
        const y = -enemyHeight;
        
        let selectedEnemyType;
        const selectedCharKey = characters[selectedCharacterIndex].imageKey;
        const rules = dietRules[selectedCharKey];

        if (Math.random() < foodSpawnProbability) {
            // Spawn the player's food
            selectedEnemyType = rules.eats;
        } else {
            // Spawn one of the enemies the player is supposed to shoot
            const shootableEnemies = rules.shoots;
            const randomShootableIndex = Math.floor(Math.random() * shootableEnemies.length);
            selectedEnemyType = shootableEnemies[randomShootableIndex];
        }

        const selectedEnemyImage = enemyImages[selectedEnemyType];

        enemies.push(new Enemy(x, y, enemyWidth, enemyHeight, 'green', enemySpeed, selectedEnemyImage, selectedEnemyType));
        lastEnemySpawnTime = currentTime;
        // Randomize next spawn time (0.2 to 1 seconds - faster)
        enemySpawnInterval = Math.random() * 800 + 200; 
    }
}

// --- Game Loop ---
function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height); // Clear canvas

    switch (gameState) {
        case GAME_STATE_WAITING_TO_START:
            drawWaitingToStartScreen();
            break;
        case GAME_STATE_START:
            drawCharacterSelectionScreen();
            break;
        case GAME_STATE_PLAYING:
            spawnEnemy();
            updateGameObjects();
            detectCollisions();
            drawPlayer();
            drawEnemies();
            drawBullets();
            drawScore();
            drawHealth(); // Draw player health
            gameInstructions.style.display = 'none'; // Hide instructions
            break;
        case GAME_STATE_GAME_OVER:
            drawGameOverScreen();
            break;
    }

    requestAnimationFrame(gameLoop);
}

// --- Controls ---
function keyDown(e) {
    if (gameState === GAME_STATE_WAITING_TO_START) {
        if (e.key === ' ' || e.key === 'Spacebar') {
            gameState = GAME_STATE_START; // Transition to character selection
        }
    } else if (gameState === GAME_STATE_PLAYING) {
        if (e.key === ' ' || e.key === 'Spacebar') {
            const currentTime = Date.now();
            if (currentTime - lastShotTime > shootCooldown) {
                // Shoot bullet
                bullets.push(new Bullet(player.x + player.width / 2 - 10, player.y, 20, 40, 'red', bulletSpeed, bulletImage)); // Pass bulletImage
                lastShotTime = currentTime;
            }
        }
    } else if (gameState === GAME_STATE_START) { // This is now character selection
        if (e.key === 'ArrowLeft') {
            selectedCharacterIndex = (selectedCharacterIndex - 1 + characters.length) % characters.length;
        } else if (e.key === 'ArrowRight') {
            selectedCharacterIndex = (selectedCharacterIndex + 1) % characters.length;
        } else if (e.key === ' ' || e.key === 'Spacebar') {
            if (imagesLoaded) { // Only start if images are loaded
                resetGame();
                gameState = GAME_STATE_PLAYING;
            } else {
                console.log('Images are still loading. Please wait...');
            }
        }
    } else if (gameState === GAME_STATE_GAME_OVER) {
        if (e.key === ' ' || e.key === 'Spacebar') {
            if (imagesLoaded) { // Only restart if images are loaded
                resetGame();
                gameState = GAME_STATE_PLAYING;
            } else {
                console.log('Images are still loading. Please wait...');
            }
        }
    }
}

function keyUp(e) {
    // No keyboard movement, so no keyUp needed for movement
}

function mouseMove(e) {
    if (gameState === GAME_STATE_PLAYING) {
        const mouseX = e.clientX - canvas.getBoundingClientRect().left;
        player.x = mouseX - player.width / 2;

        // Boundary detection
        if (player.x < 0) {
            player.x = 0;
        }
        if (player.x + player.width > canvas.width) {
            player.x = canvas.width - player.width;
        }
    }
}

function resetGame() {
    player.x = canvas.width / 2 - 25;
    player.y = canvas.height - 60;
    player.dx = 0;
    player.image = playerImages[characters[selectedCharacterIndex].imageKey]; // Apply selected character image
    player.health = player.maxHealth; // Reset player health
    bullets.length = 0;
    enemies.length = 0;
    score = 0;
    enemySpawnInterval = 2000;
    lastEnemySpawnTime = 0;
}

document.addEventListener('keydown', keyDown);
document.addEventListener('keyup', keyUp);
canvas.addEventListener('mousemove', mouseMove);

// Start the game loop after images are loaded
loadImages().then(() => {
    gameLoop();
});