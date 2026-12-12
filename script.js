
const video = document.getElementById("video");
const canvas = document.getElementById("garden");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status");

// Flower image
const flowerImage = new Image();
flowerImage.src = "orange_lily.png";

// Canvas
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// MediaPipe Hands
const hands = new Hands({
    locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 0,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.65
});

// Separate flowers for each hand
const bigFlowers = {
    Left: {
        x: 0,
        y: 0,
        scale: 0,
        targetScale: 0,
        opacity: 0,
        targetOpacity: 0,
        initialized: false
    },
    Right: {
        x: 0,
        y: 0,
        scale: 0,
        targetScale: 0,
        opacity: 0,
        targetOpacity: 0,
        initialized: false
    }
};

// Small flowers
let smallFlowers = [];
let lastMiniTime = {
    Left: 0,
    Right: 0
};

// Finger detection
function fingerIsUp(landmarks, tip, pip, mcp) {
    return (
        landmarks[tip].y < landmarks[pip].y &&
        landmarks[pip].y < landmarks[mcp].y
    );
}

// Gesture detection
function detectGesture(landmarks) {
    const indexUp = fingerIsUp(landmarks, 8, 6, 5);
    const middleUp = fingerIsUp(landmarks, 12, 10, 9);
    const ringUp = fingerIsUp(landmarks, 16, 14, 13);
    const pinkyUp = fingerIsUp(landmarks, 20, 18, 17);

    // Open palm
    if (indexUp && middleUp && ringUp && pinkyUp) {
        return "palm";
    }

    // Only index finger
    if (
        indexUp &&
        !middleUp &&
        !ringUp &&
        !pinkyUp
    ) {
        return "index";
    }

    // Fist
    if (
        !indexUp &&
        !middleUp &&
        !ringUp &&
        !pinkyUp
    ) {
        return "fist";
    }

    return "other";
}

// Small flower creation
function createSmallFlowers(x, y) {
    for (let i = 0; i < 2; i++) {
        smallFlowers.push({
            x: x + (Math.random() - 0.5) * 45,
            y: y + (Math.random() - 0.5) * 45,
            size: 10 + Math.random() * 30,
            opacity: 1,
            speed: 0.5 + Math.random() * 0.7
        });
    }
}

// Handle tracking results
function onResults(results) {
    const now = Date.now();

    // IMPORTANT:
    // Hide both flowers first.
    // A detected palm or fist will show its own flower again.
    Object.values(bigFlowers).forEach(flower => {
        flower.targetOpacity = 0;
        flower.targetScale = 0;
    });

    const detectedHands = results.multiHandLandmarks || [];

    detectedHands.forEach((landmarks, i) => {
        const handLabel =
            results.multiHandedness[i].label;

        const flower = bigFlowers[handLabel];
        const gesture = detectGesture(landmarks);

        // Palm center
        const palmX = (
            1 - (
                landmarks[0].x +
                landmarks[5].x +
                landmarks[9].x +
                landmarks[13].x +
                landmarks[17].x
            ) / 5
        ) * canvas.width;

        const palmY = (
            landmarks[0].y +
            landmarks[5].y +
            landmarks[9].y +
            landmarks[13].y +
            landmarks[17].y
        ) / 5 * canvas.height;

        // OPEN PALM: Show big flower
        if (gesture === "palm") {
            if (!flower.initialized || flower.opacity < 0.05) {
                flower.x = palmX;
                flower.y = palmY;
                flower.initialized = true;
            } else {
                // Fast hand tracking
                flower.x += (palmX - flower.x) * 0.65;
                flower.y += (palmY - flower.y) * 0.65;
            }

            flower.targetScale = 1;
            flower.targetOpacity = 1;
        }

        // INDEX FINGER: Small flowers only
        else if (gesture === "index") {
            flower.targetScale = 0;
            flower.targetOpacity = 0;

            const tip = landmarks[8];

            const tipX = (1 - tip.x) * canvas.width;
            const tipY = tip.y * canvas.height;

            if (now - lastMiniTime[handLabel] > 250) {
                createSmallFlowers(tipX, tipY);
                lastMiniTime[handLabel] = now;
            }
        }

        // FIST: Show small bud
        else if (gesture === "fist") {
            if (!flower.initialized || flower.opacity < 0.05) {
                flower.x = palmX;
                flower.y = palmY;
                flower.initialized = true;
            } else {
                flower.x += (palmX - flower.x) * 0.65;
                flower.y += (palmY - flower.y) * 0.65;
            }

            flower.targetScale = 0.12;
            flower.targetOpacity = 1;
        }
    });

    if (detectedHands.length > 0) {
        statusText.textContent = "Your magical flowers are growing 🌸";
    } else {
        statusText.textContent = "Show your hands to the camera 🌱";
    }
}

