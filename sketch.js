// Tom & Jerry interactive garden chase (p5.js + p5.play)

var CANVAS_W = 975;
var CANVAS_H = 705;
var GROUND_Y = 635;

var CAT_START_X = 760;
var MOUSE_START_X = 185;
var STOP_DISTANCE = 150;
var CHASE_SPEED = -3.8;
var SPRINT_SPEED = -5.5;

// Per-pose vertical offsets so each sprite's feet sit neatly on GROUND_Y
var CAT_POS = {
  idle: { scale: 0.19, y: GROUND_Y - 86 },
  walk: { scale: 0.19, y: GROUND_Y - 67 },
  stopped: { scale: 0.2, y: GROUND_Y - 86 }
};

var MOUSE_POS = {
  idle: { scale: 0.15, y: GROUND_Y - 69 },
  tease: { scale: 0.15, y: GROUND_Y - 72 },
  inspect: { scale: 0.15, y: GROUND_Y - 69 }
};

var gardenImg;
var catIdleAnim, catWalkAnim, catStopAnim;
var mouseIdleAnim, mouseTeaseAnim, mouseInspectAnim;

var cat, mouse;
var gameState = "idle"; // "idle" | "tease" | "chase" | "caught"
var stateTimer = 0;

function preload() {
  gardenImg = loadImage("garden.png");

  catIdleAnim = loadAnimation("cat1.png");
  catWalkAnim = loadAnimation("cat2.png", "cat3.png");
  catStopAnim = loadAnimation("cat4.png");

  mouseIdleAnim = loadAnimation("mouse1.png");
  mouseTeaseAnim = loadAnimation("mouse2.png", "mouse3.png");
  mouseInspectAnim = loadAnimation("mouse4.png");

  catWalkAnim.frameDelay = 9;
  mouseTeaseAnim.frameDelay = 10;
}

function setup() {
  var canvas = createCanvas(CANVAS_W, CANVAS_H);
  canvas.parent("canvas-holder");

  // Register every animation once in setup()
  cat = createSprite(CAT_START_X, CAT_POS.idle.y);
  cat.addAnimation("idle", catIdleAnim);
  cat.addAnimation("walk", catWalkAnim);
  cat.addAnimation("stopped", catStopAnim);

  mouse = createSprite(MOUSE_START_X, MOUSE_POS.idle.y);
  mouse.addAnimation("idle", mouseIdleAnim);
  mouse.addAnimation("tease", mouseTeaseAnim);
  mouse.addAnimation("inspect", mouseInspectAnim);

  bindButtons();
  resetScene();
}

function bindButtons() {
  var teaseBtn = document.getElementById("btn-tease");
  var chaseBtn = document.getElementById("btn-chase");
  var resetBtn = document.getElementById("btn-reset");

  if (teaseBtn) {
    teaseBtn.addEventListener("click", startTease);
  }
  if (chaseBtn) {
    chaseBtn.addEventListener("click", startChase);
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", resetScene);
  }
}

function setCatPose(pose) {
  cat.changeAnimation(pose);
  cat.scale = CAT_POS[pose].scale;
  cat.position.y = CAT_POS[pose].y;
}

function setMousePose(pose) {
  mouse.changeAnimation(pose);
  mouse.scale = MOUSE_POS[pose].scale;
  mouse.position.y = MOUSE_POS[pose].y;
}

function resetScene() {
  gameState = "idle";
  stateTimer = 0;

  cat.position.x = CAT_START_X;
  cat.velocity.x = 0;
  setCatPose("idle");

  mouse.position.x = MOUSE_START_X;
  mouse.velocity.x = 0;
  setMousePose("idle");
}

function startTease() {
  if (gameState === "caught") {
    return;
  }
  setMousePose("tease");
  if (gameState === "idle") {
    gameState = "tease";
    stateTimer = 0;
  }
}

function startChase() {
  if (gameState === "caught") {
    return;
  }
  gameState = "chase";
  stateTimer = 0;
  setCatPose("walk");
  setMousePose("tease");
  cat.velocity.x = CHASE_SPEED;
}

function finishChase() {
  gameState = "caught";
  stateTimer = 0;
  cat.velocity.x = 0;
  cat.position.x = mouse.position.x + STOP_DISTANCE;
  setCatPose("stopped");
  setMousePose("inspect");
}

