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

// 配置就绪信号：main.js 初始化完成（含验证按钮绑定）后放行加载页
let resolveAppReady;
const appReady = new Promise(function (resolve) { resolveAppReady = resolve; });

// 图片就绪信号：所有放映照片 load/error 完成后才放行加载页，避免照片没缓冲好就放映
let resolveImagesReady;
const imagesReady = new Promise(function (resolve) { resolveImagesReady = resolve; });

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
        // 不在这里设 src，避免 3.6MB 音乐在验证页阶段就开始下载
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
  if (!box) { if (resolveImagesReady) resolveImagesReady(); return; }
  box.innerHTML = "";

  if (!Array.isArray(slides) || slides.length === 0) {
    slides = [{ src: "img/photo-placeholder.svg", caption: "" }];
  }

  let pending = slides.length;
  let settled = false;
  function oneDone() {
    if (settled) return;
    pending -= 1;
    if (pending <= 0) {
      settled = true;
      if (resolveImagesReady) resolveImagesReady();
    }
  }

  slides.forEach(function (item) {
    const page = document.createElement("div");
    page.className = "slide";

    const img = document.createElement("img");
    img.alt = item.caption || "照片";
    // load / error 都算完成：坏图也不阻塞，避免永远卡在加载页
    img.addEventListener("load", oneDone, { once: true });
    img.addEventListener("error", oneDone, { once: true });
    img.src = item.src || item.image || "img/photo-placeholder.svg";
    // 缓存命中时可能同步完成，兜底检查
    if (img.complete) oneDone();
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

// 首次播放时才加载音乐：3.6MB 文件不能在验证阶段下载，否则手机端会被拖死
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
    runCountdown();
  });
}

