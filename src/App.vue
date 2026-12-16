<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import HeroDecorations from "./components/HeroDecorations.vue";
import {
  createCharacterAnimation,
  getCharInfo,
  type CharacterAnimator,
  type CharInfo,
} from "hanzi-spec";

type DrawingMode = "animation" | "step";

const quickWords = ["永", "爱", "春", "学", "龙"];
const exampleCode = `import { getCharInfo } from 'hanzi-spec';

// 查询拼音、笔画、笔顺与部首
const info = await getCharInfo('永');
info.pinyin;      // ['yǒng']
info.strokeCount; // 5
info.radical;     // '丶'`;

const inputValue = ref("永");
const currentCharacter = ref("永");
const characterInfo = ref<CharInfo | null>(null);
const currentCharacterWords = computed(
  () =>
    characterInfo.value?.words
      .filter((word) => Array.from(word).length === 2)
      .slice(0, 4) ?? []
);
const activeStrokeIndex = ref(-1);
const errorMessage = ref("");
const copyLabel = ref("复制");
const inputElement = ref<HTMLInputElement>();
const writingCanvas = ref<HTMLDivElement>();

let drawInstance: CharacterAnimator | undefined;
let drawingMode: DrawingMode = "animation";
let currentStep = 0;
let renderRequestId = 0;
let drawRequestId = 0;
const animationTimers = new Set<number>();

function clearAnimationTimers() {
  animationTimers.forEach((timer) => window.clearTimeout(timer));
  animationTimers.clear();
}

function scheduleStrokeVisibility(animator: CharacterAnimator) {
  const paths = Array.from(
    animator.svg.querySelectorAll<SVGPathElement>("[data-stroke-index]")
  );

  paths.forEach((path, index) => {
    path.style.visibility = "hidden";
    const animation = path.getAnimations()[0];
    const delay = Number(animation?.effect?.getTiming().delay ?? 0);
    const timer = window.setTimeout(() => {
      path.style.visibility = "visible";
      activeStrokeIndex.value = index;
      animationTimers.delete(timer);
    }, delay);
    animationTimers.add(timer);
  });
}

async function drawCharacter(mode: DrawingMode = "animation") {
  const info = characterInfo.value;
  const container = writingCanvas.value;
  if (!info || !container) return;

  const requestId = ++drawRequestId;
  drawingMode = mode;
  currentStep = 0;
  activeStrokeIndex.value = -1;
  clearAnimationTimers();
  drawInstance?.destroy();
  container.innerHTML = "";

  if (info.strokes.length === 0) {
    container.textContent = "暂无笔顺数据";
    return;
  }

  const animator = await createCharacterAnimation(
    container,
    currentCharacter.value,
    {
      width: 200,
      height: 200,
      showOutline: true,
      strokeColor: "#263c35",
      outlineColor: "#dedbd2",
      // padding: 12,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 180,
    }
  );

  if (requestId !== drawRequestId) {
    animator.destroy();
    return;
  }

  drawInstance = animator;
  if (mode === "animation") {
    void animator.animateCharacter();
    scheduleStrokeVisibility(animator);
  } else {
    showNextStroke();
  }
}

function showNextStroke() {
  const info = characterInfo.value;
  if (!drawInstance || !info) return;

  if (currentStep >= info.strokeCount) {
    drawInstance.svg.querySelectorAll("[data-stroke-index]").forEach((path) => {
      path.getAnimations().forEach((animation) => animation.cancel());
      (path as SVGPathElement).style.visibility = "hidden";
    });
    drawInstance.hideCharacter();
    currentStep = 0;
  }

  if (currentStep === 0) {
    drawInstance.hideCharacter();
    drawInstance.svg
      .querySelectorAll<SVGPathElement>("[data-stroke-index]")
      .forEach((path) => {
        path.style.visibility = "hidden";
      });
  }
  const path = drawInstance.svg.querySelector<SVGPathElement>(
    `[data-stroke-index="${currentStep}"]`
  );
  if (!path) return;

  activeStrokeIndex.value = currentStep;
  path.style.visibility = "visible";
  const length = Number.parseFloat(path.style.strokeDasharray) || 1;
  path.animate(
    [{ strokeDashoffset: String(length) }, { strokeDashoffset: "0" }],
    {
      duration: Math.max(100, length),
      easing: "linear",
      fill: "forwards",
    }
  );
  currentStep += 1;
}

async function renderCharacter(character: string) {
  const requestId = ++renderRequestId;
  try {
    const info = await getCharInfo(character);
    if (requestId !== renderRequestId) return;

    if (!info) {
      errorMessage.value = "词库中暂未收录这个字，请换一个常用汉字试试。";
      return;
    }

    currentCharacter.value = character;
    characterInfo.value = info;
    inputValue.value = character;
    errorMessage.value = "";
    await nextTick();
    await drawCharacter();
  } catch (error) {
    if (requestId !== renderRequestId) return;
    errorMessage.value =
      error instanceof Error ? error.message : "查询失败，请稍后重试。";
  }
}

