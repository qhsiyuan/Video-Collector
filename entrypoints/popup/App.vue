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

    <!-- 导入导出按钮 -->
    <div class="flex space-x-2 mb-2">
      <button
        @click="exportData"
        class="flex-1 bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700"
      >
        导出收藏
      </button>
      <label
        class="flex-1 bg-purple-600 text-white px-3 py-1 rounded text-sm text-center hover:bg-purple-700 cursor-pointer"
      >
        导入收藏
        <input type="file" accept=".json" @change="importData" class="hidden" />
      </label>
    </div>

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

    <!-- 批量操作栏 -->
    <div class="flex items-center justify-between mb-2">
      <button
        @click="toggleSelectMode"
        class="text-xs px-2 py-1 rounded bg-gray-300 hover:bg-gray-400"
        :class="{ 'bg-blue-500 text-white': selectMode }"
      >
        {{ selectMode ? '取消选择' : '☑️ 选择' }}
      </button>
      <div v-if="selectMode" class="flex space-x-1">
        <button
          @click="batchEditTags"
          class="text-xs px-2 py-1 rounded bg-blue-500 text-white hover:bg-blue-600"
          :disabled="selectedVideos.size === 0"
        >
          编辑标签
        </button>
        <button
          @click="batchDelete"
          class="text-xs px-2 py-1 rounded bg-red-500 text-white hover:bg-red-600"
          :disabled="selectedVideos.size === 0"
        >
          删除
        </button>
      </div>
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
        :class="{ 'bg-blue-100': !selectMode && currentPlaylist === videos && currentIndex === index }"
      >
        <div class="flex items-start">
          <!-- 复选框（选择模式） -->
          <div v-if="selectMode" class="mr-2 flex items-center h-10">
            <input
              type="checkbox"
              :checked="selectedVideos.has(video.id!)"
              @change="toggleSelect(video.id!)"
              class="w-4 h-4"
            />
          </div>
          <!-- 视频信息 -->
          <div class="flex-1 cursor-pointer" @click="!selectMode && playVideo(video, videos, index)">
            <div class="font-medium">{{ video.customTitle || video.title }}</div>
            <div class="text-sm text-gray-600">
              {{ video.artist || '未知歌手' }} · {{ formatDuration(video.duration) }}
            </div>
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
          <!-- 单个操作按钮（非选择模式） -->
          <div v-if="!selectMode" class="flex space-x-1 ml-2">
            <button @click="openInfoEditor(video)" class="text-gray-500 hover:text-blue-500" title="编辑信息">✏️</button>
            <button @click="openTagEditor(video)" class="text-gray-500 hover:text-blue-500" title="编辑标签">🏷️</button>
            <button @click="deleteVideo(video)" class="text-gray-500 hover:text-red-500" title="删除">🗑️</button>
          </div>
        </div>
      </li>
    </ul>

    <!-- 播放模式选择器 -->
    <div class="flex justify-end mb-1">
      <select v-model="playMode" class="text-xs px-2 py-1 rounded bg-gray-300">
        <option value="order">顺序播放</option>
        <option value="random">随机播放</option>
        <option value="loop">单曲循环</option>
      </select>
    </div>

    <!-- 播放器组件 -->
    <div class="mt-4 p-3 bg-gray-800 text-white rounded">
      <Player
        v-model:playing="playing"
        v-model:currentIndex="currentIndex"
        :playlist="currentPlaylist"
        :playMode="playMode"
        @next="next"
        @prev="prev"
      />
    </div>

    <!-- 单个标签编辑弹窗（保持不变） -->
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
          <button @click="editingVideo = null" class="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400">取消</button>
          <button @click="saveTags" class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">保存</button>
        </div>
      </div>
    </div>

    <!-- 单个信息编辑弹窗（保持不变） -->
    <div
      v-if="editingInfoVideo"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center"
      @click.self="editingInfoVideo = null"
    >
      <div class="bg-white rounded-lg p-4 w-80">
        <h3 class="text-lg font-bold mb-2">编辑信息</h3>
        <div class="mb-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">标题</label>
          <input
            v-model="infoForm.customTitle"
            type="text"
            placeholder="自定义标题（留空则使用原标题）"
            class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div class="mb-3">
          <label class="block text-sm font-medium text-gray-700 mb-1">歌手</label>
          <input
            v-model="infoForm.artist"
            type="text"
            placeholder="歌手"
            class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div class="flex justify-end space-x-2">
          <button @click="editingInfoVideo = null" class="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400">取消</button>
          <button @click="saveInfo" class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">保存</button>
        </div>
      </div>
    </div>

    <!-- 批量编辑标签弹窗 -->
    <div
      v-if="batchTagEditing"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center"
      @click.self="batchTagEditing = false"
    >
      <div class="bg-white rounded-lg p-4 w-80">
        <h3 class="text-lg font-bold mb-2">批量编辑标签</h3>
        <p class="text-sm text-gray-600 mb-2">将为 {{ selectedVideos.size }} 个视频添加以下标签（逗号分隔）</p>
        <div class="mb-3">
          <input
            v-model="batchTagInput"
            type="text"
            placeholder="例如: 音乐,现场"
            class="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div class="flex justify-end space-x-2">
          <button @click="batchTagEditing = false" class="px-4 py-2 bg-gray-300 rounded hover:bg-gray-400">取消</button>
          <button @click="saveBatchTags" class="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600">保存</button>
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

