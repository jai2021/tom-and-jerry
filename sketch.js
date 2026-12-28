// =============================================================================
// Constants
// =============================================================================

// Match garden.png dimensions (975x705) so image coordinates map 1:1 to canvas
const CANVAS_WIDTH = 975;
const CANVAS_HEIGHT = 705;

// Walkable ground bounds (keeps characters below the bushes and on screen)
const GROUND_MIN_X = 35;
const GROUND_MAX_X = CANVAS_WIDTH - 35;
const GROUND_MIN_Y = 390;
const GROUND_MAX_Y = CANVAS_HEIGHT - 32;

// Game screen states
const GAME_STATE_START = "START";
const GAME_STATE_PLAY = "PLAY";
const GAME_STATE_WIN = "WIN";
const GAME_STATE_LOSE = "LOSE";

// Cat AI states
const CAT_STATE_PATROL = "PATROL";
const CAT_STATE_CHASE = "CHASE";
const CAT_STATE_SEARCH = "SEARCH";

// Character tuning
const MOUSE_SPEED = 230; // pixels per second
const MOUSE_SCALE = 0.068;
const MOUSE_START_X = 120;
const MOUSE_START_Y = 580;
const CHEESE_POSE_SECONDS = 0.65; // how long mouse1 plays after pickup

const CAT_PATROL_SPEED = 115; // pixels per second
const CAT_SEARCH_SPEED = 140;
const CAT_CHASE_SPEED = 185; // slightly slower than mouse so escapes are fair
const CAT_SCALE = 0.085;
const CAT_START_X = 780;
const CAT_START_Y = 615;
const WAYPOINT_REACH_DIST = 10;

// Vision cone settings (degrees because p5.play enables angleMode(DEGREES))
const VISION_RANGE = 235;
const VISION_HALF_ANGLE = 32; // full cone width is 64 degrees
const SEARCH_WAIT_SECONDS = 3.0;

// Cheese settings
const TARGET_CHEESE_COUNT = 5;
const CHEESE_PICKUP_DIST = 42;
const CHEESE_POSITIONS = [
  { x: 255, y: 635 },
  { x: 430, y: 425 },
  { x: 645, y: 645 },
  { x: 845, y: 422 },
  { x: 878, y: 585 }
];

// Hiding spots measured from the 5 tree trunk bases in garden.png (975x705)
const HIDING_SPOTS = [
  { x: 120, y: 505, r: 52, label: "Left tree" },
  { x: 291, y: 395, r: 44, label: "Back-left tree" },
  { x: 526, y: 522, r: 54, label: "Center tree" },
  { x: 705, y: 412, r: 44, label: "Back-right tree" },
  { x: 938, y: 530, r: 46, label: "Right tree" }
];

// Waypoints loop through the garden lawn and along the dirt paths
const PATROL_WAYPOINTS = [
  { x: 780, y: 615 },
  { x: 380, y: 625 },
  { x: 185, y: 555 },
  { x: 345, y: 445 },
  { x: 640, y: 455 },
  { x: 845, y: 460 }
];

// Stamina drains completely over 4 seconds of hiding
const HIDE_MAX_SECONDS = 4.0;
const STAMINA_DRAIN_PER_SEC = 1 / HIDE_MAX_SECONDS;
const STAMINA_REFILL_PER_SEC = 0.35;
const STAMINA_RECOVER_THRESHOLD = 0.2;

// =============================================================================
// Global variables
// =============================================================================

let gardenImg;
let catStartImg;
let catWaitImg;
let catWalkAnim;

let mouseIdleImg;
let mouseCheeseImg;
let mouseMoveAnim;

let mouse;
let cat;

let gameState = GAME_STATE_START;
let catState = CAT_STATE_PATROL;
let catFacingAngle = 180; // degrees (0 = right, 180 = left)
let currentWaypointIndex = 1;
let lastSeenX = CAT_START_X;
let lastSeenY = CAT_START_Y;
let searchWaitTimer = 0;
let searchArrived = false;

let cheeses = [];
let cheeseCollected = 0;
let cheesePoseTimer = 0;

let stamina = 1.0; // 0 = empty, 1 = full
let isMouseHidden = false;
let isHideExhausted = false;
let activeHidingSpot = null;

let lastFrameMs = 0;
let debugMode = false;

// =============================================================================
// p5 lifecycle functions
// =============================================================================

