<template>
  <div class="p-4 w-96">
    <h1 class="text-xl font-bold mb-4">B站音乐盒</h1>
    
    <!-- 添加视频区域 -->
    <div class="flex space-x-2 mb-4">
      <input
        v-model="bvidInput"
        type="text"
        placeholder="输入BV号 (如 BV1xx)"
        class="flex-1 px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
      />
      <button
        @click="addVideo"
        :disabled="loading"
        class="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
      >
        {{ loading ? '加载中...' : '添加' }}
      </button>
    </div>

    <!-- 错误提示 -->
    <div v-if="error" class="text-red-500 mb-2 text-sm">{{ error }}</div>

    <!-- 视频列表 -->
    <div v-if="videos.length === 0" class="text-gray-400 text-center py-4">
      暂无视频，添加一个开始吧
    </div>
    <ul class="space-y-2 max-h-96 overflow-y-auto">
      <li
        v-for="(video, index) in videos"
        :key="video.id"
        class="p-2 bg-gray-100 rounded hover:bg-gray-200 cursor-pointer transition-colors"
        :class="{ 'bg-blue-100': currentPlaylist === videos && currentIndex === index }"
        @click="playVideo(video, videos, index)"
      >
        <div class="font-medium">{{ video.customTitle || video.title }}</div>
        <div class="text-sm text-gray-600">
          {{ video.artist || '未知歌手' }} · {{ formatDuration(video.duration) }}
        </div>
      </li>
    </ul>

    <!-- 播放器组件 -->
    <div class="mt-4 p-3 bg-gray-800 text-white rounded">
      <Player
        v-model:playing="playing"
        v-model:currentIndex="currentIndex"
        :playlist="currentPlaylist"
        @next="next"
        @prev="prev"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { db, Video } from '@/db/database';
import Player from '@/components/Player.vue';

const videos = ref<Video[]>([]);
const bvidInput = ref('');
const loading = ref(false);
const error = ref('');

// 播放状态
const playing = ref(false);
const currentIndex = ref(0);
const currentPlaylist = ref<Video[]>([]); // 当前播放列表（可能是全部视频或筛选后的列表）

// 加载所有视频
async function loadVideos() {
  videos.value = await db.videos.toArray();
}

// 格式化时长（秒 -> MM:SS）
function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// 添加视频
async function addVideo() {
  const bvid = bvidInput.value.trim();
  if (!bvid) {
    error.value = '请输入BV号';
    return;
  }

  loading.value = true;
  error.value = '';

  try {
    const info = await browser.runtime.sendMessage({
      type: 'fetch-video-info',
      data: { bvid }
    });

    if (info.error) {
      throw new Error(info.error);
    }

    await db.videos.add({
      bvId: bvid,
      title: info.title,
      duration: info.duration,
      coverUrl: info.cover,
      tags: [],
      addedAt: new Date(),
      playCount: 0,
    });

    bvidInput.value = '';
    await loadVideos();
  } catch (err: any) {
    error.value = err.message || '添加失败，请检查BV号或网络';
  } finally {
    loading.value = false;
  }
}

// 播放视频
function playVideo(video: Video, playlist: Video[], index: number) {
  // 设置当前播放列表和索引
  currentPlaylist.value = playlist;
  currentIndex.value = index;
  playing.value = true;
}

// 下一首
function next() {
  if (currentIndex.value < currentPlaylist.value.length - 1) {
    currentIndex.value++;
  } else {
    // 如果是最后一首，可以循环到第一首（或停止）
    currentIndex.value = 0;
  }
}

// 上一首
function prev() {
  if (currentIndex.value > 0) {
    currentIndex.value--;
  } else {
    currentIndex.value = currentPlaylist.value.length - 1;
  }
}

onMounted(() => {
  loadVideos();
});
</script>