const playing = ref(false);
const currentIndex = ref(0);
const currentPlaylist = ref<Video[]>([]);

const selectedTags = ref<string[]>([]);

// 单个编辑状态
const editingVideo = ref<Video | null>(null);
const tagInput = ref('');
const editingInfoVideo = ref<Video | null>(null);
const infoForm = ref({ customTitle: '', artist: '' });

// 批量操作状态
const selectMode = ref(false);
const selectedVideos = ref<Set<number>>(new Set());
const batchTagEditing = ref(false);
const batchTagInput = ref('');

const playMode = ref<'order' | 'random' | 'loop'>('order');

const allTags = computed(() => {
  const tagsSet = new Set<string>();
  videos.value.forEach(v => v.tags?.forEach(t => tagsSet.add(t)));
  return Array.from(tagsSet).sort();
});

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

async function filterVideos() {
  let collection = db.videos.toCollection();
  if (selectedTags.value.length) {
    collection = db.videos.where('tags').anyOf(selectedTags.value);
  }
  let results = await collection.toArray();

  // 按 bvId 去重
  const uniqueMap = new Map<string, Video>();
  for (const video of results) {
    if (!uniqueMap.has(video.bvId) || (video.id! < uniqueMap.get(video.bvId)!.id!)) {
      uniqueMap.set(video.bvId, video);
    }
  }
  results = Array.from(uniqueMap.values());

  const search = searchText.value.trim().toLowerCase();
  if (search) {
    results = results.filter(v => 
      v.title.toLowerCase().includes(search) ||
      (v.customTitle && v.customTitle.toLowerCase().includes(search)) ||
      (v.artist && v.artist.toLowerCase().includes(search))
    );
  }

  videos.value = results;
  // 退出选择模式时清空选中
  if (!selectMode.value) selectedVideos.value.clear();
}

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

    if (info.error) throw new Error(info.error);

    await db.videos.add({
      bvId: bvid,
      title: info.title,
      duration: info.duration,
      tags: [],
    });

    bvidInput.value = '';
    await filterVideos();
  } catch (err: any) {
    error.value = err.message || '添加失败，请检查BV号或网络';
  } finally {
    loading.value = false;
  }
}

function playVideo(video: Video, playlist: Video[], index: number) {
  currentPlaylist.value = playlist;
  currentIndex.value = index;
  playing.value = true;
}

function next() {
  if (currentPlaylist.value.length === 0) return;
  if (playMode.value === 'order') {
    if (currentIndex.value < currentPlaylist.value.length - 1) {
      currentIndex.value++;
    } else {
      currentIndex.value = 0;
    }
  } else if (playMode.value === 'random') {
    const newIndex = Math.floor(Math.random() * currentPlaylist.value.length);
    currentIndex.value = newIndex;
  }
  // loop 模式不改变索引
}

