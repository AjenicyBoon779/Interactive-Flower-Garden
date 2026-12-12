
const video = document.getElementById("video");
const canvas = document.getElementById("garden");
const ctx = canvas.getContext("2d");

const statusText = document.getElementById("status");
const captureBtn = document.getElementById("captureBtn");
const photoStatus = document.getElementById("photoStatus");

const recordBtn = document.getElementById("recordBtn");
const recordStatus = document.getElementById("recordStatus");

const W = canvas.width;
const H = canvas.height;

// Orange Lily image
const lilyImage = new Image();
lilyImage.src = "orange_lily.png";

let detectedHands = [];
let bigFlowers = [];
let miniLilies = [];

// Separate finger tracking for each hand
const lastFingerPositions = new Map();
const lastMiniSpawn = new Map();

let lastTime = 0;

// ===================================
// HAND GESTURE DETECTION
// ===================================

function isFingerUp(lm, tip, pip) {
    return lm[tip].y < lm[pip].y;
}

function detectGesture(lm) {
    const index = isFingerUp(lm, 8, 6);
    const middle = isFingerUp(lm, 12, 10);
    const ring = isFingerUp(lm, 16, 14);
    const pinky = isFingerUp(lm, 20, 18);

    if (index && !middle && !ring && !pinky) {
        return "index";
    }

    if (index && middle && ring && pinky) {
        return "open";
    }

    if (!index && !middle && !ring && !pinky) {
        return "fist";
    }

    return "other";
}

// ===================================
// DRAW LILY
// ===================================

