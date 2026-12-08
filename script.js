let videoFiles = [];
let index = 0;
let currentFolder = null;
let originalVideoFiles = [];
let shuffleEnabled = false;

async function chooseFolder() {
  currentFolder = await window.showDirectoryPicker();

  videoFiles = [];     

  for await (const entry of currentFolder.values()) {
    if ( 
      entry.kind === "file" && 
      /\.(mp4|webm|mkv|mov|avi)$/i.test(entry.name)
    ) {
      const file = await entry.getFile();  
      file.url = URL.createObjectURL(file); 
      videoFiles.push(file);
    } 
  }
  
  videoFiles.sort((a, b) => a.name.localeCompare(b.name));
 originalVideoFiles = [...videoFiles];
shuffleEnabled = false;
document.getElementById("shuffleToggle").textContent = "Shuffle: OFF";
  index = 0; 
  renderPlaylist();
  playVideo();
}

function playVideo() {
  if (!videoFiles.length) return;

  videoPlayer.src = videoFiles[index].url;
  videoPlayer.play();

  updateActive();
}

async function getEmbeddedThumbnail(file) {
if (!file.name.toLowerCase().endsWith(".mp4")) return null;
return new Promise(resolve => {
jsmediatags.read(file,{
  onSuccess: result => {
    const picture = result.tags.picture;
    if(!picture) {
      resolve(null);
      return;
    }
    const bytes = new Uint8Array(picture.data);
    const blob = new Blob([bytes], {
      type: picture.format
    });
    resolve(URL.createObjectURL(blob));
  },
  onError:() => resolve(null)
});
});
}


function makeThumbnail(file){
  return new Promise(resolve => {
    const video = document.createElement("video");
    video.src = file.url;
    video.muted =true;
    video.preload = "auto";

    let finished = false;

    function capture() {
      if (finished) return;
      finished = true;
      const canvas = document.createElement("canvas");
      canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    const scale = Math.max(
      640/video.videoWidth,
      360/video.videoHeight
    );
    const width = video.videoWidth * scale;
    const height = video.videoHeight * scale;

     ctx.drawImage(video, (640 - width) / 2, (360 - height) / 2, width, height);
    resolve(canvas.toDataURL("image/jpeg",0.86));
    video.removeAttribute("src"
    );
    video.load();

    }
video.addEventListener("loadedmetadata", () => {
            video.currentTime = video.duration * 0.1;
        }, { once: true });


video.addEventListener("seeked", capture, {once: true});
video.addEventListener("error", ()=> resolve(null), {once:true}); 
});
}


async function renderPlaylist() {
  playlist.innerHTML = "";
const thumbnails = thumbnailToggle.checked
    ? await Promise.all(
        videoFiles.map(async file => {
            const embedded = await getEmbeddedThumbnail(file);
            if (embedded) return embedded;
            return await makeThumbnail(file);
        })
    )
    : videoFiles.map(() => null);

  videoFiles.forEach((file, i) => {
    const li = document.createElement("li");
    li.className = "carousel-item";
    li.videoFile = file;
    if (thumbnails[i]) {
      const img = document.createElement("img");
      img.src = thumbnails[i];
      img.className = "video-thumbnail";
      li.appendChild(img);
    }
    const name = document.createElement("span");
    name.textContent = file.name;
    li.appendChild(name);


   

    li.onclick = () => {
      index = i;
      playVideo();
    };
 
    playlist.appendChild(li);
  }); 
  updateActive();
}

function updateActive() {
  const items = playlist.querySelectorAll("li");
  const count = videoFiles.length;
  
  items.forEach((item, i)=> {
    let offset = i - index;
    if (offset > count / 2) offset -= count;
if (offset < -count / 2) offset += count;
    const distance = Math.abs(offset); 

    if (distance > 3) {
      item.style.opacity = "0"; 
      item.style.pointerEvents = "none";
      return;
    }
    const x = offset * 145;
    
    const scale = offset === 0 ? 1 : 0.78;
     const z = offset === 0 ? 120 : -distance * 80;
    
    item.classList.toggle("active", offset === 0); 
    item.style.opacity = String(1 - distance * 0.18);
    item.style.pointerEvents = "auto";
    item.style.zIndex = String(100-distance);
    item.style.transform = `translate(-50%, -50%) translateX(${x}px) translateZ(${z}px)  scale(${scale})`;
  });
}



function next() {
  index = (index + 1) % videoFiles.length;
  playVideo();
}

function prev() {
  index = (index - 1 + videoFiles.length) % videoFiles.length;
  playVideo();
}


function toggleShuffle() {
    if (!videoFiles.length) return;
    const currentFile = videoFiles[index];
    shuffleEnabled = !shuffleEnabled;
    if (shuffleEnabled) {
        videoFiles = [...originalVideoFiles];

        for (let i = videoFiles.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [videoFiles[i], videoFiles[j]] = [videoFiles[j], videoFiles[i]];
        }
    }else {
        videoFiles = [...originalVideoFiles];
    }

    index = videoFiles.indexOf(currentFile);
    const items = Array.from(playlist.children);
    const itemByFile = new Map(items.map(item => [item.videoFile, item]));

    videoFiles.forEach(file => {
        const item = itemByFile.get(file);
        if (item) playlist.appendChild(item);
    });

    document.getElementById("shuffleToggle").textContent =
        shuffleEnabled ? "Shuffle: ON" : "Shuffle: OFF";
    updateActive();
}

