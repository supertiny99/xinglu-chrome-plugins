import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: '行路创作助手',
    description:
      '面向多平台自媒体创作者的效率工具箱，目前支持抖音、视频号、哔哩哔哩、小红书定时发布次日默认时间自动填充。',
    permissions: ['storage'],
    action: {
      default_title: '行路创作助手'
    }
  }
});
