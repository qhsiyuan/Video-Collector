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

    <!-- 搜索框 -->
    <div class="mb-2">
      <input
        v-model="searchText"
        type="text"
        placeholder="搜索标题、歌手..."
        class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
        @input="filterVideos"
      />
    </div>

    <!-- 标签筛选栏 -->
    <div v-if="allTags.length" class="mb-2 flex flex-wrap gap-1">
      <button
        v-for="tag in allTags"
        :key="tag"
        @click="toggleTag(tag)"
        :class="['px-2 py-1 text-xs rounded transition-colors', selectedTags.includes(tag) ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300']"
      >
        {{ tag }}
      </button>
    </div>

    <!-- 视频列表 -->
    <div v-if="videos.length === 0" class="text-gray-400 text-center py-4">
      暂无视频，添加一个开始吧
    </div>
    <ul class="space-y-2 max-h-96 overflow-y-auto">
      <li
        v-for="(video, index) in videos"
        :key="video.id"
        class="p-2 bg-gray-100 rounded hover:bg-gray-200 transition-colors"
        :class="{ 'bg-blue-100': currentPlaylist === videos && currentIndex === index }"
      >
        <div class="flex items-start justify-between">
          <!-- 视频信息（点击播放） -->
          <div class="flex-1 cursor-pointer" @click="playVideo(video, videos, index)">
            <div class="font-medium">{{ video.customTitle || video.title }}</div>
            <div class="text-sm text-gray-600">
              {{ video.artist || '未知歌手' }} · {{ formatDuration(video.duration) }}
            </div>
            <!-- 显示标签 -->
            <div class="flex flex-wrap gap-1 mt-1" v-if="video.tags && video.tags.length">
              <span
                v-for="tag in video.tags"
                :key="tag"
                class="px-1.5 py-0.5 bg-gray-300 text-xs rounded"
              >
                {{ tag }}
              </span>
            </div>
          </div>
          <!-- 操作按钮组 -->
          <div class="flex space-x-1 ml-2">
            <!-- 编辑元数据按钮 -->
            <button
              @click="openMetadataEditor(video)"
              class="text-gray-500 hover:text-green-500"
              title="编辑标题/歌手"
            >
              ✏️
            </button>
            <!-- 标签编辑按钮 -->
            <button
              @click="openTagEditor(video)"
              class="text-gray-500 hover:text-blue-500"
              title="编辑标签"
            >
              🏷️
            </button>
            <!-- 删除按钮 -->
            <button
              @click="deleteVideo(video)"
              class="text-gray-500 hover:text-red-500"
              title="删除"
            >
              🗑️
            </button>
          </div>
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

    <!-- 标签编辑弹窗 -->
    <div
      v-if="editingVideo"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center"
      @click.self="editingVideo = null"
    >
      <div class="bg-white rounded-lg p-4 w-80">
        <h3 class="text-lg font-bold mb-2">编辑标签</h3>
        <div class="mb-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">输入标签（逗号分隔）</label>
          <input
            v-model="tagInput"
            type="text"
            placeholder="例如: 音乐,现场,收藏"
            class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <!-- 快速选择已有标签 -->
        <div v-if="allTags.length" class="mb-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">点击快速添加</label>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="tag in allTags"
              :key="tag"
              @click="addTagToInput(tag)"
              class="px-2 py-1 bg-gray-200 text-xs rounded hover:bg-gray-300"
            >
              {{ tag }}
            </button>
          </div>
        </div>
        <div class="flex justify-end space-x-2">
          <button
            @click="editingVideo = null"
            class="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
          >
            取消
          </button>
          <button
            @click="saveTags"
            class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            保存
          </button>
        </div>
      </div>
    </div>

    <!-- 元数据编辑弹窗 -->
    <div
      v-if="editingMetadata"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center"
      @click.self="editingMetadata = null"
    >
      <div class="bg-white rounded-lg p-4 w-80">
        <h3 class="text-lg font-bold mb-2">编辑信息</h3>
        <div class="mb-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">标题</label>
          <input
            v-model="metadataForm.customTitle"
            type="text"
            placeholder="自定义标题（留空则使用原标题）"
            class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div class="mb-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">歌手</label>
          <input
            v-model="metadataForm.artist"
            type="text"
            placeholder="歌手名称"
            class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div class="flex justify-end space-x-2">
          <button
            @click="editingMetadata = null"
            class="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400"
          >
            取消
          </button>
          <button
            @click="saveMetadata"
            class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            保存
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { db, Video } from '@/db/database';
import Player from '@/components/Player.vue';