document.getElementById("pickFolder").addEventListener("click", chooseFolder);
videoPlayer.addEventListener("ended", next);
const volumeSlider = document.getElementById("volumeSlider");

volumeSlider.addEventListener("input", () => {
    videoPlayer.volume = volumeSlider.value / 100;
});



// hehe visualizer?
const visualizer = document.getElementById("visualizer");
const visualCtx = visualizer.getContext("2d");
let audioContext;
let analyser;
let audioData;
let audioSource;
function setupAudioVisualizer(){
  if (audioContext) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
audioContext = new AudioContextClass();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.82;
  audioSource = audioContext.createMediaElementSource(videoPlayer);
  audioSource.connect(analyser);
  analyser.connect(audioContext.destination);
  audioData = new Uint8Array(analyser.frequencyBinCount);
}
videoPlayer.addEventListener("play", async () => {
  setupAudioVisualizer();
  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }
});
function resizeVisualizer() {
  const ratio = window.devicePixelRatio || 1;
  visualizer.width = window.innerWidth * ratio;
  visualizer.height = window.innerHeight * ratio;
  visualCtx.setTransform(ratio, 0,0,ratio,0,0);

}
window.addEventListener("resize", resizeVisualizer);
resizeVisualizer();

let fluidTime = 0;
let orbPoints = 180;

function drawFerrofluid() {
  if (!visualizerEnabled || document.hidden) {
    visualizerFrame =null;
    return;
}
const now = performance.now();
const fpsLimit =
    currentPerformanceMode === "potato" ? 15 :
    currentPerformanceMode === "balanced" ? 30 : 60;
if (now - lastVisualizerFrame < 1000 / fpsLimit) {
    visualizerFrame = requestAnimationFrame(drawFerrofluid);
    return;
}

lastVisualizerFrame = now;
    const width = window.innerWidth;
    const height = window.innerHeight;
    visualCtx.clearRect(0, 0, width, height);

    if (analyser && audioData) {
        analyser.getByteFrequencyData(audioData);
    }
    let bass = 0;
let mids = 0;
let treble = 0;
if (audioData) {
    for (let i = 0; i < 20; i++) bass += audioData[i];
    for (let i = 20; i < 100; i++) mids += audioData[i];
    for (let i = 100; i < 220; i++) treble += audioData[i];

    bass = bass / 20 / 255;
    mids = mids / 80 / 255;
    treble = treble / 120 / 255;
}
    const playerBox = document.querySelector(".player").getBoundingClientRect();
    const centerX = playerBox.left + playerBox.width / 2;
    const centerY = playerBox.top + playerBox.height / 2;
    const radius = Math.min(playerBox.width, playerBox.height) * 0.85;
    const volume = videoPlayer.volume;
const pulse = bass * 100 * volume;
const movement = mids * 45 * volume;
const detail = treble * 25 * volume;
    fluidTime += 0.015 + bass * 0.04; 
    visualCtx.beginPath();

    for (let i = 0; i <= orbPoints; i++) {
        const angle = (i / orbPoints) * Math.PI * 2;
       const wave =
    Math.sin(angle * 3 + fluidTime) * 12 +
    Math.sin(angle * 6 - fluidTime * 1.4) * 9 +
    Math.sin(angle * 10 + fluidTime * 0.7) * 6;

        const audioWave =
    Math.sin(angle * 4 + fluidTime * 2) * pulse +
    Math.sin(angle * 9 - fluidTime * 3) * movement +
    Math.sin(angle * 18 + fluidTime * 5) * detail;
        const r = radius + wave + audioWave;
        const x = centerX + Math.cos(angle) * r;
        const y = centerY + Math.sin(angle) * r;

        if (i === 0) {
            visualCtx.moveTo(x, y);
        } else {
            visualCtx.lineTo(x, y);
     }
    }
    visualCtx.closePath();
    const gradient = visualCtx.createRadialGradient(
        centerX - radius * 0.3,
        centerY - radius * 0.35,
        radius * 0.05,
        centerX,
        centerY,
        radius * 1.2
    ); 
    gradient.addColorStop(0, "#b8f2ff");
    gradient.addColorStop(0.25, "#55c5ed");
    gradient.addColorStop(0.65, "#17618c");
    gradient.addColorStop(1, "#061a35"); 
    visualCtx.fillStyle = gradient;  
    visualCtx.shadowColor = "#39bfff"; 
    visualCtx.shadowBlur = 45 + pulse;  
    visualCtx.fill(); 
    visualCtx.shadowBlur = 0; 
    visualizerFrame = requestAnimationFrame(drawFerrofluid);
}  