function draw() {
  stateTimer += 1;

  // Background matches garden.png dimensions cleanly with no borders
  background(gardenImg);

  if (gameState === "chase") {
    cat.velocity.x = keyIsDown(LEFT_ARROW) ? SPRINT_SPEED : CHASE_SPEED;

    // Collision check using visible character spacing instead of raw image width
    if (cat.position.x - mouse.position.x <= STOP_DISTANCE) {
      finishChase();
    }
  }

  drawShadows();
  drawSprites();
  drawSpeechBubbles();
  drawStatusPill();
}

function drawShadows() {
  noStroke();
  fill(40, 26, 10, 58);
  var catShadowW = gameState === "caught" ? 132 : 210;
  ellipse(cat.position.x, GROUND_Y + 2, catShadowW, 24);
  ellipse(mouse.position.x, GROUND_Y + 2, 104, 18);
}

function drawSpeechBubbles() {
  if (gameState === "idle") {
    drawBubble(mouse.position.x + 15, mouse.position.y - 102, "Ooh, cheese!");
    drawBubble(cat.position.x - 10, cat.position.y - 112, "Zzz... peaceful day.");
  } else if (gameState === "tease") {
    drawBubble(mouse.position.x + 20, mouse.position.y - 106, "Catch me if you can!");
    drawBubble(cat.position.x - 10, cat.position.y - 112, "Huh? Who's there?");
  } else if (gameState === "chase") {
    drawBubble(mouse.position.x + 10, mouse.position.y - 106, "Too slow, Tom!");
    drawBubble(cat.position.x + 10, cat.position.y - 144, "Here I come, Jerry!");
  } else if (gameState === "caught") {
    drawBubble(mouse.position.x - 10, mouse.position.y - 104, "Aha! Gotcha!");
    drawBubble(cat.position.x + 28, cat.position.y - 140, "Who, me?");
  }
}

function drawBubble(x, y, label) {
  push();
  textSize(16);
  textStyle(BOLD);
  textAlign(CENTER, CENTER);

  var paddingX = 14;
  var bubbleW = textWidth(label) + paddingX * 2;
  var bubbleH = 34;

  // Keep speech bubbles inside the canvas
  var bx = constrain(x, bubbleW / 2 + 16, CANVAS_W - bubbleW / 2 - 16);
  var by = constrain(y, bubbleH / 2 + 54, CANVAS_H - 120);

  // Subtle drop shadow
  noStroke();
  fill(0, 0, 0, 35);
  rectMode(CENTER);
  rect(bx, by + 3, bubbleW, bubbleH, 14);

  // Bubble tail
  var tailX = constrain(x, bx - bubbleW / 2 + 16, bx + bubbleW / 2 - 16);
  fill(255, 250, 236);
  stroke(75, 52, 32, 180);
  strokeWeight(2);
  triangle(tailX - 7, by + bubbleH / 2 - 2, tailX + 7, by + bubbleH / 2 - 2, tailX, by + bubbleH / 2 + 11);

  // Bubble body
  rect(bx, by, bubbleW, bubbleH, 14);

  // Cover inner stroke seam between body and tail
  noStroke();
  rect(tailX, by + bubbleH / 2 - 2, 14, 4);

  fill(46, 33, 20);
  text(label, bx, by + 1);
  pop();
}

function drawStatusPill() {
  var msg = "Press \u2192 to tease or \u2190 to chase";
  if (gameState === "tease") {
    msg = "Jerry is teasing! Press \u2190 to chase";
  } else if (gameState === "chase") {
    msg = "Chasing... hold \u2190 to sprint";
  } else if (gameState === "caught") {
    msg = "Caught! Press R or Space to replay";
  }

  push();
  textSize(14);
  textStyle(BOLD);
  textAlign(LEFT, CENTER);
  var w = textWidth(msg) + 28;
  var h = 32;

  noStroke();
  fill(20, 34, 20, 195);
  rectMode(CORNER);
  rect(16, 16, w, h, 16);

  fill(255, 245, 214);
  text(msg, 30, 32);
  pop();
}

function keyPressed() {
  if (keyCode === LEFT_ARROW) {
    startChase();
    return false;
  }
  if (keyCode === RIGHT_ARROW) {
    startTease();
    return false;
  }
  if (key === "r" || key === "R" || keyCode === 32) {
    resetScene();
    return false;
  }
}

function mousePressed() {
  // Allow clicking directly on the canvas to play (buttons handle their own clicks)
  if (mouseX < 0 || mouseX > CANVAS_W || mouseY < 0 || mouseY > CANVAS_H) {
    return;
  }
  if (gameState === "caught") {
    resetScene();
  } else if (mouseX < CANVAS_W / 2) {
    startTease();
  } else {
    startChase();
  }
}