// 倒计时准备页：3 → 2 → 1，数字 1 出现时开始播放音乐
function runCountdown() {
  const gate = document.getElementById("countdownGate");
  const nums = gate ? gate.querySelectorAll(".count-num") : [];
  if (!gate || nums.length < 3) {
    // 没有倒计时节点时降级为原流程
    animationTimeline();
    if (audio) togglePlay(true);
    if (typeof startFireworks === "function") startFireworks();
    return;
  }

  gate.style.display = "flex";
  // 点开始时就开始缓冲音乐，利用 3、2 的时间下载，到 1 时直接播放
  prepareAudio();

  const tl = new TimelineMax({
    onComplete: function () {
      gate.style.display = "none";
      animationTimeline();
      if (typeof startFireworks === "function") startFireworks();
    }
  });

  nums.forEach(function (num, i) {
    const isLast = i === nums.length - 1;
    const label = "num" + i;
    tl.fromTo(num, 0.45,
      { opacity: 0, scale: 2.2 },
      { opacity: 1, scale: 1, ease: Power2.easeOut }, label);
    // 数字 1（最后一个）在自己的淡入起点启动音乐
    if (isLast) {
      tl.call(function () { if (audio) togglePlay(true); }, null, label);
    }
    tl.to(num, 0.35, { opacity: 0, scale: 0.7 }, "+=0.45");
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
  if (resolveAppReady) resolveAppReady();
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

  const replayBtn = document.getElementById("replay");
  // 放映期间禁用「再看一次」：它虽透明但仍能接收点击，
  // 手机上点屏幕放烟花时容易误触导致 tl.restart() 跳回「你好啊」
  if (replayBtn) replayBtn.style.pointerEvents = "none";

  const tl = new TimelineMax({
    onComplete: function () {
      // 整段动画播完才允许点「再看一次」
      if (replayBtn) replayBtn.style.pointerEvents = "auto";
    }
  });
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

  if (replayBtn) replayBtn.addEventListener("click", function () {
    // 双保险：未播完时即使被触发也不重播
    if (replayBtn.style.pointerEvents === "none") return;
    replayBtn.style.pointerEvents = "none";  // 重播期间再次锁住，避免连环误触
    tl.restart();
    if (audio && !isPlaying) togglePlay(true);
  });
};

function togglePlay(play) {
  if (!audio) return;
  isPlaying = play;
  if (play) {
    if (!audio.src) prepareAudio(); // 兜底：若验证阶段没预加载，这里再补上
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

// 开场加载页：等配置就绪 + 音乐缓冲完成，再进入验证页
(function setupLoadingGate() {
  const loading = document.getElementById("loadingGate");
  const verify = document.getElementById("verifyGate");
  const bar = document.getElementById("loadingBar");
  const percent = document.getElementById("loadingPercent");
  const text = document.getElementById("loadingText");
  if (!loading) return;

  const MIN_MS = 1600;   // 至少完整走一遍进度，避免一闪而过
  const MAX_MS = 15000;  // 硬超时兜底：慢网络最多等 15 秒必定放行
  const start = Date.now();
  let progress = 0;
  let configReady = false;
  let audioSettled = false;   // 音乐已就绪 / 失败 / 无音乐
  let audioStarted = false;   // 是否已开始下载音乐
  let imagesSettled = false;  // 所有放映照片已加载 / 失败
  let revealed = false;
  let timer = null;

  function stage(p) {
    if (!configReady) return "正在准备一份惊喜…";
    if (audio && !audioSettled) return "正在装载背景音乐…";
    if (!imagesSettled) return "正在装载照片…";
    if (p < 100) return "快好了…";
    return "准备好了！";
  }

  function paint(p) {
    p = Math.min(100, Math.round(p));
    progress = p;
    if (bar) bar.style.width = p + "%";
    if (percent) percent.textContent = p + "%";
    if (text) text.textContent = stage(p);
  }

  // 音乐真实缓冲比例 0~1
  function bufferedRatio() {
    if (!audio || !audio.buffered || audio.buffered.length === 0) return 0;
    try {
      const end = audio.buffered.end(audio.buffered.length - 1);
      const dur = audio.duration;
      if (dur && isFinite(dur) && dur > 0) return Math.min(1, end / dur);
    } catch (e) {}
    return 0;
  }

  // 配置就绪后，在加载页阶段就开始下载音乐并监听就绪
  function beginAudio() {
    audioStarted = true;
    if (!audio) { audioSettled = true; return; }  // 无音乐配置，直接算就绪
    let settled = false;
    function settle() { if (settled) return; settled = true; audioSettled = true; }
    // 只认真正缓冲完成：canplay / readyState>=3 只够播几帧，会导致没加载好就放行
    audio.addEventListener("canplaythrough", settle);  // 浏览器判断可完整播放
    audio.addEventListener("error", settle);           // 失败也放行（静音不卡住）
    audio.addEventListener("progress", function () {
      if (bufferedRatio() >= 0.95) settle();           // 真实缓冲到 95% 才算就绪
    });
    if (audio.readyState >= 4) settle();  // HAVE_ENOUGH_DATA：缓存命中时直接就绪
    prepareAudio();  // 设置 src 并开始下载
  }

  timer = setInterval(function () {
    if (configReady && !audioStarted) beginAudio();

    let ceiling;
    if (audioSettled && imagesSettled) {
      ceiling = 100;
    } else if (audio && !audioSettled) {
      // 音乐还没缓冲好：30% 起步，按真实缓冲映射到 30~90%
      ceiling = 30 + bufferedRatio() * 60;
    } else if (!imagesSettled) {
      ceiling = 92;  // 音乐好了，照片还在加载，逼近 92% 等照片
    } else {
      ceiling = 25;  // 配置未就绪时慢慢逼近
    }
    const step = (audioSettled && imagesSettled) ? 9 : (Math.random() * 2 + 1);
    paint(Math.min(ceiling, progress + step));

    if (audioSettled && imagesSettled && progress >= 100) {
      clearInterval(timer);
      reveal();
    }
  }, 90);
  paint(0);

  function markConfigReady() {
    configReady = true;
  }

  function reveal() {
    if (revealed) return;
    revealed = true;
    clearInterval(timer);
    paint(100);
    setTimeout(function () {
      loading.classList.add("hide");
      if (verify) verify.style.display = "flex";
      setTimeout(function () {
        if (loading.parentNode) loading.parentNode.removeChild(loading);
      }, 600);
    }, 250);
  }

  function maybeRevealByTimeout() {
    const elapsed = Date.now() - start;
    // 超时兜底：音乐和照片都强制视为完成，慢网络也能进场
    if (elapsed >= MAX_MS) { audioSettled = true; imagesSettled = true; reveal(); }
  }

  // 配置就绪信号；window.load 兜底；MAX_MS 硬超时
  if (typeof imagesReady !== "undefined") {
    imagesReady.then(function () { imagesSettled = true; });
  } else {
    imagesSettled = true;
  }
  if (typeof appReady !== "undefined") appReady.then(markConfigReady);
  if (document.readyState === "complete") {
    setTimeout(markConfigReady, 100);
  } else {
    window.addEventListener("load", function () { setTimeout(markConfigReady, 100); });
  }
  const timeoutCheck = setInterval(function () {
    maybeRevealByTimeout();
    if (revealed) clearInterval(timeoutCheck);
  }, 200);
})();
