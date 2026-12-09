// 内嵌默认配置：双击 index.html（file://）时 fetch 会被浏览器拦截，用它兜底
const DEFAULT_CONFIG = {
  startHint: "准备好了吗？点击开始收下这份惊喜 😊",
  startButtonLabel: "准备好了，我们开始吧！",
  greeting: "你好啊",
  name: "XX",
  greetingText: "很庆幸能在最美丽的年华遇见最美丽的你",
  wishText: "朱颜长似，头上花枝，岁岁年年。愿君青丝不老，岁岁皆欢。",
  imagePath: "img/avatar-placeholder.svg",
  text1: "今天是你的生日啊!!! :D",
  textInChatBox: "非常非常非常诚挚的祝你生日快乐！！！很多很多的快乐……",
  sendButtonLabel: "发送",
  text2: "我想给你一个惊喜",
  text3: "我认真的想了很久",
  text4: "我认识到，我想要做一些",
  smiley: ":)",
  bigTextPart1: "所",
  bigTextPart2: "以",
  wishHeading: "生日快乐啊!",
  outroText: "我希望你喜欢这个小小的惊喜!",
  replayText: "如果你喜欢的话，可以再看一次哦!或者……",
  outroSmiley: ":)",
  music: "",
  fonts: [],
  slides: [],
  slideDuration: 2.5
};

let audioUrl = "";
let audio = null;
let isPlaying = false;
let timeline = null;
let slideDuration = 2.5;

// 把配置写进页面：靠 data-node-name 属性做映射
function applyConfig(data) {
  const config = Object.assign({}, DEFAULT_CONFIG, data);
  slideDuration = Number(config.slideDuration) || 2.5;

  Object.keys(config).forEach(function (key) {
    const value = config[key];
    if (value === "" || value === null || value === undefined) return;

    const el = document.querySelector('[data-node-name*="' + key + '"]');

    if (key === "imagePath") {
      if (el) el.setAttribute("src", value);
    } else if (key === "fonts") {
      if (!Array.isArray(value)) return;
      value.forEach(function (font) {
        if (!font.path) return;
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = font.path;
        document.head.appendChild(link);
        document.body.style.fontFamily = font.name + ', "STKaiti", "楷体", serif';
      });
    } else if (key === "music") {
      audioUrl = value;
      if (value) {
        audio = new Audio();
        audio.loop = true;
        audio.preload = "none";
        audio.addEventListener("error", function () {
          audio = null;
          console.info("音乐文件加载失败，页面将静音播放动画");
        });
        // 网络抖动导致缓冲断流后，恢复时自动续播，避免一直静默
        audio.addEventListener("canplay", function () {
          if (isPlaying && audio.paused) {
            const p = audio.play();
            if (p && p.catch) p.catch(function () {});
          }
        });
        // 不在这里设 src，避免 12MB 音乐在开场页阶段就开始下载
      }
    } else if (key === "slides") {
      buildSlides(value);
    } else {
      if (el) el.innerText = value;
    }
  });
}

// 根据配置动态生成照片放映页
function buildSlides(slides) {
  const box = document.getElementById("slideshow");
  if (!box) return;
  box.innerHTML = "";

  if (!Array.isArray(slides) || slides.length === 0) {
    slides = [{ src: "img/photo-placeholder.svg", caption: "" }];
  }

  slides.forEach(function (item) {
    const page = document.createElement("div");
    page.className = "slide";

    const img = document.createElement("img");
    img.src = item.src || item.image || "img/photo-placeholder.svg";
    img.alt = item.caption || "照片";
    page.appendChild(img);

    if (item.caption) {
      const cap = document.createElement("p");
      cap.className = "slide-caption";
      cap.textContent = item.caption;
      page.appendChild(cap);
    }

    box.appendChild(page);
  });
}

// 配置就绪后提前开始缓冲音乐，利用用户看开场页的时间下载，避免点"开始"时边下边播
function prepareAudio() {
  if (!audio || audio.src) return;
  audio.src = audioUrl;
  audio.load();
}