function drawLily(x, y, size, alpha, bud = false) {
    ctx.save();

    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    if (bud) {
        ctx.fillStyle = "#ed8b3d";

        ctx.beginPath();
        ctx.ellipse(
            x, y,
            size * 0.24,
            size * 0.48,
            -0.3,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.strokeStyle = "#52965a";
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.moveTo(x, y + size * 0.35);
        ctx.lineTo(x, y + size * 0.85);
        ctx.stroke();

    } else if (lilyImage.complete && lilyImage.naturalWidth > 0) {

        ctx.drawImage(
            lilyImage,
            x - size / 2,
            y - size / 2,
            size,
            size
        );

    } else {

        for (let i = 0; i < 6; i++) {
            const angle = i * Math.PI / 3;

            ctx.fillStyle = "#f28b35";

            ctx.beginPath();
            ctx.ellipse(
                x + Math.cos(angle) * size * 0.23,
                y + Math.sin(angle) * size * 0.23,
                size * 0.17,
                size * 0.3,
                angle,
                0,
                Math.PI * 2
            );

            ctx.fill();
        }

        ctx.fillStyle = "#f8d65c";

        ctx.beginPath();
        ctx.arc(x, y, size * 0.13, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

// ===================================
// MINI LILY TRAIL
// ===================================

function spawnMiniLily(x, y) {
    miniLilies.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,

        size: 22 + Math.random() * 16,

        alpha: 1,
        life: 1,

        rotation: Math.random() * Math.PI * 2,

        floatSpeed: 0.2 + Math.random() * 0.5
    });
}

// Each hand has its own flower trail
function createFingerTrail(handId, x, y, time) {

    const previous = lastFingerPositions.get(handId);
    const lastSpawn = lastMiniSpawn.get(handId) || 0;

    // First flower when this hand raises its index finger
    if (!previous) {

        spawnMiniLily(x, y);

        lastFingerPositions.set(handId, { x, y });
        lastMiniSpawn.set(handId, time);

        return;
    }

    const dx = x - previous.x;
    const dy = y - previous.y;

    const distance = Math.sqrt(dx * dx + dy * dy);

    // Only spawn when the finger moves
    if (distance < 14 || time - lastSpawn < 70) {
        return;
    }

    // Add flowers along the movement path
    const steps = Math.max(1, Math.ceil(distance / 18));

    for (let i = 1; i <= steps; i++) {

        const t = i / steps;

        const flowerX = previous.x + dx * t;
        const flowerY = previous.y + dy * t;

        spawnMiniLily(flowerX, flowerY);
    }

    lastFingerPositions.set(handId, { x, y });
    lastMiniSpawn.set(handId, time);
}

// Animate and fade mini flowers
function updateMiniLilies() {

    miniLilies.forEach(flower => {

        flower.life -= 0.012;

        flower.alpha = Math.max(0, flower.life);

        flower.y -= flower.floatSpeed;

    });

    miniLilies = miniLilies.filter(
        flower => flower.life > 0
    );

    miniLilies.forEach(flower => {

        ctx.save();

        ctx.translate(flower.x, flower.y);
        ctx.rotate(flower.rotation);

        drawLily(
            0,
            0,
            flower.size,
            flower.alpha
        );

        ctx.restore();
    });
}

// ===================================
// MEDIAPIPE RESULTS
// ===================================

function onResults(results) {

    detectedHands = [];

    if (results.multiHandLandmarks) {

        results.multiHandLandmarks.forEach((lm, index) => {

            // Use handedness to identify each hand separately
            const handedness =
                results.multiHandedness?.[index]?.label || `hand-${index}`;

            detectedHands.push({

                id: handedness,

                gesture: detectGesture(lm),

                palm: {
                    x: lm[9].x * W,
                    y: lm[9].y * H
                },

                fingertip: {
                    x: lm[8].x * W,
                    y: lm[8].y * H
                }

            });

        });
    }

    statusText.textContent =
        detectedHands.length > 0
            ? "🌺 Your flowers are blooming!"
            : "Show your hands to the camera 🌱";
}

// ===================================
// MAIN ANIMATION
// ===================================

function animate(time) {

    requestAnimationFrame(animate);

    const delta = Math.min(time - lastTime, 50);
    lastTime = time;

    ctx.clearRect(0, 0, W, H);

    const activeFlowerIds = new Set();
    const activeIndexHands = new Set();

    // Draw existing mini flowers
    updateMiniLilies();

    detectedHands.forEach(hand => {

        const id = "hand-" + hand.id;

        // INDEX FINGER: MINI FLOWERS
        if (hand.gesture === "index") {

            activeIndexHands.add(hand.id);

            createFingerTrail(
                hand.id,
                hand.fingertip.x,
                hand.fingertip.y,
                time
            );

            return;
        }

        // OPEN PALM OR FIST: BIG FLOWER
        if (
            hand.gesture === "open" ||
            hand.gesture === "fist"
        ) {

            activeFlowerIds.add(id);

            let flower = bigFlowers.find(
                f => f.id === id
            );

            if (!flower) {

                flower = {
                    id: id,

                    x: hand.palm.x,
                    y: hand.palm.y,

                    size: 10,
                    alpha: 0,

                    targetX: hand.palm.x,
                    targetY: hand.palm.y,

                    targetSize: 145,

                    bud: false
                };

                bigFlowers.push(flower);
            }

            flower.targetX = hand.palm.x;
            flower.targetY = hand.palm.y;

            flower.targetSize =
                hand.gesture === "open" ? 145 : 42;

            flower.bud =
                hand.gesture === "fist";

            flower.alpha = Math.min(
                1,
                flower.alpha + 0.15
            );
        }

    });

    // Clear only the finger trail of hands that stopped the index gesture
    for (const handId of lastFingerPositions.keys()) {

        if (!activeIndexHands.has(handId)) {
            lastFingerPositions.delete(handId);
            lastMiniSpawn.delete(handId);
        }
    }

    // Animate big flowers
    bigFlowers.forEach(flower => {

        if (activeFlowerIds.has(flower.id)) {

            flower.x +=
                (flower.targetX - flower.x) * 0.3;

            flower.y +=
                (flower.targetY - flower.y) * 0.3;

            flower.size +=
                (flower.targetSize - flower.size) * 0.2;

        } else {

            flower.alpha -= 0.07;
        }

        if (flower.alpha > 0.02) {

            drawLily(
                flower.x,
                flower.y,
                flower.size,
                flower.alpha,
                flower.bud
            );
        }

    });

    bigFlowers = bigFlowers.filter(
        flower => flower.alpha > 0.02
    );
}

// ===================================
// MEDIAPIPE HAND TRACKING
// ===================================

const handTracker = new Hands({

    locateFile: file =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`

});

handTracker.setOptions({

    maxNumHands: 2,

    modelComplexity: 0,

    minDetectionConfidence: 0.65,

    minTrackingConfidence: 0.65

});

handTracker.onResults(onResults);

// ===================================
// START CAMERA
// ===================================

async function startCamera() {

    try {

        const camera = new Camera(video, {

            onFrame: async () => {
                await handTracker.send({
                    image: video
                });
            },

            width: 640,
            height: 480

        });

        await camera.start();

        statusText.textContent =
            "Camera ready! Show your hands 🌺";

    } catch (error) {

        console.error("Camera error:", error);

        statusText.textContent =
            "Camera error. Please allow camera access.";

    }
}

// ===================================
// TAKE PHOTO
// ===================================

captureBtn.addEventListener("click", () => {

    if (video.readyState < 2) {
        alert("Please wait for the camera.");
        return;
    }

    const photo = document.createElement("canvas");

    photo.width = W;
    photo.height = H;

    const photoCtx = photo.getContext("2d");

    // Webcam
    photoCtx.save();
    photoCtx.translate(W, 0);
    photoCtx.scale(-1, 1);

    photoCtx.drawImage(video, 0, 0, W, H);

    photoCtx.restore();

    // AR flowers
    photoCtx.save();
    photoCtx.translate(W, 0);
    photoCtx.scale(-1, 1);

    photoCtx.drawImage(canvas, 0, 0, W, H);

    photoCtx.restore();

    photo.toBlob(blob => {

        if (!blob) {
            photoStatus.textContent =
                "Could not save photo. Try again.";
            return;
        }

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "Orange-Lily-AR-Photo.png";

        link.click();

        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 1000);

        photoStatus.textContent =
            "✨ Your photo has been saved!";

    }, "image/png");

});

// ===================================
// VIDEO RECORDING
// ===================================

const recordingCanvas = document.createElement("canvas");

recordingCanvas.width = 1280;
recordingCanvas.height = 960;

const recordingCtx = recordingCanvas.getContext("2d");

let mediaRecorder;
let recordedChunks = [];
let isRecording = false;
let recordingAnimation;

function drawRecordingFrame() {

    const w = recordingCanvas.width;
    const h = recordingCanvas.height;

    if (video.readyState >= 2) {

        recordingCtx.clearRect(0, 0, w, h);

        recordingCtx.save();

        recordingCtx.translate(w, 0);
        recordingCtx.scale(-1, 1);

        recordingCtx.drawImage(video, 0, 0, w, h);
        recordingCtx.drawImage(canvas, 0, 0, w, h);

        recordingCtx.restore();
    }

    if (isRecording) {
        recordingAnimation =
            requestAnimationFrame(drawRecordingFrame);
    }
}

if (recordBtn) {

    recordBtn.addEventListener("click", () => {

        if (!isRecording) {

            if (!window.MediaRecorder) {
                recordStatus.textContent =
                    "Your browser does not support video recording.";
                return;
            }

            const videoStream =
                recordingCanvas.captureStream(30);

            recordedChunks = [];

            let options = {};

            if (
                MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
            ) {
                options.mimeType = "video/webm;codecs=vp9";

            } else if (
                MediaRecorder.isTypeSupported("video/webm")
            ) {
                options.mimeType = "video/webm";
            }

            try {

                mediaRecorder = new MediaRecorder(
                    videoStream,
                    options
                );

            } catch (error) {

                recordStatus.textContent =
                    "Unable to start recording.";

                return;
            }

            mediaRecorder.ondataavailable = event => {

                if (event.data.size > 0) {
                    recordedChunks.push(event.data);
                }

            };

            mediaRecorder.onstop = () => {

                const blob = new Blob(recordedChunks, {
                    type: "video/webm"
                });

                const videoURL = URL.createObjectURL(blob);

                const downloadLink =
                    document.createElement("a");

                downloadLink.href = videoURL;

                downloadLink.download =
                    "Orange-Lily-AR-Video.webm";

                downloadLink.click();

                setTimeout(() => {
                    URL.revokeObjectURL(videoURL);
                }, 1000);

                recordStatus.textContent =
                    "Video saved successfully! 🌸";
            };

            isRecording = true;

            drawRecordingFrame();

            mediaRecorder.start();

            recordBtn.textContent =
                "⏹ Stop Recording";

            recordStatus.textContent =
                "🔴 Recording...";

        } else {

            isRecording = false;

            cancelAnimationFrame(recordingAnimation);

            if (
                mediaRecorder &&
                mediaRecorder.state !== "inactive"
            ) {
                mediaRecorder.stop();
            }

            recordBtn.textContent =
                "🔴 Start Recording";

            recordStatus.textContent =
                "Preparing your video...";
        }

    });

}

// ===================================
// RUN
// ===================================

requestAnimationFrame(animate);

startCamera();
