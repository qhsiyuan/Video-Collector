<template>
  <div class="player-container">
    <!-- 隐藏的视频元素（只播放音频） -->
    <video
      ref="videoEl"
      style="display: none"
      @timeupdate="onTimeUpdate"
      @durationchange="onDurationChange"
      @ended="onEnded"
      @error="onError"
    ></video>

    <!-- 播放器控制栏 -->
    <div class="flex items-center justify-between text-sm">
      <!-- 当前歌曲信息 -->
      <div class="truncate w-32">
        {{ currentVideo?.customTitle || currentVideo?.title || '未播放' }}
      </div>

      <!-- 控制按钮 -->
      <div class="flex space-x-3">
        <button @click="prev" class="text-lg hover:text-blue-400">⏮</button>
        <button @click="togglePlay" class="text-2xl hover:text-blue-400">
          {{ playing ? '⏸' : '▶' }}
        </button>
        <button @click="next" class="text-lg hover:text-blue-400">⏭</button>
      </div>

      <!-- 时间显示 -->
      <div class="text-xs">
        {{ formatTime(currentTime) }} / {{ formatTime(duration) }}
      </div>
    </div>

    <!-- 进度条 -->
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
const isPlayerReady = ref(false); // 标记播放器是否已准备好

const currentVideo = computed(() => props.playlist[props.currentIndex]);

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// 初始化/切换视频
async function initPlayer() {
  if (!currentVideo.value || !videoEl.value) return;

  isPlayerReady.value = false;
  const video = videoEl.value;

  // 清除旧状态
  video.pause();
  video.src = '';
  video.load();

  try {
    // 获取播放地址
    const info = await browser.runtime.sendMessage({
      type: 'fetch-video-info',
      data: { bvid: currentVideo.value.bvId }
    });

    if (!info.playUrl) throw new Error('无法获取播放地址');

    video.src = info.playUrl;
    video.load();

    // 等待元数据加载完成
    const onCanPlay = () => {
      video.removeEventListener('canplay', onCanPlay);
      isPlayerReady.value = true;
      if (props.playing) {
        video.play().catch(e => console.error('播放失败:', e));
      }
    };
    video.addEventListener('canplay', onCanPlay);

    // 错误处理
    video.onerror = () => {
      console.error('视频加载错误:', video.error);
      isPlayerReady.value = true; // 避免卡死
    };
  } catch (err) {
    console.error('初始化播放器失败:', err);
    isPlayerReady.value = true; // 出错也要标记为就绪，避免卡死
  }
}

// 监听当前索引变化
watch(() => props.currentIndex, () => {
  currentTime.value = 0;
  duration.value = 0;
  progressPercent.value = 0;
  initPlayer();
});

// 监听播放状态变化
watch(() => props.playing, (val) => {
  if (!videoEl.value || !isPlayerReady.value) return;
  if (val) {
    videoEl.value.play().catch(e => console.error('播放失败:', e));
  } else {
    videoEl.value.pause();
  }
});

// 时间更新
function onTimeUpdate() {
  if (!videoEl.value) return;
  currentTime.value = videoEl.value.currentTime;
  progressPercent.value = (currentTime.value / duration.value) * 100 || 0;
}

// 时长更新
function onDurationChange() {
  if (!videoEl.value) return;
  duration.value = videoEl.value.duration;
}

// 播放结束
function onEnded() {
  emit('next');
}

// 错误处理
function onError(e: Event) {
  console.error('视频播放错误:', (e.target as HTMLVideoElement).error);
}

// 播放/暂停切换
function togglePlay() {
  emit('update:playing', !props.playing);
}

// 上一首
function prev() {
  emit('prev');
}

// 下一首
function next() {
  emit('next');
}

// 点击进度条跳转
function seek(e: MouseEvent) {
  if (!progressBar.value || !videoEl.value || !duration.value) return;
  const rect = progressBar.value.getBoundingClientRect();
  const clickX = e.clientX - rect.left;
  const percent = Math.max(0, Math.min(1, clickX / rect.width));
  videoEl.value.currentTime = duration.value * percent;
}

// 组件卸载时清理
onUnmounted(() => {
  if (videoEl.value) {
    videoEl.value.pause();
    videoEl.value.src = '';
    videoEl.value.load();
  }
});
</script>