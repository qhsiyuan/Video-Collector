<template>
  <div class="player-container">
    <video
      ref="videoEl"
      style="display: none"
      @timeupdate="onTimeUpdate"
      @durationchange="onDurationChange"
      @ended="onEnded"
      @error="onError"
      @loadedmetadata="onLoadedMetadata"
    ></video>

    <div class="flex items-center justify-between text-sm">
      <div class="truncate w-32">
        {{ currentVideo?.customTitle || currentVideo?.title || '未播放' }}
      </div>
      <div class="flex space-x-3">
        <button @click="prev" class="text-lg hover:text-blue-400">⏮</button>
        <button @click="togglePlay" class="text-2xl hover:text-blue-400">
          {{ playing ? '⏸' : '▶' }}
        </button>
        <button @click="next" class="text-lg hover:text-blue-400">⏭</button>
      </div>
      <div class="text-xs">
        {{ formatTime(currentTime) }} / {{ formatTime(duration) }}
      </div>
    </div>

    <div
      class="mt-1 h-1 bg-gray-600 rounded-full cursor-pointer"
      @click="seek"
      ref="progressBar"
    >
      <div
        class="h-full bg-blue-500 rounded-full"
        :style="{ width: progressPercent + '%' }"
      ></div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed } from 'vue';
import type { Video } from '@/db/database';

const props = defineProps<{
  playlist: Video[];
  currentIndex: number;
  playing: boolean;
  playMode: 'order' | 'random' | 'loop';
}>();

const emit = defineEmits<{
  (e: 'update:playing', value: boolean): void;
  (e: 'update:currentIndex', value: number): void;
  (e: 'next'): void;
  (e: 'prev'): void;
}>();

const videoEl = ref<HTMLVideoElement>();
const progressBar = ref<HTMLDivElement>();
const currentTime = ref(0);
const duration = ref(0);
const progressPercent = ref(0);
const isPlayerReady = ref(false);
const retryCount = ref(0);
const maxRetries = 3;

let metadataTimer: number | undefined;
let retryTimer: number | undefined;
let isSwitching = false;

const currentVideo = computed(() => props.playlist[props.currentIndex]);

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function clearTimers() {
  if (metadataTimer) window.clearTimeout(metadataTimer);
  if (retryTimer) window.clearTimeout(retryTimer);
  metadataTimer = undefined;
  retryTimer = undefined;
}

async function initPlayer(attempt = 0) {
  if (!currentVideo.value || !videoEl.value || isSwitching) return;
  isSwitching = true;
  clearTimers();

  const video = videoEl.value;
  isPlayerReady.value = false;
  retryCount.value = attempt;

  console.log(`[Player] 初始化视频: ${currentVideo.value.title}, 尝试 ${attempt+1}/${maxRetries+1}`);

  video.pause();
  video.src = '';
  video.load();

  try {
    const info = await browser.runtime.sendMessage({
      type: 'fetch-video-info',
      data: { bvid: currentVideo.value.bvId }
    });

    if (info.error) {
      if (info.error.includes('412') && attempt < maxRetries) {
        throw new Error('HTTP error 412');
      } else {
        throw new Error(info.error);
      }
    }

    if (!info.playUrl) throw new Error('无法获取播放地址');

    video.src = info.playUrl;
    console.log('[Player] src 已设置:', info.playUrl.substring(0, 100));
    video.load();

    metadataTimer = window.setTimeout(() => {
      if (!isPlayerReady.value) {
        console.warn('[Player] 元数据加载超时，强制就绪');
        duration.value = video.duration || 0;
        isPlayerReady.value = true;
        if (props.playing) {
          video.play().catch(e => console.error('播放失败:', e));
        }
        isSwitching = false;
      }
    }, 5000);

  } catch (err: any) {
    console.error('[Player] 初始化失败:', err);
    const isRetryable = err.message?.includes('412') || err.message?.includes('network') || err.message?.includes('timeout');
    if (attempt < maxRetries && isRetryable) {
      const delay = 1000 * (attempt + 1);
      console.log(`[Player] 等待 ${delay}ms 后重试...`);
      retryTimer = window.setTimeout(() => {
        isSwitching = false;
        initPlayer(attempt + 1);
      }, delay);
    } else {
      isPlayerReady.value = true;
      isSwitching = false;
    }
  }
}

function onLoadedMetadata() {
  console.log('[Player] loadedmetadata');
  if (!videoEl.value) return;
  duration.value = videoEl.value.duration;
  isPlayerReady.value = true;
  clearTimers();
  if (props.playing) {
    videoEl.value.play().catch(e => console.error('播放失败:', e));
  }
  isSwitching = false;
}

function onError(e: Event) {
  const video = e.target as HTMLVideoElement;
  console.error('[Player] 视频错误:', video.error);
  if (!video.src) {
    isSwitching = false;
    return;
  }
  if (video.error?.code === MediaError.MEDIA_ERR_NETWORK) {
    if (retryCount.value < maxRetries) {
      retryCount.value++;
      console.log(`[Player] 网络错误重试 ${retryCount.value}/${maxRetries}`);
      isSwitching = false;
      initPlayer(retryCount.value);
    } else {
      isPlayerReady.value = true;
      isSwitching = false;
    }
  } else if (video.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
    isPlayerReady.value = true;
    isSwitching = false;
  } else {
    isPlayerReady.value = true;
    isSwitching = false;
  }
}

function onDurationChange() {
  if (!videoEl.value) return;
  duration.value = videoEl.value.duration;
}

function onTimeUpdate() {
  if (!videoEl.value) return;
  currentTime.value = videoEl.value.currentTime;
  progressPercent.value = (currentTime.value / duration.value) * 100 || 0;
}

function onEnded() {
  if (props.playMode === 'loop') {
    // 单曲循环：重播当前歌曲
    if (videoEl.value) {
      videoEl.value.currentTime = 0;
      videoEl.value.play().catch(e => console.error('重播失败:', e));
    }
  } else {
    // 其他模式：播放下一个
    emit('next');
  }
}

watch([() => props.currentIndex, () => props.playlist], () => {
  if (!currentVideo.value) return;
  currentTime.value = 0;
  duration.value = 0;
  progressPercent.value = 0;
  retryCount.value = 0;
  isSwitching = false;
  initPlayer();
}, { immediate: true });

watch(() => props.playing, (val) => {
  if (!videoEl.value || !isPlayerReady.value) return;
  if (val) {
    videoEl.value.play().catch(e => console.error('播放失败:', e));
  } else {
    videoEl.value.pause();
  }
});

function togglePlay() {
  emit('update:playing', !props.playing);
}

function prev() {
  emit('prev');
}

function next() {
  emit('next');
}

function seek(e: MouseEvent) {
  if (!progressBar.value || !videoEl.value || !duration.value) return;
  const rect = progressBar.value.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const percent = Math.max(0, Math.min(1, clickX / rect.width));
  videoEl.value.currentTime = duration.value * percent;
}

onUnmounted(() => {
  clearTimers();
  if (videoEl.value) {
    videoEl.value.pause();
    videoEl.value.src = '';
    videoEl.value.load();
  }
});
</script>