const progressBar = document.getElementById("progressBar");
const currentTimeDisplay = document.getElementById("currentTime");
const durationDisplay = document.getElementById("duration");

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60); 
    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}
videoPlayer.addEventListener("loadedmetadata", () => {
    durationDisplay.textContent = formatTime(videoPlayer.duration);
});
videoPlayer.addEventListener("timeupdate", () => {
    if (!videoPlayer.duration) return;

    progressBar.value =
        (videoPlayer.currentTime / videoPlayer.duration) * 100;

    currentTimeDisplay.textContent = formatTime(videoPlayer.currentTime);
});

progressBar.addEventListener("input", () => {
    if (!videoPlayer.duration) return;

    videoPlayer.currentTime =
        (progressBar.value / 100) * videoPlayer.duration;
});

function togglePlayPause() {
    if (videoPlayer.paused) {
  videoPlayer.play(); 
  } else {
    videoPlayer.pause();
  } 
} 
function updatePlayPauseButton() {
  const button = document.getElementById("playPauseToggle");
  button.textContent = videoPlayer.paused ? "Play" : "Pause";
}
videoPlayer.addEventListener("play", updatePlayPauseButton);
videoPlayer.addEventListener("pause", updatePlayPauseButton);
videoPlayer.addEventListener("ended", updatePlayPauseButton);
       
       
  
 
  
 
 
     

 

const performanceToggle = document.getElementById("performanceToggle");
const performanceContent = document.getElementById("performanceContent");
performanceToggle.addEventListener("click", () => {
    performanceContent.classList.toggle("open");
    performanceToggle.textContent =
        performanceContent.classList.contains("open")
    ? "PERFORMANCE ▴"
    : "PERFORMANCE ▾";
});

let lastFrameTime = performance.now();
let frameCount = 0;
function updatePerformance() {
frameCount++;

const now = performance.now();

if (now - lastFrameTime >= 1000) {
        document.getElementById("fpsValue").textContent =
            Math.round(frameCount * 1000 / (now - lastFrameTime));

    frameCount = 0;
    lastFrameTime = now;
    }
    requestAnimationFrame(updatePerformance);
}
updatePerformance();

function refreshPerformanceInfo() {
    const memory = performance.memory;

    document.getElementById("memoryValue").textContent =
        memory
        ? Math.round(memory.usedJSHeapSize / 1048576) + " MB"
        : "Unavailable";

    document.getElementById("videoResolution").textContent =
        videoPlayer.videoWidth
        ? `${videoPlayer.videoWidth} × ${videoPlayer.videoHeight}`
        : "No video";

    document.getElementById("playbackStatus").textContent =
        videoPlayer.paused ? "Paused" :"Playing";

    document.getElementById("visualizerStatus").textContent =
        audioContext && !audioContext.state.includes("closed")
        ? "Active"
        : "Inactive";
}
 setInterval(refreshPerformanceInfo,1000);
         
const performanceMode = document.getElementById("performanceMode");
const visualizerToggle = document.getElementById("visualizerToggle");
const thumbnailToggle = document.getElementById("thumbnailToggle");
let visualizerEnabled = true;
let visualizerFrame = null;
let lastVisualizerFrame = 0;
let currentPerformanceMode = "balanced";

function startVisualizer() {
    if (!visualizerEnabled || visualizerFrame !== null || document.hidden) return;

    visualizerFrame = requestAnimationFrame(drawFerrofluid);}

function stopVisualizer() {
    if (visualizerFrame !== null) {
        cancelAnimationFrame(visualizerFrame);
        visualizerFrame = null;
    }
    visualCtx.clearRect(0, 0, visualizer.width, visualizer.height);
}

function applyPerformanceSettings() {
    currentPerformanceMode = performanceMode.value;
    if (currentPerformanceMode ==="potato") {
        visualizerEnabled = false;
        visualizerToggle.checked = false;
        thumbnailToggle.checked = false;
        orbPoints = 40;
    }
    if (currentPerformanceMode === "balanced") {
        visualizerEnabled = true;
        visualizerToggle.checked = true;
        thumbnailToggle.checked = true;
        orbPoints = 80;
    }
    if (currentPerformanceMode === "pretty") {
        visualizerEnabled = true;
        visualizerToggle.checked = true;
        thumbnailToggle.checked = true;
        orbPoints = 180;
    }
    if (visualizerEnabled) {
        startVisualizer();
    } else {
        stopVisualizer();
    }
    document.getElementById("visualizerStatus").textContent =
        visualizerEnabled ? "Active" : "Off";

    renderPlaylist();
}

performanceMode.addEventListener("change",  applyPerformanceSettings);

visualizerToggle.addEventListener("change", ()=> {
    visualizerEnabled = visualizerToggle.checked;

    if (visualizerEnabled) {
        startVisualizer();
    } else {
        stopVisualizer();
  }
});
thumbnailToggle.addEventListener("change", renderPlaylist);

document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        stopVisualizer();
    }else {
       startVisualizer();
    }
});
startVisualizer();