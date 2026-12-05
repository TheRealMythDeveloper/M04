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

function renderPlaylist() {
  playlist.innerHTML = "";

  videoFiles.forEach((file, i) => {
    const li = document.createElement("li");

    li.textContent = file.name;

    li.onclick = () => {
      index = i;
      playVideo();
    };

    playlist.appendChild(li);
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
