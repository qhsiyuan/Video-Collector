// import { defineBackground } from '#imports';

// export default defineBackground(() => {
//   console.log('[background] 正在初始化...');

//   browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
//     if (message.type === 'fetch-video-info') {
//       const { bvid } = message.data;
//       console.log('[background] 收到请求，BV号:', bvid);

//       // 使用立即执行的异步函数，避免监听器本身成为 async
//       (async () => {
//         try {
//           // 1. 获取视频基本信息
//           const infoUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
//           const infoResp = await fetch(infoUrl);
//           const infoData = await infoResp.json();
//           if (infoData.code !== 0) throw new Error(`API错误: ${infoData.message}`);

//           const { aid, cid, title, duration, pic } = infoData.data;
//           console.log('[background] 视频信息:', { aid, cid, title, duration });

//           // 2. 获取播放地址
//           // const playUrl = `https://api.bilibili.com/x/player/playurl?avid=${aid}&cid=${cid}&qn=80&fnver=0&fnval=16&fourk=1`;
//           const playUrl = `https://api.bilibili.com/x/player/playurl?avid=${aid}&cid=${cid}&qn=80&fnver=0&fnval=1&fourk=1`;
//           // const playUrl = `https://api.bilibili.com/x/player/playurl?avid=${aid}&cid=${cid}&qn=80&fnver=0&fnval=0&fourk=1`;
//           console.log('[background] 请求播放地址:', playUrl);
//           const playResp = await fetch(playUrl, {
//             headers: {
//               'Origin': 'https://www.bilibili.com',
//               'Referer': 'https://www.bilibili.com',
//               'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'
//             }
//           });
//           const playData = await playResp.json();
//           console.log('[background] 播放地址响应:', playData);

//           let videoUrl: string | undefined;

//           if (playData.code === 0 && playData.data?.durl?.length > 0) {
//             videoUrl = playData.data.durl[0].url;
//             console.log('[background] 使用 durl 地址:', videoUrl);
//           } else if (playData.code === 0 && playData.data?.dash?.audio?.length > 0) {
//             videoUrl = playData.data.dash.audio[0].baseUrl;
//             console.log('[background] 使用 dash 音频地址（实验性）:', videoUrl);
//           } else if (playData.code !== 0) {
//             throw new Error(`播放地址获取失败: ${playData.message}`);
//           } else {
//             throw new Error('没有可播放的视频地址');
//           }

//           if (!videoUrl) throw new Error('没有可播放的视频地址');

//           const result = {
//             bvid,
//             aid,
//             cid,
//             title,
//             duration,
//             cover: pic,
//             playUrl: videoUrl,
//           };
//           console.log('[background] 返回数据:', result);
//           sendResponse(result); // 发送成功响应
//         } catch (error) {
//           console.error('[background] 获取视频信息失败:', error);
//           const errorMessage = error instanceof Error ? error.message : String(error);
//           sendResponse({ error: errorMessage }); // 发送错误响应
//         }
//       })();

//       return true; // 关键：保持消息通道开放，等待异步 sendResponse
//     }
//   });

//   console.log('[background] 初始化完成');
// });
import { defineBackground } from '#imports';

export default defineBackground(() => {
  console.log('[background] 正在初始化...');

  // 尝试设置请求头规则（解决防盗链）
  try {
    // @ts-ignore - chrome对象存在但类型未定义
    if (chrome.declarativeNetRequest) {
      chrome.declarativeNetRequest.getDynamicRules((rules) => {
        const ruleIds = rules.map(r => r.id);
        chrome.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: ruleIds,
          addRules: [
            {
              id: 1,
              priority: 1,
              action: {
                type: 'modifyHeaders',
                requestHeaders: [
                  { header: 'Referer', operation: 'set', value: 'https://www.bilibili.com' }
                ]
              },
              condition: {
                urlFilter: '||bilivideo.com',
                resourceTypes: ['media', 'xmlhttprequest']
              }
            }
          ]
        }, () => {
          if (chrome.runtime.lastError) {
            console.error('[background] 添加规则失败:', chrome.runtime.lastError);
          } else {
            console.log('[background] 动态规则添加成功');
          }
        });
      });
    } else {
      console.warn('[background] declarativeNetRequest API不可用');
    }
  } catch (e) {
    console.error('[background] 设置动态规则时出错:', e);
  }

  // 使用 sendResponse 模式确保异步消息正确返回
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'fetch-video-info') {
      const { bvid } = message.data;
      console.log('[background] 收到请求，BV号:', bvid);

      // 立即执行异步操作
      (async () => {
        try {
          const infoUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
          const infoResp = await fetch(infoUrl);
          const infoData = await infoResp.json();
          if (infoData.code !== 0) throw new Error(`API错误: ${infoData.message}`);

          const { aid, cid, title, duration, pic } = infoData.data;
          console.log('[background] 视频信息:', { aid, cid, title, duration });

          // 使用 fnval=1 获取完整视频文件（MP4/FLV）
          const playUrl = `https://api.bilibili.com/x/player/playurl?avid=${aid}&cid=${cid}&qn=80&fnver=0&fnval=1&fourk=1`;
          console.log('[background] 请求播放地址:', playUrl);
          const playResp = await fetch(playUrl, {
            headers: {
              'Origin': 'https://www.bilibili.com',
              'Referer': 'https://www.bilibili.com',
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'
            }
          });
          const playData = await playResp.json();
          console.log('[background] 播放地址响应:', playData);

          let videoUrl: string | undefined;

          // 优先使用 durl 格式（完整文件）
          if (playData.code === 0 && playData.data?.durl?.length > 0) {
            videoUrl = playData.data.durl[0].url;
            console.log('[background] 使用 durl 地址:', videoUrl);
          } else if (playData.code === 0 && playData.data?.dash?.audio?.length > 0) {
            // 降级使用 dash 音频地址（实验性）
            videoUrl = playData.data.dash.audio[0].baseUrl;
            console.log('[background] 使用 dash 音频地址（实验性）:', videoUrl);
          } else if (playData.code !== 0) {
            throw new Error(`播放地址获取失败: ${playData.message}`);
          } else {
            throw new Error('没有可播放的视频地址');
          }

          if (!videoUrl) throw new Error('没有可播放的视频地址');

          const result = {
            bvid,
            aid,
            cid,
            title,
            duration,
            cover: pic,
            playUrl: videoUrl,
          };
          console.log('[background] 返回数据:', result);
          sendResponse(result); // 发送成功响应
        } catch (error) {
          console.error('[background] 获取视频信息失败:', error);
          const errorMessage = error instanceof Error ? error.message : String(error);
          sendResponse({ error: errorMessage }); // 发送错误响应
        }
      })();

      return true; // 关键：保持消息通道开放，等待异步 sendResponse
    }
  });

  console.log('[background] 初始化完成');
});