// Draw big flower with fade effect
function drawBigFlower(flower) {
    // Fast fade in / fade out
    flower.opacity +=
        (flower.targetOpacity - flower.opacity) * 0.30;

    flower.scale +=
        (flower.targetScale - flower.scale) * 0.20;

    if (flower.opacity < 0.01 || flower.scale < 0.01) {
        flower.opacity = Math.max(0, flower.opacity);
        return;
    }

    const size = 450 * flower.scale;

    ctx.save();
    ctx.globalAlpha = flower.opacity;

    if (flowerImage.complete && flowerImage.naturalWidth > 0) {
        ctx.drawImage(
            flowerImage,
            flower.x - size / 2,
            flower.y - size / 2,
            size,
            size
        );
    }

    ctx.restore();
}

// Draw small flowers
function drawSmallFlowers() {
    smallFlowers.forEach(flower => {
        flower.y -= flower.speed;
        flower.opacity -= 0.008;

        ctx.save();
        ctx.globalAlpha = Math.max(0, flower.opacity);

        if (flowerImage.complete && flowerImage.naturalWidth > 0) {
            ctx.drawImage(
                flowerImage,
                flower.x - flower.size / 2,
                flower.y - flower.size / 2,
                flower.size,
                flower.size
            );
        }

        ctx.restore();
    });

    smallFlowers = smallFlowers.filter(
        flower => flower.opacity > 0
    );
}

// Animation loop
function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    Object.values(bigFlowers).forEach(drawBigFlower);

    drawSmallFlowers();

    requestAnimationFrame(animate);
}

animate();

// MediaPipe callback
hands.onResults(onResults);

// Start camera
const camera = new Camera(video, {
    onFrame: async () => {
        await hands.send({ image: video });
    },
    width: 640,
    height: 480
});

camera.start()
    .then(() => {
        statusText.textContent = "Camera ready! Show your hands 🌷";
    })
    .catch(error => {
        console.error(error);
        statusText.textContent = "Camera could not start.";
    });
// PHOTO CAPTURE FEATURE

const captureBtn = document.getElementById("captureBtn");

captureBtn.addEventListener("click", function () {

  const video = document.getElementById("video");
  const garden = document.getElementById("garden");

  if (!video || !garden || video.readyState < 2) {
    alert("Please turn on your camera first!");
    return;
  }

  // Create photo canvas
  const photoCanvas = document.createElement("canvas");

  photoCanvas.width = video.videoWidth;
  photoCanvas.height = video.videoHeight;

  const photoCtx = photoCanvas.getContext("2d");

  // Draw mirrored webcam image
  photoCtx.save();
  photoCtx.translate(photoCanvas.width, 0);
  photoCtx.scale(-1, 1);

  photoCtx.drawImage(
    video,
    0,
    0,
    photoCanvas.width,
    photoCanvas.height
  );

  photoCtx.restore();

  // Draw AR flowers on top
  photoCtx.drawImage(
    garden,
    0,
    0,
    photoCanvas.width,
    photoCanvas.height
  );

  // Download photo
  const link = document.createElement("a");

  link.download = "Orange-Lily-AR-Photo.png";
  link.href = photoCanvas.toDataURL("image/png");

  link.click();

  captureBtn.textContent = "✨ Photo Saved!";

  setTimeout(() => {
    captureBtn.textContent = "📸 Take Photo";
  }, 2000);

});