const videos = ref<Video[]>([]);
const bvidInput = ref('');
const loading = ref(false);
const error = ref('');
const searchText = ref('');

// 播放状态
const playing = ref(false);
const currentIndex = ref(0);
const currentPlaylist = ref<Video[]>([]);

// 标签筛选
const selectedTags = ref<string[]>([]);

// 标签编辑状态
const editingVideo = ref<Video | null>(null);
const tagInput = ref('');

// 元数据编辑状态
const editingMetadata = ref<Video | null>(null);
const metadataForm = ref({ customTitle: '', artist: '' });

// 所有标签
const allTags = computed(() => {
  const tagsSet = new Set<string>();
  videos.value.forEach(v => v.tags?.forEach(t => tagsSet.add(t)));
  return Array.from(tagsSet).sort();
});

// 格式化时长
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
    const existing = await db.videos.where('bvId').equals(bvid).first();
    if (existing) {
      error.value = '该视频已存在收藏列表中';
      return;
    }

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
    await filterVideos();
  } catch (err: any) {
    error.value = err.message || '添加失败，请检查BV号或网络';
  } finally {
    loading.value = false;
  }
}

// 播放视频
function playVideo(video: Video, playlist: Video[], index: number) {
  currentPlaylist.value = playlist;
  currentIndex.value = index;
  playing.value = true;
}

// 下一首
function next() {
  if (currentIndex.value < currentPlaylist.value.length - 1) {
    currentIndex.value++;
  } else {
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

// 标签筛选
function toggleTag(tag: string) {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter(t => t !== tag);
  } else {
    selectedTags.value.push(tag);
  }
  filterVideos();
}

// 核心筛选函数
async function filterVideos() {
  let collection = db.videos.toCollection();
  if (selectedTags.value.length) {
    collection = db.videos.where('tags').anyOf(selectedTags.value);
  }
  let results = await collection.toArray();

  const search = searchText.value.trim().toLowerCase();
  if (search) {
    results = results.filter(v => 
      v.title.toLowerCase().includes(search) ||
      (v.customTitle && v.customTitle.toLowerCase().includes(search)) ||
      (v.artist && v.artist.toLowerCase().includes(search))
    );
  }

  videos.value = results;
}

// 打开标签编辑器
function openTagEditor(video: Video) {
  editingVideo.value = video;
  tagInput.value = video.tags?.join(', ') || '';
}

// 快速添加标签到输入框
function addTagToInput(tag: string) {
  const currentTags = tagInput.value
    .split(',')
    .map(t => t.trim())
    .filter(t => t !== '');
  if (!currentTags.includes(tag)) {
    currentTags.push(tag);
    tagInput.value = currentTags.join(', ');
  }
}

// 保存标签
async function saveTags() {
  if (!editingVideo.value) return;
  const newTags = tagInput.value
    .split(',')
    .map(t => t.trim())
    .filter(t => t !== '');
  const uniqueTags = [...new Set(newTags)];
  await db.videos.update(editingVideo.value.id!, { tags: uniqueTags });
  editingVideo.value = null;
  tagInput.value = '';
  await filterVideos();
}

// 打开元数据编辑器
function openMetadataEditor(video: Video) {
  editingMetadata.value = video;
  metadataForm.value = {
    customTitle: video.customTitle || '',
    artist: video.artist || ''
  };
}

// 保存元数据
async function saveMetadata() {
  if (!editingMetadata.value) return;
  await db.videos.update(editingMetadata.value.id!, {
    customTitle: metadataForm.value.customTitle || undefined,
    artist: metadataForm.value.artist || undefined
  });
  editingMetadata.value = null;
  await filterVideos();
}

// 删除视频
async function deleteVideo(video: Video) {
  if (!confirm('确定要删除该视频吗？')) return;
  await db.videos.delete(video.id!);
  await filterVideos();
  if (currentPlaylist.value.some(v => v.id === video.id)) {
    playing.value = false;
    currentPlaylist.value = [];
    currentIndex.value = 0;
  }
}

onMounted(() => {
  filterVideos();
});
</script>