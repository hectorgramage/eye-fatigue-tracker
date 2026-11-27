import {
  FilesetResolver,
  FaceLandmarker
} from "@mediapipe/tasks-vision";

import "./style.css";

const app = document.querySelector<HTMLDivElement>("#app")!;

app.innerHTML = `
  <h1>Eye Fatigue Tracker</h1>
  <p>Sistema de seguimiento ocular</p>

  <input type="file" id="videoInput" accept="video/*">

  <video id="video" controls></video>

  <p id="status">Esperando vídeo...</p>

  <button id="analyze" disabled>Analizar vídeo</button>

  <h2>Resultados</h2>

  <p id="blinkCount">Parpadeos: 0</p>
  <p id="blinkRate">Frecuencia: --</p>
`;

const video = document.querySelector<HTMLVideoElement>("#video")!;
const input = document.querySelector<HTMLInputElement>("#videoInput")!;
const status = document.querySelector<HTMLParagraphElement>("#status")!;
const analyzeButton = document.querySelector<HTMLButtonElement>("#analyze")!;

let landmarker: FaceLandmarker;

let blinkCount = 0;
let closedAt: number | null = null;
let lastVideoTime = -1;
let analyzing = false;

const EAR_THRESHOLD = 0.20;

// Calculate distance between facial points
function distance(a: any, b: any): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Calculate Eye Aspect Ratio
function calculateEAR(landmarks: any[], points: number[]) {
  const [p1, p2, p3, p4, p5, p6] =
    points.map(i => landmarks[i]);

  return (
    distance(p2, p6) + distance(p3, p5)
  ) / (2 * distance(p1, p4));
}

// Calculate both eyes
function getEAR(landmarks: any[]) {
  const left = calculateEAR(
    landmarks,
    [33, 160, 158, 133, 153, 144]
  );

  const right = calculateEAR(
    landmarks,
    [362, 385, 387, 263, 373, 380]
  );

  return (left + right) / 2;
}

// Initialize MediaPipe
async function initialize() {
  status.textContent = "Cargando modelo facial...";

  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
  );

  landmarker = await FaceLandmarker.createFromOptions(
    vision,
    {
      baseOptions: {
        modelAssetPath: "/models/face_landmarker.task"
      },
      runningMode: "VIDEO",
      numFaces: 1
    }
  );

  status.textContent = "Modelo cargado. Selecciona un vídeo.";
  analyzeButton.disabled = false;
}

initialize().catch(error => {
  console.error(error);
  status.textContent = "Error cargando el modelo.";
});

// Load video
input.addEventListener("change", () => {
  const file = input.files?.[0];

  if (!file) return;

  video.src = URL.createObjectURL(file);
  video.load();

  status.textContent = "Vídeo seleccionado.";
});

// Process video frames
function processFrame() {
  if (!analyzing) return;

  if (video.currentTime > lastVideoTime) {
    lastVideoTime = video.currentTime;

    const result = landmarker.detectForVideo(
      video,
      Math.round(video.currentTime * 1000)
    );

    if (result.faceLandmarks.length > 0) {
      const ear = getEAR(result.faceLandmarks[0]);

      if (ear < EAR_THRESHOLD) {
        if (closedAt === null) {
          closedAt = video.currentTime;
        }
      } else if (closedAt !== null) {
        const duration = video.currentTime - closedAt;

        if (duration >= 0.05 && duration <= 0.60) {
          blinkCount++;

          document.querySelector("#blinkCount")!.textContent =
            `Parpadeos: ${blinkCount}`;
        }

        closedAt = null;
      }
    } else {
      closedAt = null;
    }
  }

  if (!video.paused && !video.ended) {
    requestAnimationFrame(processFrame);
  }
}

// Start analysis
analyzeButton.addEventListener("click", async () => {
  blinkCount = 0;
  closedAt = null;
  lastVideoTime = -1;
  analyzing = true;

  video.currentTime = 0;

  try {
    await video.play();
    processFrame();
    requestAnimationFrame(processFrame);
  } catch (error) {
    analyzing = false;
    status.textContent = "Error reproduciendo el vídeo.";
  }
});

// Finish analysis
video.addEventListener("ended", () => {
  analyzing = false;

  const minutes = video.duration / 60;
  const rate = minutes > 0 ? blinkCount / minutes : 0;

  document.querySelector("#blinkRate")!.textContent =
    `Frecuencia: ${rate.toFixed(2)} parpadeos/min`;

  status.textContent = "Análisis terminado.";
});