import {
  FilesetResolver,
  FaceLandmarker
} from "@mediapipe/tasks-vision";
import Chart from "chart.js/auto";
import "./style.css";

type Sample = { time: number; ear: number | null; blink: number };
type Blink = { start: number; end: number; duration: number };

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("No se encontró #app");

app.innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">EF</div>
        <div><strong>Eye Fatigue</strong><span>RESEARCH PLATFORM</span></div>
      </div>
      <div class="nav-label">WORKSPACE</div>
      <nav class="navigation">
        <button class="nav-item active" data-page="dashboard"><span>▦</span> Dashboard</button>
        <button class="nav-item" data-page="video"><span>◉</span> Análisis de vídeos</button>
        <button class="nav-item" data-page="analysis"><span>⌁</span> Análisis científico</button>
        <button class="nav-item" data-page="participants"><span>♙</span> Participantes</button>
        <button class="nav-item" data-page="experiments"><span>⚗</span> Experimentos</button>
        <button class="nav-item" data-page="reports"><span>▤</span> Informes</button>
      </nav>
      <div class="sidebar-bottom">
        <div class="privacy-note"><span class="privacy-dot"></span><div><strong>Procesamiento local</strong><small>El vídeo se analiza en este navegador.</small></div></div>
        <div class="sidebar-version">EYE FATIGUE TRACKER <span>v0.2</span></div>
      </div>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <div class="breadcrumb">Research workspace <span>/</span> <strong id="crumb">Dashboard</strong></div>
        <div class="topbar-right"><span class="status-pill"><i></i> Sistema preparado</span><div class="avatar">R</div></div>
      </header>

      <section class="page active" id="page-dashboard">
        <div class="page-heading">
          <div><div class="eyebrow">OVERVIEW</div><h1>Panel de investigación</h1><p>Resumen de actividad y métricas de seguimiento ocular.</p></div>
          <button class="button button-primary" data-goto="video">＋ Nuevo análisis</button>
        </div>
        <div class="metric-grid">
          <article class="metric-card"><div class="metric-top"><span>Vídeos analizados</span><b class="metric-icon blue">▣</b></div><strong id="metric-videos">0</strong><small>En esta sesión del navegador</small></article>
          <article class="metric-card"><div class="metric-top"><span>Parpadeos detectados</span><b class="metric-icon teal">⌁</b></div><strong id="metric-blinks">0</strong><small>Total del último análisis</small></article>
          <article class="metric-card"><div class="metric-top"><span>Frecuencia media</span><b class="metric-icon violet">↗</b></div><strong id="metric-rate">—</strong><small>Parpadeos por minuto</small></article>
          <article class="metric-card"><div class="metric-top"><span>Duración media</span><b class="metric-icon amber">◷</b></div><strong id="metric-duration">—</strong><small>Segundos por parpadeo</small></article>
        </div>
        <div class="content-grid dashboard-grid">
          <article class="panel chart-panel"><div class="panel-heading"><div><h2>Evolución del parpadeo</h2><p>Frecuencia estimada por minuto durante el último vídeo</p></div><span class="tag">ÚLTIMO ANÁLISIS</span></div><div class="chart-wrap"><canvas id="overviewChart"></canvas><div class="chart-empty" id="overviewEmpty">Analiza un vídeo para visualizar aquí la evolución.</div></div></article>
          <article class="panel insight-panel"><div class="panel-heading"><div><h2>Estado del análisis</h2><p>Calidad y disponibilidad de datos</p></div></div><div class="insight-status"><span class="large-status-dot"></span><div><strong id="overviewStatus">Sin análisis todavía</strong><small id="overviewStatusText">Selecciona un vídeo para comenzar.</small></div></div><div class="insight-divider"></div><div class="insight-row"><span>Fotogramas con rostro</span><strong id="faceCoverage">—</strong></div><div class="insight-row"><span>Duración analizada</span><strong id="analyzedDuration">—</strong></div><div class="insight-row"><span>Intervalos sin rostro</span><strong id="missingFrames">—</strong></div><p class="muted-note">Las métricas oculares son indicadores indirectos y no diagnostican fatiga cognitiva.</p></article>
        </div>
        <article class="panel table-panel"><div class="panel-heading"><div><h2>Actividad reciente</h2><p>Resultados disponibles en esta sesión</p></div><button class="button button-secondary button-small" data-goto="reports">Ver informes</button></div><div class="table-scroll"><table><thead><tr><th>Vídeo / participante</th><th>Duración</th><th>Parpadeos</th><th>Frecuencia</th><th>Estado</th></tr></thead><tbody id="recentRows"><tr><td colspan="5" class="empty-cell">Todavía no hay análisis. Sube un vídeo para empezar.</td></tr></tbody></table></div></article>
      </section>

      <section class="page" id="page-video">
        <div class="page-heading"><div><div class="eyebrow">VIDEO PROCESSING</div><h1>Análisis de vídeos</h1><p>Importa una grabación y procesa los fotogramas localmente.</p></div></div>
        <div class="content-grid video-grid">
          <article class="panel upload-panel">
            <div class="panel-heading"><div><h2>Vídeo del participante</h2><p>Formatos compatibles según el navegador: MP4, WebM y otros formatos de vídeo admitidos.</p></div></div>
            <label class="upload-zone" for="videoInput"><span class="upload-icon">↑</span><strong>Seleccionar archivo de vídeo</strong><small>Haz clic para buscar un archivo en tu dispositivo</small><span class="file-name" id="fileName">Ningún archivo seleccionado</span></label>
            <input type="file" id="videoInput" accept="video/*" hidden>
            <video id="video" controls playsinline></video>
            <div class="video-actions"><button class="button button-primary" id="analyze" disabled>Iniciar análisis</button><button class="button button-secondary" id="reset">Restablecer</button></div>
            <div class="progress-track"><div id="progressBar"></div></div>
            <p class="status-message" id="status">Cargando el modelo facial…</p>
          </article>
          <article class="panel live-results">
            <div class="panel-heading"><div><h2>Resultados del vídeo</h2><p>Se actualizan durante el procesamiento</p></div><span class="tag" id="analysisTag">EN ESPERA</span></div>
            <div class="result-primary"><span>Parpadeos detectados</span><strong id="blinkCount">0</strong></div>
            <div class="result-pair"><div><span>Frecuencia media</span><strong id="blinkRate">—</strong><small>parpadeos/min</small></div><div><span>Duración media</span><strong id="meanDuration">—</strong><small>segundos</small></div></div>
            <div class="result-pair"><div><span>EAR medio</span><strong id="meanEar">—</strong><small>ojos detectados</small></div><div><span>Cobertura facial</span><strong id="coverage">—</strong><small>fotogramas válidos</small></div></div>
            <button class="button button-secondary full-width" id="export" disabled>↓ Exportar datos CSV</button>
            <p class="muted-note">La frecuencia se calcula sobre el tiempo de vídeo procesado. Los intervalos sin detección facial se excluyen de la cobertura válida.</p>
          </article>
        </div>
      </section>

      <section class="page" id="page-analysis">
        <div class="page-heading"><div><div class="eyebrow">SCIENTIFIC ANALYSIS</div><h1>Análisis científico</h1><p>Explora la evolución temporal de las métricas oculares.</p></div><button class="button button-secondary" id="exportAnalysis" disabled>↓ Exportar CSV</button></div>
        <div class="metric-grid compact-metrics"><article class="metric-card"><span>EAR medio</span><strong id="analysisEar">—</strong><small>Solo fotogramas válidos</small></article><article class="metric-card"><span>Duración media del parpadeo</span><strong id="analysisBlinkDuration">—</strong><small>Segundos</small></article><article class="metric-card"><span>Cobertura facial</span><strong id="analysisCoverage">—</strong><small>Porcentaje de fotogramas</small></article></div>
        <article class="panel chart-panel"><div class="panel-heading"><div><h2>Frecuencia de parpadeo por intervalo</h2><p>Ventanas temporales de un minuto; el último intervalo puede ser parcial.</p></div></div><div class="chart-wrap tall"><canvas id="intervalChart"></canvas><div class="chart-empty" id="intervalEmpty">Los datos aparecerán después de analizar un vídeo.</div></div></article>
        <article class="panel chart-panel"><div class="panel-heading"><div><h2>Evolución del EAR</h2><p>Media del EAR en ventanas de diez segundos.</p></div></div><div class="chart-wrap tall"><canvas id="earChart"></canvas><div class="chart-empty" id="earEmpty">Los datos aparecerán después de analizar un vídeo.</div></div></article>
        <p class="method-note"><strong>Nota metodológica:</strong> EAR depende de la geometría facial, la cámara y la calidad de imagen. Debe validarse el umbral por participante y comprobarse manualmente una muestra de detecciones antes de interpretar los resultados.</p>
      </section>

      <section class="page" id="page-participants">
        <div class="page-heading"><div><div class="eyebrow">STUDY MANAGEMENT</div><h1>Participantes</h1><p>Organiza los registros mediante códigos anónimos.</p></div></div>
        <article class="panel placeholder-panel"><div class="placeholder-icon">♙</div><h2>Gestión de participantes</h2><p>Este módulo está preparado como sección de la plataforma, pero todavía no guarda fichas ni vincula varios vídeos a una persona.</p><div class="notice">Recomendación: utiliza códigos no identificativos (por ejemplo, P001) y evita almacenar nombres, datos de contacto o vídeos identificables sin una base legal, consentimiento y medidas de protección adecuados.</div></article>
      </section>

      <section class="page" id="page-experiments">
        <div class="page-heading"><div><div class="eyebrow">PROTOCOL DESIGN</div><h1>Experimentos</h1><p>Define las fases y condiciones de cada protocolo.</p></div></div>
        <article class="panel placeholder-panel"><div class="placeholder-icon">⚗</div><h2>Configuración experimental</h2><p>En una siguiente versión podremos configurar línea base, tarea cognitiva, medición posterior y cuestionarios subjetivos.</p><div class="notice">Para comparar inicio y final, mantén condiciones de grabación y tarea consistentes y registra por separado el rendimiento del test y la fatiga percibida.</div></article>
      </section>

      <section class="page" id="page-reports">
        <div class="page-heading"><div><div class="eyebrow">DATA EXPORT</div><h1>Informes</h1><p>Consulta y exporta las mediciones del último análisis.</p></div><button class="button button-primary" id="exportReport" disabled>↓ Descargar CSV</button></div>
        <article class="panel report-panel"><h2>Datos disponibles</h2><p id="reportSummary">Todavía no hay datos. Analiza un vídeo para generar un informe.</p><div class="table-scroll"><table><thead><tr><th>Tiempo (s)</th><th>EAR</th><th>Parpadeo</th></tr></thead><tbody id="sampleRows"><tr><td colspan="3" class="empty-cell">Sin datos</td></tr></tbody></table></div></article>
      </section>
      <footer class="footer">Eye Fatigue Tracker <span>Herramienta experimental · No es un dispositivo diagnóstico</span></footer>
    </main>
  </div>