function prev() {
  if (currentPlaylist.value.length === 0) return;
  if (playMode.value === 'order') {
    if (currentIndex.value > 0) {
      currentIndex.value--;
    } else {
      currentIndex.value = currentPlaylist.value.length - 1;
    }
  } else if (playMode.value === 'random') {
    const newIndex = Math.floor(Math.random() * currentPlaylist.value.length);
    currentIndex.value = newIndex;
  }
}

function toggleTag(tag: string) {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter(t => t !== tag);
  } else {
    selectedTags.value.push(tag);
  }
  filterVideos();
}

// 单个标签编辑
function openTagEditor(video: Video) {
  editingVideo.value = video;
  tagInput.value = video.tags?.join(', ') || '';
}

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

// 单个信息编辑
function openInfoEditor(video: Video) {
  editingInfoVideo.value = video;
  infoForm.value = {
    customTitle: video.customTitle || '',
    artist: video.artist || ''
  };
}

async function saveInfo() {
  if (!editingInfoVideo.value) return;
  await db.videos.update(editingInfoVideo.value.id!, {
    customTitle: infoForm.value.customTitle || undefined,
    artist: infoForm.value.artist || undefined
  });
  editingInfoVideo.value = null;
  infoForm.value = { customTitle: '', artist: '' };
  await filterVideos();
}

// 单个删除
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

// 批量操作
function toggleSelectMode() {
  selectMode.value = !selectMode.value;
  if (!selectMode.value) selectedVideos.value.clear();
}

function toggleSelect(id: number) {
  if (selectedVideos.value.has(id)) {
    selectedVideos.value.delete(id);
  } else {
    selectedVideos.value.add(id);
  }
}

function batchEditTags() {
  if (selectedVideos.value.size === 0) return;
  batchTagInput.value = '';
  batchTagEditing.value = true;
}

async function saveBatchTags() {
  const tags = batchTagInput.value
    .split(',')
    .map(t => t.trim())
    .filter(t => t !== '');
  if (tags.length === 0) {
    batchTagEditing.value = false;
    return;
  }
  const uniqueTags = [...new Set(tags)];
  for (const id of selectedVideos.value) {
    const video = videos.value.find(v => v.id === id);
    if (!video) continue;
    const currentTags = video.tags || [];
    const newTags = [...new Set([...currentTags, ...uniqueTags])];
    await db.videos.update(id, { tags: newTags });
  }
  batchTagEditing.value = false;
  selectMode.value = false;
  selectedVideos.value.clear();
  await filterVideos();
}

async function batchDelete() {
  if (!confirm(`确定要删除选中的 ${selectedVideos.value.size} 个视频吗？`)) return;
  for (const id of selectedVideos.value) {
    await db.videos.delete(id);
  }
  selectMode.value = false;
  selectedVideos.value.clear();
  await filterVideos();
  if (currentPlaylist.value.some(v => selectedVideos.value.has(v.id!))) {
    playing.value = false;
    currentPlaylist.value = [];
    currentIndex.value = 0;
  }
}

// 导出导入（保持不变）
async function exportData() {
  const allVideos = await db.videos.toArray();
  const exportData = allVideos.map(({ id, ...rest }) => rest);
  const dataStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bilibili-music-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importData(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  try {
    const text = await file.text();
    const importedVideos: Omit<Video, 'id'>[] = JSON.parse(text);
    let successCount = 0;
    let skipCount = 0;

    for (const video of importedVideos) {
      const exists = await db.videos.where('bvId').equals(video.bvId).first();
      if (!exists) {
        await db.videos.add(video);
        successCount++;
      } else {
        skipCount++;
      }
    }

    alert(`导入完成：成功添加 ${successCount} 个视频，${skipCount} 个视频因重复跳过。`);
    await filterVideos();
  } catch (e) {
    alert('导入失败：文件格式错误');
    console.error(e);
  } finally {
    input.value = '';
  }
}

onMounted(() => {
  filterVideos();
});
</script>