// 启动按钮只绑定一次
function bindStart() {
  const btn = document.getElementById("startButton");
  if (!btn || btn.dataset.bound) return;
  btn.dataset.bound = "1";

  btn.addEventListener("click", function () {
    document.querySelector(".startSign").style.display = "none";
    animationTimeline();
    if (audio) togglePlay(true);
    if (typeof startFireworks === "function") startFireworks();
  });
}

// 配置双通道：优先 script/config.js（file:// 可用），其次 customize.json（服务器可用）
async function init() {
  let custom = window.CUSTOM_CONFIG || {};

  if (!custom || Object.keys(custom).length === 0) {
    try {
      const res = await fetch("customize.json", { cache: "no-store" });
      if (res.ok) custom = await res.json();
    } catch (e) {
      console.info("本地模式：使用内嵌默认配置");
    }
  }

  applyConfig(custom);
  bindStart();
  prepareAudio(); // 开场页停留期间提前缓冲音乐
}

const animationTimeline = () => {
  const textBoxChars = document.getElementsByClassName("hbd-chatbox")[0];
  const hbd = document.getElementsByClassName("wish-hbd")[0];

  textBoxChars.innerHTML = `<span>${textBoxChars.innerHTML
    .split("")
    .join("</span><span>")}</span>`;

  hbd.innerHTML = `<span>${hbd.innerHTML
    .split("")
    .join("</span><span>")}</span>`;

  const ideaTextTrans = { opacity: 0, y: -20, rotationX: 5, skewX: "15deg" };
  const ideaTextTransLeave = { opacity: 0, y: 20, rotationY: 5, skewX: "-15deg" };

  const tl = new TimelineMax();
  timeline = tl;

  tl
    .to(".container", 0.1, { visibility: "visible" })
    .from(".one", 0.7, { opacity: 0, y: 10 })
    .from(".two", 0.4, { opacity: 0, y: 10 })
    .to(".one", 0.7, { opacity: 0, y: 10 }, "+=2.5")
    .to(".two", 0.7, { opacity: 0, y: 10 }, "-=1")
    .from(".three", 0.7, { opacity: 0, y: 10 })
    .to(".three", 0.7, { opacity: 0, y: 10 }, "+=2")
    .from(".four", 0.7, { scale: 0.2, opacity: 0 })
    .from(".fake-btn", 0.3, { scale: 0.2, opacity: 0 })
    .staggerTo(".hbd-chatbox span", 0.5, { visibility: "visible" }, 0.05)
    .to(".fake-btn", 0.1, { backgroundColor: "#8FE3B6" })
    .to(".four", 0.5, { scale: 0.2, opacity: 0, y: -150 }, "+=0.7")
    .from(".idea-1", 0.7, ideaTextTrans)
    .to(".idea-1", 0.7, ideaTextTransLeave, "+=1.5")
    .from(".idea-2", 0.7, ideaTextTrans)
    .to(".idea-2", 0.7, ideaTextTransLeave, "+=1.5")
    .from(".idea-3", 0.7, ideaTextTrans)
    .to(".idea-3", 0.7, ideaTextTransLeave, "+=1.5")
    .from(".idea-5", 0.7, {
      rotationX: 15, rotationZ: -10, skewY: "-5deg", y: 50, z: 10, opacity: 0
    }, "+=0.5")
    .to(".idea-5 .smiley", 0.7, { rotation: 90, x: 8 }, "+=0.4")
    .to(".idea-5", 0.7, { scale: 0.2, opacity: 0 }, "+=2")
    .staggerFrom(".idea-6 span", 0.8, {
      scale: 3, opacity: 0, rotation: 15, ease: Expo.easeOut
    }, 0.2)
    .staggerTo(".idea-6 span", 0.8, {
      scale: 3, opacity: 0, rotation: -15, ease: Expo.easeOut
    }, 0.2, "+=1")
    .call(function () { if (typeof startAutoFireworks === "function") startAutoFireworks(); })
    .staggerFromTo(".baloons img", 2.5,
      { opacity: 0.9, y: 1400 },
      { opacity: 1, y: -1000 }, 0.2)
    .from(".lydia-dp", 0.5, {
      scale: 3.5, opacity: 0, x: 25, y: -25, rotationZ: -45
    }, "-=2")
    .from(".hat", 0.5, { x: -100, y: 350, rotation: -180, opacity: 0 })
    .staggerFrom(".wish-hbd span", 0.7, {
      opacity: 0, y: -50, rotation: 150, skewX: "30deg",
      ease: Elastic.easeOut.config(1, 0.5)
    }, 0.1)
    .staggerFromTo(".wish-hbd span", 0.7,
      { scale: 1.4, rotationY: 150 },
      { scale: 1, rotationY: 0, color: "#ff69b4", ease: Expo.easeOut }, 0.1, "party")
    .from(".wish h5", 0.5, { opacity: 0, y: 10, skewX: "-15deg" }, "party")
    .staggerTo(".eight svg", 1.5, {
      visibility: "visible", opacity: 0, scale: 80, repeat: 3, repeatDelay: 1.4
    }, 0.3)
    .call(function () { if (typeof stopAutoFireworks === "function") stopAutoFireworks(); })
    .to(".six", 0.5, { opacity: 0, y: 30, zIndex: "-1" });

  const slides = document.querySelectorAll(".slideshow .slide");
  if (slides.length > 0) {
    tl.set(".slideshow", { visibility: "visible" });
    slides.forEach(function (page) {
      tl.fromTo(page, 0.7,
        { opacity: 0, scale: 0.88, rotationY: -12 },
        { opacity: 1, scale: 1, rotationY: 0, ease: Power2.easeOut })
        .to(page, 0.7, { opacity: 0, scale: 1.08, rotationY: 12 }, "+=" + slideDuration);
    });
    tl.set(".slideshow", { visibility: "hidden" });
  }

  tl
    .staggerFrom(".nine p", 1, ideaTextTrans, 1.2)
    .to(".last-smile", 0.5, { rotation: 90 }, "+=1");

  const replayBtn = document.getElementById("replay");
  replayBtn.addEventListener("click", function () {
    tl.restart();
    if (audio && !isPlaying) togglePlay(true);
  });
};

