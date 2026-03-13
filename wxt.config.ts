import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  runner: {
    binaries: {
      edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', // 替换为你的实际路径
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],  // 使用 Vite 插件，不再需要 postcss.config.js
  }),
  manifest: {
    permissions: ['declarativeNetRequest'], // 添加权限
    host_permissions: [
      'https://api.bilibili.com/*',
      'https://*.bilibili.com/*',
      '*://*.bilivideo.com/*',
    ]
  },
});


// import { defineConfig } from 'wxt';

// export default defineConfig({
//   runner: {
//     binaries: {
//       edge: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', // 替换为你的实际路径
//     },
//   },
// });

// import { defineConfig } from 'wxt';

// export default defineConfig({
  // 可能不需要显式配置 Vue，因为 WXT 会根据你的入口自动检测
  // 但为了明确，可以添加：
  // vite: () => ({
  //   plugins: [vue()],
  // }),
// });