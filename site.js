"use strict";
const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const artwork = all(".panorama img");
const games = ["Wildspire", "Redline Zero", "Kage", "Orbital"];
let index = 0;
let requested = 0;

async function changeArt(direction) {
  requested = (requested + direction + games.length) % games.length;
  const next = requested;
  const img = artwork[next];
  if (!img.hasAttribute("src")) img.src = img.dataset.src;
  try {
    await img.decode();
  } catch {
    if (requested === next) {
      requested = index;
      announce("This artwork could not load. Check your connection and try again.");
    }
    return;
  }
  if (requested !== next) return;
  artwork[index].classList.remove("show");
  img.classList.add("show");
  $("#count").textContent = String(next + 1).padStart(2, "0");
  $("#scene").textContent = games[next];
  index = next;
}

$(".previous").onclick = () => changeArt(-1);
$(".next").onclick = () => changeArt(1);
$(".scenes").onkeydown = event => {
  if (["ArrowLeft", "ArrowRight"].includes(event.key)) {
    event.preventDefault();
    changeArt(event.key === "ArrowLeft" ? -1 : 1);
  }
};
let touch;
$(".splash").addEventListener("touchstart", e => { touch = e.touches[0]; }, {passive:true});
$(".splash").addEventListener("touchend", e => {
  if (!touch || e.touches.length) return;
  const dx = e.changedTouches[0].clientX - touch.clientX;
  const dy = e.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > Math.max(60, Math.abs(dy) * 1.6)) changeArt(dx < 0 ? 1 : -1);
  touch = null;
}, {passive:true});

const tabs = all(".views button");
const shot = $("#shot");
let selection = tabs[0];
tabs.forEach((tab, i) => {
  tab.onclick = async () => {
    selection = tab;
    const incoming = new Image();
    incoming.src = "media/" + tab.dataset.view + ".png";
    try { await incoming.decode(); }
    catch { announce("The screenshot could not load. Try again."); return; }
    if (selection !== tab) return;
    for (const p of tabs) p.setAttribute("aria-pressed", String(p === tab));
    shot.src = incoming.src;
    shot.alt = tab.dataset.alt;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && shot.animate)
      shot.animate([{opacity:.3}, {opacity:1}], {duration:260, easing:"ease-out"});
  };
  tab.onkeydown = e => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const target = tabs[(i + (e.key === "ArrowDown" ? 1 : -1) + tabs.length) % tabs.length];
    target.focus();
    target.click();
  };
});

const modal = $("#viewer");
const player = $("video");
const detail = $(".detail");
$(".watch").onclick = () => {
  detail.hidden = true;
  player.hidden = false;
  modal.showModal();
  player.currentTime = 0;
  player.play().catch(() => {});
};
$(".zoom").onclick = () => {
  player.hidden = true;
  detail.src = shot.src;
  detail.alt = shot.alt;
  detail.hidden = false;
  modal.showModal();
};
$(".close").onclick = () => modal.close();
modal.onclick = e => { if (e.target === modal) modal.close(); };
modal.onclose = () => player.pause();

let timer;
function announce(message, hold = false) {
  const box = $("#status");
  clearTimeout(timer);
  box.hidden = false;
  box.textContent = message;
  if (!hold) timer = setTimeout(() => box.hidden = true, 6500);
}

const packageName = "Voltarc-Gaming-Windows.zip";
const sha256 = "7cd6ab088357f78ce3037c9a280420b370d0ff0f3562b4c78554ddd008d497f7";
let busy = false;
async function download(event) {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const controls = all(".download");
  controls.forEach(b => b.setAttribute("aria-busy", "true"));
  try {
    const chunks = [];
    for (let i = 0; i < 3; i++) {
      announce("Downloading Voltarc… " + (i+1) + " of 3", true);
      const result = await fetch("downloads/" + packageName + ".00" + (i + 1));
      if (!result.ok) throw Error("Part unavailable");
      chunks.push(await result.arrayBuffer());
    }
    const file = new Blob(chunks, {type:"application/zip"});
    announce("Verifying the Windows package…", true);
    if (file.size !== 29359472) throw Error("Incomplete download");
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
    const hex = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
    if (hex !== sha256) throw Error("Checksum mismatch");
    const a = document.createElement("a");
    a.download = packageName;
    a.href = URL.createObjectURL(file);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 120000);
    announce("ZIP verified. Extract it and open Voltarc.exe.");
  } catch {
    announce("Couldn’t verify the ZIP. ", true);
    const a = document.createElement("a");
    a.href = "downloads/";
    a.textContent = "View manual download options";
    $("#status").append(a);
  } finally {
    busy = false;
    controls.forEach(b => b.removeAttribute("aria-busy"));
  }
}
all(".download").forEach(button => button.addEventListener("click", download));
if (location.hash === "#download") $("#start").scrollIntoView();