`;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const video = $("#video") as HTMLVideoElement;
const input = $("#videoInput") as HTMLInputElement;
const status = $("#status");
const analyzeButton = $("#analyze") as HTMLButtonElement;
const exportButton = $("#export") as HTMLButtonElement;

let landmarker: FaceLandmarker | null = null;
let blinkCount = 0;
let closedAt: number | null = null;
let lastVideoTime = -1;
let lastMediaTimestamp = -1;
let analyzing = false;
let frameRequest = 0;
let objectUrl: string | null = null;
let records: Sample[] = [];
let blinks: Blink[] = [];
let validFrames = 0;
let totalFrames = 0;
let lastBlinkEnd = -1;
let videoRuns = 0;
let overviewChart: Chart | null = null;
let intervalChart: Chart | null = null;
let earChart: Chart | null = null;

const EAR_THRESHOLD = 0.20; // Umbral inicial orientativo: calibrar y validar por participante.
const MIN_BLINK_DURATION = 0.05;
const MAX_BLINK_DURATION = 0.60;

function distance(a: {x:number;y:number}, b: {x:number;y:number}): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function calculateEAR(landmarks: any[], points: number[]): number {
  const [p1,p2,p3,p4,p5,p6] = points.map(i => landmarks[i]);
  const horizontal = distance(p1,p4);
  if (!horizontal) return NaN;
  return (distance(p2,p6) + distance(p3,p5)) / (2 * horizontal);
}
function getEAR(landmarks: any[]): number {
  const left = calculateEAR(landmarks,[33,160,158,133,153,144]);
  const right = calculateEAR(landmarks,[362,385,387,263,373,380]);
  return Number.isFinite(left) && Number.isFinite(right) ? (left+right)/2 : NaN;
}

async function initialize() {
  status.textContent = "Cargando modelo facial…";
  const vision = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
  );
  landmarker = await FaceLandmarker.createFromOptions(vision,{
    baseOptions:{modelAssetPath:"/models/face_landmarker.task"},
    runningMode:"VIDEO",
    numFaces:1
  });
  status.textContent = "Modelo cargado. Selecciona un vídeo.";
}
initialize().catch(error => {
  console.error(error);
  status.textContent = "No se pudo cargar el modelo. Comprueba la conexión y la ruta del archivo del modelo.";
});

function navigate(page: string) {
  document.querySelectorAll<HTMLElement>(".page").forEach(el => el.classList.toggle("active",el.id===`page-${page}`));
  document.querySelectorAll<HTMLButtonElement>(".nav-item").forEach(el => el.classList.toggle("active",el.dataset.page===page));
  const names: Record<string,string> = {dashboard:"Dashboard",video:"Análisis de vídeos",analysis:"Análisis científico",participants:"Participantes",experiments:"Experimentos",reports:"Informes"};
  $("#crumb").textContent = names[page] ?? "Dashboard";
}
document.querySelectorAll<HTMLButtonElement>("[data-page]").forEach(button => button.addEventListener("click",()=>navigate(button.dataset.page!)));
document.querySelectorAll<HTMLButtonElement>("[data-goto]").forEach(button => button.addEventListener("click",()=>navigate(button.dataset.goto!)));

input.addEventListener("change",()=>{
  const file = input.files?.[0];
  if (!file) return;
  stopAnalysis();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = URL.createObjectURL(file);
  video.src = objectUrl;
  video.load();
  $("#fileName").textContent = file.name;
  status.textContent = "Vídeo seleccionado. Pulsa Iniciar análisis.";
  analyzeButton.disabled = !landmarker;
  resetMeasurements();
});
function resetMeasurements() {
  blinkCount=0; closedAt=null; lastVideoTime=-1; records=[]; blinks=[]; validFrames=0; totalFrames=0; lastBlinkEnd=-1;
  updateLiveMetrics();
}
function stopAnalysis() {
  analyzing=false;
  if (frameRequest) cancelAnimationFrame(frameRequest);
  frameRequest=0;
}
function updateLiveMetrics() {
  $("#blinkCount").textContent=String(blinkCount);
  const elapsed = records.length ? records[records.length-1].time : 0;
  const rate = elapsed>0 ? blinkCount/(elapsed/60) : 0;
  $("#blinkRate").textContent=elapsed>0?rate.toFixed(1):"—";
  const meanDuration = blinks.length ? blinks.reduce((s,b)=>s+b.duration,0)/blinks.length : 0;
  $("#meanDuration").textContent=blinks.length?meanDuration.toFixed(3):"—";
  const ears=records.filter(r=>r.ear!==null).map(r=>r.ear as number);
  $("#meanEar").textContent=ears.length?(ears.reduce((a,b)=>a+b,0)/ears.length).toFixed(3):"—";
  $("#coverage").textContent=totalFrames?`${(validFrames/totalFrames*100).toFixed(1)}%`:"—";
}
function processFrame() {
  if (!analyzing || !landmarker) return;
  if (video.currentTime > lastVideoTime && video.readyState >= 2) {
    lastVideoTime=video.currentTime;
    const time=video.currentTime;
    const mediaTimestamp=Math.max(Math.round(time*1000),lastMediaTimestamp+1);
    lastMediaTimestamp=mediaTimestamp;
    const result=landmarker.detectForVideo(video,mediaTimestamp);
    totalFrames++;
    let ear:number|null=null;
    let blink=0;
    if (result.faceLandmarks.length>0) {
      const value=getEAR(result.faceLandmarks[0]);
      if (Number.isFinite(value)) {
        ear=value; validFrames++;
        if (value<EAR_THRESHOLD) {
          if (closedAt===null) closedAt=time;
        } else if (closedAt!==null) {
          const duration=time-closedAt;
          if (duration>=MIN_BLINK_DURATION && duration<=MAX_BLINK_DURATION && closedAt>lastBlinkEnd) {
            blinkCount++; blink=1; lastBlinkEnd=time;
            blinks.push({start:closedAt,end:time,duration});
          }
          closedAt=null;
        }
      } else {
        closedAt=null;
      }
    } else {
      closedAt=null;
    }
    records.push({time,ear,blink});
    updateLiveMetrics();
    $("#progressBar").style.width = video.duration ? `${Math.min(100,time/video.duration*100)}%` : "0%";
  }
  if (!video.paused && !video.ended) frameRequest=requestAnimationFrame(processFrame);
}
analyzeButton.addEventListener("click",async()=>{
  if (!landmarker || !video.src || !video.duration) return;
  stopAnalysis(); resetMeasurements();
  video.currentTime=0;
  analyzing=true;
  $("#analysisTag").textContent="ANALIZANDO";
  status.textContent="Analizando vídeo… No cierres esta pestaña.";
  try {
    await video.play();
    frameRequest=requestAnimationFrame(processFrame);
  } catch(error) {
    stopAnalysis(); status.textContent="No se pudo reproducir el vídeo.";
    console.error(error);
  }
});
video.addEventListener("ended",()=>{
  stopAnalysis();
  // Si el vídeo termina con los ojos cerrados, no se cuenta como parpadeo completo.
  closedAt=null;
  finishAnalysis();
});
function finishAnalysis() {
  const duration=records.length?records[records.length-1].time:0;
  const rate=duration>0?blinkCount/(duration/60):0;
  const meanDuration=blinks.length?blinks.reduce((s,b)=>s+b.duration,0)/blinks.length:0;
  const ears=records.filter(r=>r.ear!==null).map(r=>r.ear as number);
  const meanEar=ears.length?ears.reduce((a,b)=>a+b,0)/ears.length:0;
  const coverage=totalFrames?validFrames/totalFrames*100:0;
  $("#analysisTag").textContent="COMPLETADO";
  status.textContent="Análisis terminado. Revisa la cobertura facial y valida una muestra de detecciones.";
  exportButton.disabled=records.length===0;
  $("#exportAnalysis").removeAttribute("disabled");
  $("#exportReport").removeAttribute("disabled");
  $("#metric-videos").textContent=String(++videoRuns);
  $("#metric-blinks").textContent=String(blinkCount);
  $("#metric-rate").textContent=rate.toFixed(1);
  $("#metric-duration").textContent=blinks.length?`${meanDuration.toFixed(3)} s`:"—";
  $("#analysisEar").textContent=ears.length?meanEar.toFixed(3):"—";
  $("#analysisBlinkDuration").textContent=blinks.length?`${meanDuration.toFixed(3)} s`:"—";
  $("#analysisCoverage").textContent=`${coverage.toFixed(1)}%`;
  $("#faceCoverage").textContent=`${coverage.toFixed(1)}%`;
  $("#analyzedDuration").textContent=`${duration.toFixed(1)} s`;
  $("#missingFrames").textContent=String(totalFrames-validFrames);
  $("#overviewStatus").textContent="Análisis completado";
  $("#overviewStatusText").textContent="Comprueba los datos antes de interpretarlos.";
  $("#overviewEmpty").classList.add("hidden");
  $("#intervalEmpty").classList.add("hidden");
  $("#earEmpty").classList.add("hidden");
  renderCharts();
  $("#recentRows").innerHTML=`<tr><td>Vídeo cargado</td><td>${formatTime(duration)}</td><td>${blinkCount}</td><td>${rate.toFixed(1)} / min</td><td><span class="table-status">Completado</span></td></tr>`;
  $("#reportSummary").textContent=`${records.length} muestras · ${blinkCount} parpadeos · ${rate.toFixed(1)} parpadeos/min · cobertura facial ${coverage.toFixed(1)}%.`;
  $("#sampleRows").innerHTML=records.slice(0,100).map(r=>`<tr><td>${r.time.toFixed(2)}</td><td>${r.ear===null?"—":r.ear.toFixed(4)}</td><td>${r.blink?"Sí":"No"}</td></tr>`).join("") || `<tr><td colspan="3" class="empty-cell">Sin datos</td></tr>`;
  navigate("analysis");
}
function formatTime(seconds:number) {
  const m=Math.floor(seconds/60),s=Math.floor(seconds%60);
  return `${m}:${String(s).padStart(2,"0")}`;
}
function renderCharts() {
  const minuteBins = new Map<number,number>();
  const earBins = new Map<number,{sum:number;count:number}>();
  records.forEach(r=>{
    const minute=Math.floor(r.time/60);
    if(r.blink) minuteBins.set(minute,(minuteBins.get(minute)??0)+1);
    if(r.ear!==null) {
      const bin=Math.floor(r.time/10);
      const current=earBins.get(bin)??{sum:0,count:0};
      current.sum+=r.ear;current.count++;earBins.set(bin,current);
    }
  });
  const duration=records.length?records[records.length-1].time:0;
  const minuteLabels=Array.from({length:Math.max(1,Math.ceil(duration/60))},(_,i)=>`${i+1}`);
  const rates=minuteLabels.map((_,i)=>{
    const start=i*60,end=Math.min((i+1)*60,duration);
    const count=records.filter(r=>r.blink&&r.time>=start&&r.time<end).length;
    const minutes=(end-start)/60;
    return minutes>0?count/minutes:null;
  });
  const earLabels=[...earBins.keys()].sort((a,b)=>a-b).map(n=>`${n*10}-${n*10+10}s`);
  const earValues=[...earBins.keys()].sort((a,b)=>a-b).map(n=>{
    const v=earBins.get(n)!;return v.sum/v.count;
  });
  overviewChart?.destroy();intervalChart?.destroy();earChart?.destroy();
  const common={responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:"#778397"}},y:{beginAtZero:true,grid:{color:"#edf1f5"},ticks:{color:"#778397"}}}};
  overviewChart=new Chart($("#overviewChart") as HTMLCanvasElement,{type:"line",data:{labels:minuteLabels,datasets:[{data:rates,label:"Parpadeos/min",borderColor:"#3275bd",backgroundColor:"rgba(50,117,189,.10)",fill:true,tension:.3,spanGaps:false,pointRadius:3}]},options:common});
  intervalChart=new Chart($("#intervalChart") as HTMLCanvasElement,{type:"bar",data:{labels:minuteLabels.map((v)=>`Min ${v}`),datasets:[{data:rates,label:"Parpadeos/min",backgroundColor:"#4c86c6",borderRadius:5}]},options:common});
  earChart=new Chart($("#earChart") as HTMLCanvasElement,{type:"line",data:{labels:earLabels,datasets:[{data:earValues,label:"EAR medio",borderColor:"#159b91",backgroundColor:"rgba(21,155,145,.10)",fill:true,tension:.25,pointRadius:2}]},options:common});
}
function exportCSV() {
  if(!records.length)return;
  const rows=["time_seconds,EAR,blink",...records.map(r=>`${r.time.toFixed(3)},${r.ear===null?"":r.ear.toFixed(6)},${r.blink}`)];
  const blob=new Blob([rows.join("\n")],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="eye-fatigue-analysis.csv";a.click();
  URL.revokeObjectURL(url);
}
exportButton.addEventListener("click",exportCSV);
$("#exportAnalysis").addEventListener("click",exportCSV);
$("#exportReport").addEventListener("click",exportCSV);
$("#reset").addEventListener("click",()=>{
  stopAnalysis();video.pause();video.currentTime=0;resetMeasurements();
  $("#progressBar").style.width="0%";$("#analysisTag").textContent="EN ESPERA";
  status.textContent="Análisis restablecido.";
  exportButton.disabled=true;
});
window.addEventListener("beforeunload",()=>{
  stopAnalysis();
  if(objectUrl)URL.revokeObjectURL(objectUrl);
});
