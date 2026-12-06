let videoFiles = [];
let index = 0;
let currentFolder = null;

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
const thumbnails = await Promise.all(
  videoFiles.map(async file => {
    const embedded = await getEmbeddedThumbnail(file);
  if (embedded) {
    return embedded;
  }
  return await makeThumbnail(file);
  })
); 

  videoFiles.forEach((file, i) => {
    const li = document.createElement("li");
    li.className ="carousel-item";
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
    const rotation = offset * -32;
    const scale = offset === 0 ? 1 : 0.78;
     const z = offset === 0 ? 120 : -distance * 80;
    
    item.classList.toggle("active", offset === 0);
    item.style.opacity = String(1 - distance * 0.18);
    item.style.pointerEvents = "auto";
    item.style.zIndex = String(100-distance);
    item.style.transform = `translate(-50%, -50%) translateX(${x}px) translateZ(${z}px) rotateY(${rotation}deg) scale(${scale})`;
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

function shuffle() {
  index = Math.floor(Math.random() * videoFiles.length);
  playVideo();
}

document.getElementById("pickFolder").addEventListener("click", chooseFolder);
videoPlayer.addEventListener("ended", next);