function togglePlay(play) {
  if (!audio) return;
  isPlaying = play;
  if (play) {
    if (!audio.src) prepareAudio(); // 兜底：若预加载没跑，这里再补上
    const p = audio.play();
    if (p && p.catch) p.catch(function () {});
  } else {
    audio.pause();
  }
  playPauseButton.classList.toggle("playing", play);
}

init();

// 机器人验证：答对才进入开场
(function setupVerify() {
  const gate = document.getElementById("verifyGate");
  const input = document.getElementById("verifyInput");
  const btn = document.getElementById("verifyBtn");
  const err = document.getElementById("verifyError");
  if (!gate || !input || !btn) return;

  function passed() {
    // 去掉所有空白字符再判断，兼容手机输入法可能带入的空格/全角符号
    const v = input.value.replace(/[\s\u3000]/g, "");
    if (v.indexOf("留不住") === -1) return false;
    gate.style.display = "none";
    document.querySelector(".startSign").style.display = "flex";
    err.textContent = "";
    return true;
  }

  function check() {
    if (passed()) return;
    err.textContent = "答案错误";
    input.value = "";
    input.focus();
  }

  let lastTouch = 0;
  // 手机：输入框聚焦时第一次点按钮可能只收键盘、吞掉 click，用 touchend 兜底
  btn.addEventListener("touchend", function (e) {
    lastTouch = Date.now();
    e.preventDefault();
    input.blur();
    check();
  }, { passive: false });
  btn.addEventListener("click", function () {
    if (Date.now() - lastTouch < 800) return; // 触摸已处理，避免重复
    input.blur();
    check();
  });
  input.addEventListener("keydown", function (e) {
    const k = (e.key || "").toLowerCase();
    if (e.keyCode === 13 || k === "enter" || k === "go" || k === "done" || k === "search") {
      e.preventDefault();
      input.blur();
      check();
    }
  });
})();

const playPauseButton = document.getElementById("playPauseButton");
playPauseButton.addEventListener("click", function () {
  if (audio) togglePlay(!isPlaying);
});