function preload() {
  gardenImg = loadImage("garden.png");

  // Cat images (walk frames naturally face left)
  catStartImg = loadImage("cat1.png");
  catWaitImg = loadImage("cat4.png");
  catWalkAnim = loadAnimation("cat2.png", "cat3.png");

  // Mouse images (all naturally face right)
  mouseIdleImg = loadImage("mouse4.png");
  mouseCheeseImg = loadImage("mouse1.png");
  mouseMoveAnim = loadAnimation("mouse2.png", "mouse3.png");
}

function setup() {
  createCanvas(CANVAS_WIDTH, CANVAS_HEIGHT);
  catWalkAnim.frameDelay = 6;
  mouseMoveAnim.frameDelay = 5;

  createCharacters();
  resetGame(GAME_STATE_START);
  lastFrameMs = millis();

  // Prevent arrow keys and space from scrolling the browser page
  window.addEventListener("keydown", function(event) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
      event.preventDefault();
    }
  });
}

function draw() {
  const dt = computeDeltaSeconds();

  image(gardenImg, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  handleGlobalKeys();

  if (gameState === GAME_STATE_PLAY) {
    updatePlayState(dt);
  } else if (gameState === GAME_STATE_START) {
    renderStartScene();
  } else if (gameState === GAME_STATE_WIN) {
    renderWinScene();
  } else if (gameState === GAME_STATE_LOSE) {
    renderLoseScene();
  }

  if (debugMode) {
    drawDebugOverlay();
  }
}

// =============================================================================
// Setup and reset helpers
// =============================================================================

function createCharacters() {
  mouse = createSprite(MOUSE_START_X, MOUSE_START_Y);
  mouse.addImage("idle", mouseIdleImg);
  mouse.addAnimation("move", mouseMoveAnim);
  mouse.addImage("cheese", mouseCheeseImg);
  mouse.scale = MOUSE_SCALE;
  mouse.setCollider("circle", 0, 0, 300);

  cat = createSprite(CAT_START_X, CAT_START_Y);
  cat.addImage("start", catStartImg);
  cat.addAnimation("walk", catWalkAnim);
  cat.addImage("wait", catWaitImg);
  cat.scale = CAT_SCALE;
  cat.setCollider("circle", 0, 0, 380);
}

function resetGame(nextState) {
  gameState = nextState;

  mouse.x = MOUSE_START_X;
  mouse.y = MOUSE_START_Y;
  mouse.mirrorX(1);
  mouse.tint = null;
  mouse.changeAnimation("idle");

  cat.x = CAT_START_X;
  cat.y = CAT_START_Y;
  cat.mirrorX(1);
  cat.changeAnimation(nextState === GAME_STATE_START ? "start" : "walk");

  catState = CAT_STATE_PATROL;
  catFacingAngle = 180;
  currentWaypointIndex = 1;
  lastSeenX = CAT_START_X;
  lastSeenY = CAT_START_Y;
  searchWaitTimer = 0;
  searchArrived = false;

  stamina = 1.0;
  isMouseHidden = false;
  isHideExhausted = false;
  activeHidingSpot = null;

  cheeseCollected = 0;
  cheesePoseTimer = 0;
  cheeses = CHEESE_POSITIONS.map(function(pos) {
    return { x: pos.x, y: pos.y, collected: false };
  });
}

// =============================================================================
// Timing and input helpers
// =============================================================================

function computeDeltaSeconds() {
  const now = millis();
  // Cap dt so switching browser tabs never teleports characters
  const dt = Math.min((now - lastFrameMs) / 1000, 0.05);
  lastFrameMs = now;
  return dt;
}

function handleGlobalKeys() {
  if (keyWentDown("d")) {
    debugMode = !debugMode;
  }

  if (gameState === GAME_STATE_START) {
    if (keyWentDown("ENTER") || keyWentDown("SPACE")) {
      resetGame(GAME_STATE_PLAY);
    }
  } else if (keyWentDown("r")) {
    resetGame(GAME_STATE_PLAY);
  }
}

// Wraps an angle difference into [-180, 180] so wraparound at +/-180 works
function angleDiffDegrees(a, b) {
  let diff = (a - b + 180) % 360 - 180;
  if (diff < -180) {
    diff += 360;
  }
  return diff;
}

// =============================================================================
// Active gameplay loop
// =============================================================================

function updatePlayState(dt) {
  if (cheesePoseTimer > 0) {
    cheesePoseTimer = Math.max(0, cheesePoseTimer - dt);
  }

  updateHidingAndStamina(dt);

  if (!isMouseHidden) {
    updateMouseMovement(dt);
  } else {
    mouse.changeAnimation(cheesePoseTimer > 0 ? "cheese" : "idle");
  }

  updateCheesePickups();
  updateCatAI(dt);
  checkCatchCollision();

  drawVisionCone(false);
  drawHidingHint();
  drawAllCheeses();

  // Depth-sort sprites by y so whoever is lower on screen appears in front
  mouse.depth = mouse.y;
  cat.depth = cat.y;
  drawSprites();

  drawCatAlertIcon();
  drawHud();
}

// =============================================================================
// Mouse movement, hiding, and cheese
// =============================================================================

function findHidingSpotAt(x, y) {
  for (let i = 0; i < HIDING_SPOTS.length; i++) {
    const spot = HIDING_SPOTS[i];
    if (dist(x, y, spot.x, spot.y) <= spot.r) {
      return spot;
    }
  }
  return null;
}

function updateHidingAndStamina(dt) {
  activeHidingSpot = findHidingSpotAt(mouse.x, mouse.y);
  const wantsToHide = activeHidingSpot !== null && keyDown("SPACE");

  if (wantsToHide && !isHideExhausted && stamina > 0) {
    isMouseHidden = true;
    stamina = Math.max(0, stamina - STAMINA_DRAIN_PER_SEC * dt);
    mouse.tint = color(255, 110);

    // Lockout at 0 stops flickering in and out of stealth every frame
    if (stamina === 0) {
      isMouseHidden = false;
      isHideExhausted = true;
      mouse.tint = null;
    }
  } else {
    isMouseHidden = false;
    mouse.tint = null;
    stamina = Math.min(1, stamina + STAMINA_REFILL_PER_SEC * dt);

    if (isHideExhausted && stamina >= STAMINA_RECOVER_THRESHOLD) {
      isHideExhausted = false;
    }
  }
}

function updateMouseMovement(dt) {
  let moveX = 0;
  let moveY = 0;

  if (keyDown(LEFT_ARROW)) {
    moveX -= 1;
  }
  if (keyDown(RIGHT_ARROW)) {
    moveX += 1;
  }
  if (keyDown(UP_ARROW)) {
    moveY -= 1;
  }
  if (keyDown(DOWN_ARROW)) {
    moveY += 1;
  }

  const isMoving = moveX !== 0 || moveY !== 0;

  if (isMoving) {
    // Normalize so diagonal movement is not faster than straight movement
    const length = Math.hypot(moveX, moveY);
    mouse.x += (moveX / length) * MOUSE_SPEED * dt;
    mouse.y += (moveY / length) * MOUSE_SPEED * dt;

    mouse.x = constrain(mouse.x, GROUND_MIN_X, GROUND_MAX_X);
    mouse.y = constrain(mouse.y, GROUND_MIN_Y, GROUND_MAX_Y);

    if (moveX < 0) {
      mouse.mirrorX(-1);
    } else if (moveX > 0) {
      mouse.mirrorX(1);
    }
  }

  if (cheesePoseTimer > 0) {
    mouse.changeAnimation("cheese");
  } else if (isMoving) {
    mouse.changeAnimation("move");
  } else {
    mouse.changeAnimation("idle");
  }
}

function updateCheesePickups() {
  for (let i = 0; i < cheeses.length; i++) {
    const cheese = cheeses[i];
    if (cheese.collected) {
      continue;
    }
    if (dist(mouse.x, mouse.y, cheese.x, cheese.y) <= CHEESE_PICKUP_DIST) {
      cheese.collected = true;
      cheeseCollected += 1;
      cheesePoseTimer = CHEESE_POSE_SECONDS;
      mouse.changeAnimation("cheese");

      if (cheeseCollected >= TARGET_CHEESE_COUNT) {
        triggerWin();
        return;
      }
    }
  }
}

function checkCatchCollision() {
  // Hidden mice cannot be caught by the cat
  if (isMouseHidden || gameState !== GAME_STATE_PLAY) {
    return;
  }
  if (cat.isTouching(mouse)) {
    triggerLose();
  }
}

function triggerWin() {
  gameState = GAME_STATE_WIN;
  mouse.tint = null;
  mouse.mirrorX(1);
  mouse.changeAnimation("move");
  cat.changeAnimation("wait");
}

function triggerLose() {
  gameState = GAME_STATE_LOSE;
  mouse.tint = null;
  mouse.changeAnimation("idle");
  cat.changeAnimation("wait");
}

// =============================================================================
// Cat AI: PATROL, CHASE, SEARCH
// =============================================================================

function canCatSeeMouse() {
  if (isMouseHidden) {
    return false;
  }
  const distanceToMouse = dist(cat.x, cat.y, mouse.x, mouse.y);
  if (distanceToMouse > VISION_RANGE) {
    return false;
  }
  const angleToMouse = atan2(mouse.y - cat.y, mouse.x - cat.x);
  return Math.abs(angleDiffDegrees(angleToMouse, catFacingAngle)) <= VISION_HALF_ANGLE;
}

function moveCatToward(targetX, targetY, speed, dt) {
  const dx = targetX - cat.x;
  const dy = targetY - cat.y;
  const distance = Math.hypot(dx, dy);

  if (distance <= WAYPOINT_REACH_DIST) {
    cat.x = targetX;
    cat.y = targetY;
    return true;
  }

  const step = Math.min(speed * dt, distance);
  cat.x += (dx / distance) * step;
  cat.y += (dy / distance) * step;

  catFacingAngle = atan2(dy, dx);
  // cat2/cat3 naturally face left, so mirrorX(-1) turns the cat right
  if (Math.abs(dx) > 1) {
    cat.mirrorX(dx > 0 ? -1 : 1);
  }
  cat.changeAnimation("walk");
  return false;
}

function findNearestWaypointIndex(x, y) {
  let bestIndex = 0;
  let bestDist = Infinity;
  for (let i = 0; i < PATROL_WAYPOINTS.length; i++) {
    const wp = PATROL_WAYPOINTS[i];
    const d = dist(x, y, wp.x, wp.y);
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }
  return bestIndex;
}

function updateCatAI(dt) {
  if (gameState !== GAME_STATE_PLAY) {
    return;
  }

  const seesMouse = canCatSeeMouse();

  if (seesMouse) {
    lastSeenX = mouse.x;
    lastSeenY = mouse.y;
    catState = CAT_STATE_CHASE;
    searchArrived = false;
  }

  if (catState === CAT_STATE_PATROL) {
    const waypoint = PATROL_WAYPOINTS[currentWaypointIndex];
    if (moveCatToward(waypoint.x, waypoint.y, CAT_PATROL_SPEED, dt)) {
      currentWaypointIndex = (currentWaypointIndex + 1) % PATROL_WAYPOINTS.length;
    }
  } else if (catState === CAT_STATE_CHASE) {
    if (seesMouse) {
      moveCatToward(mouse.x, mouse.y, CAT_CHASE_SPEED, dt);
    } else {
      catState = CAT_STATE_SEARCH;
      searchWaitTimer = SEARCH_WAIT_SECONDS;
      searchArrived = false;
    }
  } else if (catState === CAT_STATE_SEARCH) {
    if (!searchArrived) {
      if (moveCatToward(lastSeenX, lastSeenY, CAT_SEARCH_SPEED, dt)) {
        searchArrived = true;
        cat.changeAnimation("wait");
      }
    } else {
      cat.changeAnimation("wait");
      searchWaitTimer -= dt;
      if (searchWaitTimer <= 0) {
        catState = CAT_STATE_PATROL;
        currentWaypointIndex = findNearestWaypointIndex(cat.x, cat.y);
      }
    }
  }
}

// =============================================================================
// Drawing helpers (cheese, vision cone, HUD)
// =============================================================================

function drawCheeseWedge(x, y, size) {
  push();
  translate(x, y);
  scale(size);

  // Soft ground shadow
  noStroke();
  fill(0, 0, 0, 45);
  ellipse(0, 14, 34, 10);

  // Cheese side block (darker gold)
  stroke(160, 100, 15);
  strokeWeight(1.8);
  fill(238, 175, 25);
  rect(-15, -2, 30, 14, 2);

  // Cheese top triangular wedge (bright yellow)
  fill(255, 218, 65);
  triangle(-15, -2, 15, -2, 2, -16);

  // Classic Swiss cheese holes
  noStroke();
  fill(200, 132, 12);
  ellipse(-6, 5, 6, 5);
  ellipse(5, 7, 5, 4);
  ellipse(9, 2, 4, 4);
  fill(235, 178, 30);
  ellipse(-1, -6, 5, 3);
  pop();
}

function drawAllCheeses() {
  for (let i = 0; i < cheeses.length; i++) {
    const cheese = cheeses[i];
    if (cheese.collected) {
      continue;
    }
    // Gentle bobbing motion so cheeses stand out against the garden
    const bobOffset = sin(millis() * 0.22 + i * 70) * 3;
    drawCheeseWedge(cheese.x, cheese.y + bobOffset, 1.05);
  }
}

function drawVisionCone(isDebug) {
  push();
  let fillColor = color(255, 240, 120, isDebug ? 70 : 42);
  let strokeColor = color(255, 220, 80, isDebug ? 230 : 85);

  if (catState === CAT_STATE_CHASE) {
    fillColor = color(255, 70, 70, isDebug ? 95 : 65);
    strokeColor = color(255, 60, 60, isDebug ? 240 : 140);
  } else if (catState === CAT_STATE_SEARCH) {
    fillColor = color(255, 165, 50, isDebug ? 85 : 52);
    strokeColor = color(255, 150, 40, isDebug ? 230 : 110);
  }

  fill(fillColor);
  stroke(strokeColor);
  strokeWeight(isDebug ? 2 : 1);
  arc(
    cat.x,
    cat.y,
    VISION_RANGE * 2,
    VISION_RANGE * 2,
    catFacingAngle - VISION_HALF_ANGLE,
    catFacingAngle + VISION_HALF_ANGLE,
    PIE
  );
  pop();
}

function drawCatAlertIcon() {
  if (catState === CAT_STATE_PATROL) {
    return;
  }

  push();
  const iconY = cat.y - 54;
  fill(catState === CAT_STATE_CHASE ? color(230, 50, 50) : color(245, 160, 40));
  stroke(255);
  strokeWeight(2);
  ellipse(cat.x, iconY, 26, 26);

  noStroke();
  fill(255);
  textSize(16);
  textStyle(BOLD);
  textAlign(CENTER, CENTER);
  text(catState === CAT_STATE_CHASE ? "!" : "?", cat.x, iconY + 1);
  pop();
}

function drawHidingHint() {
  if (!activeHidingSpot) {
    return;
  }

  push();
  noFill();
  const pulse = 3 + sin(millis() * 0.4) * 3;
  stroke(isMouseHidden ? color(120, 220, 255, 200) : color(255, 240, 120, 180));
  strokeWeight(3);
  ellipse(activeHidingSpot.x, activeHidingSpot.y, (activeHidingSpot.r + pulse) * 2);

  if (!isMouseHidden && !isHideExhausted) {
    // Clamp label horizontally so edge trees (like the far-right tree) stay on canvas
    const pillW = 96;
    const pillX = constrain(activeHidingSpot.x - pillW / 2, 8, CANVAS_WIDTH - pillW - 8);
    const pillY = activeHidingSpot.y - activeHidingSpot.r - 28;
    noStroke();
    fill(0, 0, 0, 165);
    rect(pillX, pillY, pillW, 22, 6);
    fill(255, 240, 120);
    textSize(12);
    textAlign(CENTER, CENTER);
    text("Hold SPACE", pillX + pillW / 2, pillY + 11);
  }
  pop();
}

function drawHud() {
  drawStaminaBar();
  drawCheeseCounter();
  drawControlsStrip();
}

function drawStaminaBar() {
  const barX = 22;
  const barY = 30;
  const barW = 190;
  const barH = 18;

  push();
  fill(0, 0, 0, 165);
  noStroke();
  rect(barX - 10, barY - 22, barW + 20, 50, 8);

  fill(255);
  textSize(12);
  textStyle(BOLD);
  textAlign(LEFT, TOP);
  text(isHideExhausted ? "STAMINA (recovering...)" : "HIDE STAMINA", barX, barY - 16);

  fill(60, 60, 60);
  rect(barX, barY, barW, barH, 5);

  let barColor = color(90, 220, 120);
  if (isHideExhausted || stamina < 0.25) {
    barColor = color(235, 80, 70);
  } else if (stamina < 0.55) {
    barColor = color(245, 200, 65);
  }
  fill(barColor);
  rect(barX, barY, barW * stamina, barH, 5);
  pop();
}

function drawCheeseCounter() {
  push();
  fill(0, 0, 0, 165);
  noStroke();
  rect(CANVAS_WIDTH - 154, 8, 142, 50, 8);

  drawCheeseWedge(CANVAS_WIDTH - 122, 34, 0.9);

  fill(255, 230, 100);
  textSize(22);
  textStyle(BOLD);
  textAlign(LEFT, CENTER);
  text(cheeseCollected + " / " + TARGET_CHEESE_COUNT, CANVAS_WIDTH - 92, 34);
  pop();
}

function drawControlsStrip() {
  push();
  noStroke();
  fill(0, 0, 0, 145);
  rect(CANVAS_WIDTH / 2 - 235, CANVAS_HEIGHT - 28, 470, 22, 6);
  fill(240);
  textSize(12);
  textAlign(CENTER, CENTER);
  text("Arrows: Move   |   Hold SPACE at tree: Hide   |   D: Debug   |   R: Restart", CANVAS_WIDTH / 2, CANVAS_HEIGHT - 17);
  pop();
}

// =============================================================================
// Start, Win, and Lose screens
// =============================================================================

function drawOverlayCard(cardY, cardH, accentColor) {
  push();
  fill(20, 28, 22, 210);
  stroke(accentColor);
  strokeWeight(3);
  rect(CANVAS_WIDTH / 2 - 250, cardY, 500, cardH, 16);
  pop();
}

function renderStartScene() {
  drawAllCheeses();

  // Keep cat1 lying in the grass and mouse4 ready on the left
  cat.x = 690;
  cat.y = 590;
  cat.mirrorX(1);
  cat.changeAnimation("start");
  mouse.x = 260;
  mouse.y = 590;
  mouse.mirrorX(1);
  mouse.changeAnimation("idle");
  drawSprites();

  drawOverlayCard(80, 270, color(255, 215, 70));

  push();
  textAlign(CENTER, CENTER);
  fill(255, 222, 85);
  textSize(36);
  textStyle(BOLD);
  text("Garden Hide & Seek", CANVAS_WIDTH / 2, 132);

  fill(235);
  textSize(16);
  textStyle(NORMAL);
  text("Collect 5 cheeses while avoiding the patrolling cat.", CANVAS_WIDTH / 2, 180);
  text("Arrow Keys: Move   •   Hold SPACE at a tree trunk: Hide", CANVAS_WIDTH / 2, 212);
  text("Hiding lasts 4 seconds (watch your stamina bar!).", CANVAS_WIDTH / 2, 240);
  text("Press D anytime to toggle Debug View.", CANVAS_WIDTH / 2, 268);

  // Subtle blinking start prompt
  if (floor(millis() / 500) % 2 === 0) {
    fill(120, 240, 140);
  } else {
    fill(200, 255, 200);
  }
  textSize(22);
  textStyle(BOLD);
  text("Press ENTER or SPACE to Start", CANVAS_WIDTH / 2, 316);
  pop();
}

function renderWinScene() {
  // Celebrate with the mouse2 + mouse3 animation centered below the card
  cat.x = 760;
  cat.y = 600;
  cat.changeAnimation("wait");
  mouse.x = CANVAS_WIDTH / 2;
  mouse.y = 560;
  mouse.mirrorX(1);
  mouse.changeAnimation("move");
  drawSprites();

  drawOverlayCard(95, 225, color(105, 230, 125));

  push();
  textAlign(CENTER, CENTER);
  fill(120, 245, 140);
  textSize(42);
  textStyle(BOLD);
  text("You Win!", CANVAS_WIDTH / 2, 152);

  fill(245);
  textSize(19);
  textStyle(NORMAL);
  text("You grabbed all " + TARGET_CHEESE_COUNT + " cheeses and outsmarted the cat!", CANVAS_WIDTH / 2, 206);

  drawCheeseWedge(CANVAS_WIDTH / 2, 248, 1.15);

  fill(255, 225, 100);
  textSize(22);
  textStyle(BOLD);
  text("Press R to Play Again", CANVAS_WIDTH / 2, 288);
  pop();
}

function renderLoseScene() {
  // Show cat4 sitting proudly after catching the mouse
  mouse.x = CANVAS_WIDTH / 2 - 75;
  mouse.y = 585;
  mouse.changeAnimation("idle");
  cat.x = CANVAS_WIDTH / 2 + 55;
  cat.y = 575;
  cat.mirrorX(1);
  cat.changeAnimation("wait");
  drawSprites();

  drawOverlayCard(95, 220, color(240, 85, 75));

  push();
  textAlign(CENTER, CENTER);
  fill(255, 105, 95);
  textSize(42);
  textStyle(BOLD);
  text("Caught!", CANVAS_WIDTH / 2, 152);

  fill(245);
  textSize(19);
  textStyle(NORMAL);
  text("The cat spotted you! Cheese collected: " + cheeseCollected + " / " + TARGET_CHEESE_COUNT, CANVAS_WIDTH / 2, 208);

  fill(255, 225, 100);
  textSize(22);
  textStyle(BOLD);
  text("Press R to Try Again", CANVAS_WIDTH / 2, 268);
  pop();
}

// =============================================================================
// Debug overlay
// =============================================================================

function drawDebugOverlay() {
  if (gameState === GAME_STATE_PLAY) {
    drawVisionCone(true);
  }

  push();
  // Walkable ground boundary
  noFill();
  stroke(0, 255, 180);
  strokeWeight(2);
  rect(GROUND_MIN_X, GROUND_MIN_Y, GROUND_MAX_X - GROUND_MIN_X, GROUND_MAX_Y - GROUND_MIN_Y);

  // Hiding spots
  for (let i = 0; i < HIDING_SPOTS.length; i++) {
    const spot = HIDING_SPOTS[i];
    fill(0, 180, 255, 45);
    stroke(0, 180, 255);
    strokeWeight(2);
    ellipse(spot.x, spot.y, spot.r * 2);

    noStroke();
    fill(255);
    textSize(11);
    textAlign(CENTER, CENTER);
    text(spot.label + "\n(" + spot.x + "," + spot.y + ")", spot.x, spot.y);
  }

  // Patrol waypoints and connecting path
  stroke(255, 180, 0, 190);
  strokeWeight(2);
  for (let i = 0; i < PATROL_WAYPOINTS.length; i++) {
    const a = PATROL_WAYPOINTS[i];
    const b = PATROL_WAYPOINTS[(i + 1) % PATROL_WAYPOINTS.length];
    line(a.x, a.y, b.x, b.y);
  }
  for (let i = 0; i < PATROL_WAYPOINTS.length; i++) {
    const wp = PATROL_WAYPOINTS[i];
    const isTarget = i === currentWaypointIndex && catState === CAT_STATE_PATROL;
    fill(isTarget ? color(255, 80, 80) : color(255, 180, 0));
    stroke(255);
    strokeWeight(1.5);
    ellipse(wp.x, wp.y, isTarget ? 22 : 16);

    noStroke();
    fill(0);
    textSize(11);
    textAlign(CENTER, CENTER);
    text(i, wp.x, wp.y);
  }

  // Last seen position marker during SEARCH or CHASE
  if (catState !== CAT_STATE_PATROL && gameState === GAME_STATE_PLAY) {
    stroke(255, 80, 80);
    strokeWeight(2);
    line(lastSeenX - 8, lastSeenY - 8, lastSeenX + 8, lastSeenY + 8);
    line(lastSeenX + 8, lastSeenY - 8, lastSeenX - 8, lastSeenY + 8);
  }

  // Cat state label above cat
  noStroke();
  fill(0, 0, 0, 185);
  rect(cat.x - 52, cat.y - 90, 104, 20, 5);
  fill(255, 220, 80);
  textSize(12);
  textAlign(CENTER, CENTER);
  const label = catState === CAT_STATE_SEARCH && searchArrived
    ? "SEARCH " + searchWaitTimer.toFixed(1) + "s"
    : catState;
  text(label, cat.x, cat.y - 80);

  // Info box
  noStroke();
  fill(0, 0, 0, 180);
  rect(12, 70, 275, 118, 6);
  fill(0, 255, 180);
  textSize(13);
  textAlign(LEFT, TOP);
  text("DEBUG MODE (press D)", 22, 78);
  text("Screen: " + gameState + " | Cheese: " + cheeseCollected + "/" + TARGET_CHEESE_COUNT, 22, 96);
  text("Mouse: " + Math.round(mouse.x) + ", " + Math.round(mouse.y), 22, 114);
  text("Hidden: " + isMouseHidden + " | Stamina: " + Math.round(stamina * 100) + "%", 22, 132);
  text("Cat: " + catState + " | Angle: " + Math.round(catFacingAngle) + " deg", 22, 150);
  text("Can see mouse: " + canCatSeeMouse(), 22, 168);
  pop();
}