async function searchCharacter() {
  const character = inputValue.value.trim();
  if (!/^\p{Script=Han}$/u.test(character)) {
    errorMessage.value = "请输入一个汉字，开始你的探索。";
    inputElement.value?.focus();
    return;
  }
  await renderCharacter(character);
}

function handleInput() {
  errorMessage.value = "";
  const characters = Array.from(inputValue.value);
  if (characters.length > 1) inputValue.value = characters.at(-1) ?? "";
}

function handleStep() {
  if (drawingMode !== "step") {
    void drawCharacter("step");
  } else {
    showNextStroke();
  }
}

function speakCharacter() {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(currentCharacter.value);
  utterance.lang = "zh-CN";
  utterance.rate = 0.75;
  window.speechSynthesis.speak(utterance);
}

async function copyCode() {
  await navigator.clipboard.writeText(exampleCode);
  copyLabel.value = "已复制";
  window.setTimeout(() => {
    copyLabel.value = "复制";
  }, 1600);
}

onMounted(() => renderCharacter("永"));
onBeforeUnmount(() => {
  clearAnimationTimers();
  drawInstance?.destroy();
  window.speechSynthesis?.cancel();
});
</script>

<template>
  <header class="site-header">
    <div class="site-header__inner">
      <a class="brand" href="/hanzi-spec-demo/" aria-label="字习首页">
        <span class="brand-mark"></span>
        <span class="brand-name">字习<span class="brand-dot">.</span></span>
        <span class="brand-divider"></span>
        <span class="brand-description">汉字研习室</span>
      </a>
      <nav class="header-nav" aria-label="主导航">
        <a class="nav-link active" href="#explorer">汉字探索</a>
        <a class="nav-link" href="#guide">接入指南</a>
        <a
          class="github-link"
          href="https://www.npmjs.com/package/hanzi-spec"
          target="_blank"
          rel="noreferrer"
        >
          hanzi-spec
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 17 17 7M7 7h10v10" />
          </svg>
        </a>
      </nav>
    </div>
  </header>

  <main>
    <section class="hero" aria-labelledby="page-title">
      <div class="eyebrow">点横竖撇捺勾，书尽华夏千秋</div>
      <h1 id="page-title">一笔一画，<em>落墨生花。</em></h1>
      <HeroDecorations />

      <p>查询拼音、笔画与部首，跟随笔顺动画，感受汉字的结构之美。</p>
    </section>

    <section id="explorer" class="search-section" aria-label="汉字查询">
      <form class="search-form" @submit.prevent="searchCharacter">
        <span class="search-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
        </span>
        <label class="sr-only" for="character-input">输入一个汉字</label>
        <input
          id="character-input"
          ref="inputElement"
          v-model="inputValue"
          name="character"
          maxlength="1"
          autocomplete="off"
          placeholder="输入一个汉字，如「永」"
          aria-describedby="search-hint"
          @input="handleInput"
        />
        <span class="input-divider"></span>
        <!-- <span class="input-label">汉字</span> -->
        <button type="submit" class="search-button">
          开始探索 <span>→</span>
        </button>
      </form>
      <div class="search-meta">
        <span id="search-hint">试试这些字</span>
        <div class="quick-words" aria-label="常用查询示例">
          <button
            v-for="word in quickWords"
            :key="word"
            type="button"
            class="word-chip"
            :class="{ selected: word === currentCharacter }"
            @click="renderCharacter(word)"
          >
            {{ word }}
          </button>
        </div>
        <span class="local-badge"><i></i> 本地词库 · 即时查询</span>
      </div>
      <p v-show="errorMessage" class="error-message" role="alert">
        {{ errorMessage }}
      </p>
    </section>

    <section v-if="characterInfo" class="workspace" aria-label="汉字详情">
      <article class="character-card">
        <div class="card-heading">
          <div>
            <span class="section-number"><span>01</span></span>
            <h2>识墨知微</h2>
          </div>
          <span class="subtle-label">CHARACTER</span>
        </div>
        <div class="character-content">
          <div class="character-stage">
            <div class="practice-grid" aria-hidden="true">
              <span></span><span></span>
            </div>
            <span class="corner corner-tl"></span
            ><span class="corner corner-tr"></span>
            <span class="corner corner-bl"></span
            ><span class="corner corner-br"></span>
            <span class="display-character">{{ currentCharacter }}</span>
          </div>
          <div class="character-summary">
            <span class="summary-caption">今日一字</span>
            <div class="pinyin">
              {{ characterInfo.pinyin[0] || "—" }}
            </div>
            <p class="summary-caption">组词：</p>
            <div class="character-note">
              <span
                v-for="word in currentCharacterWords"
                :key="word"
                class="character-word"
              >
                {{ word }}
              </span>
              <span v-if="currentCharacterWords.length === 0">
                暂无相关组词
              </span>
            </div>
            <!-- <button
              class="speak-button"
              type="button"
              aria-label="朗读当前汉字"
              @click="speakCharacter"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M11 5 6 9H3v6h3l5 4V5ZM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"
                />
              </svg>
              听读音
            </button> -->
          </div>
        </div>
        <dl class="character-facts">
          <div>
            <dt>拼音</dt>
            <dd id="fact-pinyin">
              {{ characterInfo.pinyin.join(" / ") || "—" }}
            </dd>
          </div>
          <div>
            <dt>笔画</dt>
            <dd>{{ characterInfo.strokeCount }}<small> 画</small></dd>
          </div>
          <div>
            <dt>部首</dt>
            <dd>{{ characterInfo.radical || "—" }}</dd>
          </div>
          <div>
            <dt>结构</dt>
            <dd>{{ characterInfo.structure || "—" }}</dd>
          </div>
        </dl>
      </article>

      <article class="stroke-card">
        <div class="card-heading">
          <div>
            <span class="section-number"><span>02</span></span>
            <h2>循序临墨</h2>
          </div>
          <span class="subtle-label">STROKE ORDER</span>
        </div>
        <div class="stroke-content">
          <div class="writing-area">
            <div
              ref="writingCanvas"
              class="writing-canvas"
              aria-label="汉字笔顺动画"
            ></div>
            <div class="writing-controls">
              <button
                class="control-button primary-control"
                type="button"
                @click="drawCharacter()"
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7" />
                </svg>
                播放笔顺
              </button>
              <button class="control-button" type="button" @click="handleStep">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m9 6 9 6-9 6V6Z" />
                </svg>
                逐笔演示
              </button>
            </div>
          </div>
          <div class="stroke-details">
            <div class="stroke-details-heading">
              <span>笔顺分解</span
              ><span>共 {{ characterInfo.strokeCount }} 画</span>
            </div>
            <ol class="stroke-list" aria-label="汉字笔顺序号">
              <li
                v-for="(stroke, index) in characterInfo.strokes"
                :key="index"
                :class="{ active: activeStrokeIndex === index }"
                :aria-current="activeStrokeIndex === index ? 'step' : undefined"
              >
                <span class="stroke-index">{{
                  String(index + 1).padStart(2, "0")
                }}</span>
                <span>第 {{ index + 1 }} 画</span>
                <svg
                  class="stroke-preview"
                  viewBox="0 0 1024 1024"
                  aria-hidden="true"
                >
                  <g transform="scale(1, -1) translate(0, -900)">
                    <path :d="stroke" />
                  </g>
                </svg>
              </li>
            </ol>
            <p class="stroke-tip">
              <span>小提示</span> 遵循笔顺书写，让汉字更端正。
            </p>
          </div>
        </div>
      </article>
    </section>

    <section id="guide" class="guide-section" aria-labelledby="guide-title">
      <div class="guide-copy">
        <div class="eyebrow light"><span></span> 简单而强大</div>
        <h2 id="guide-title">三行代码，<br />开启汉字之旅。</h2>
        <p>
          本示例基于
          <strong>hanzi-spec</strong>
          构建，提供拼音、笔顺、部首、结构与书写动画等能力。
        </p>
        <a
          href="https://www.npmjs.com/package/hanzi-spec"
          target="_blank"
          rel="noreferrer"
          >查看包说明 <span>↗</span></a
        >
      </div>
      <div class="code-window">
        <div class="code-toolbar">
          <div class="window-dots"><i></i><i></i><i></i></div>
          <span>main.ts</span>
          <button type="button" aria-label="复制示例代码" @click="copyCode">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="8" y="8" width="11" height="11" rx="2" />
              <path
                d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"
              />
            </svg>
            <span>{{ copyLabel }}</span>
          </button>
        </div>
        <pre><code><span class="code-purple">import</span> { getCharInfo } <span class="code-purple">from</span> <span class="code-green">'hanzi-spec'</span>;

<span class="code-comment">// 查询拼音、笔画、笔顺与部首</span>
<span class="code-purple">const</span> info = <span class="code-purple">await</span> <span class="code-blue">getCharInfo</span>(<span class="code-green">'永'</span>);
info.<span class="code-blue">pinyin</span>;      <span class="code-comment">// ['yǒng']</span>
info.<span class="code-blue">strokeCount</span>; <span class="code-comment">// 5</span>
info.<span class="code-blue">radical</span>;     <span class="code-comment">// '丶'</span></code></pre>
        <div class="code-footer">
          <span><i></i> 运行环境：浏览器 / Node.js</span
          ><a
            href="https://www.npmjs.com/package/hanzi-spec"
            target="_blank"
            rel="noreferrer"
            >npm i hanzi-spec</a
          >
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <span><span class="footer-mark">字</span> 让每一个汉字，都清晰可读。</span>
    <span
      >Built with
      <a
        href="https://www.npmjs.com/package/hanzi-spec"
        target="_blank"
        rel="noreferrer"
        >hanzi-spec</a
      >
      · 汉字工具库</span
    >
  </footer>
</template>
