// import Dexie, { Table } from 'dexie';

// // 定义视频对象的类型
// export interface Video {
//   id?: number;           // 自增主键（可选，新增时不需要）
//   bvId: string;          // B站 BV号
//   title: string;         // 视频标题
//   customTitle?: string;  // 自定义标题（用户可修改）
//   artist?: string;       // 歌手（可手动输入或从标题解析）
//   duration: number;      // 时长（秒）
//   coverUrl?: string;     // 封面图片地址
//   tags: string[];        // 标签数组
//   addedAt: Date;         // 添加时间
//   lastPlayed?: Date;     // 最后播放时间
//   playCount: number;     // 播放次数
// }

// // 定义数据库类
// export class VideoDatabase extends Dexie {
//   // videos 表
//   videos!: Table<Video, number>;

//   constructor() {
//     super('VideoDatabase');
//     this.version(1).stores({
//       videos: '++id, bvId, title, customTitle, artist, duration, *tags, addedAt, lastPlayed, playCount'
//     });
//   }
// }

// // 导出数据库实例
// export const db = new VideoDatabase();

import Dexie, { Table } from 'dexie';

export interface Video {
  id?: number;           // 自增主键
  bvId: string;          // B站 BV号
  title: string;         // 原始标题（从API获取）
  customTitle?: string;  // 自定义标题
  artist?: string;       // 自定义歌手
  duration: number;      // 时长（秒）
  tags: string[];        // 标签数组
}

export class VideoDatabase extends Dexie {
  videos!: Table<Video, number>;

  constructor() {
    super('VideoDatabase');
    this.version(2).stores({
      videos: '++id, bvId, title, customTitle, artist, duration, *tags'
    });
  }
}

export const db = new VideoDatabase();