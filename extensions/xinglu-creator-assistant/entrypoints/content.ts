import { initSchedulerFeature } from '../src/features/scheduler';

export default defineContentScript({
  matches: [
    'https://creator.douyin.com/*',
    'https://channels.weixin.qq.com/*',
    'https://member.bilibili.com/*',
    'https://creator.xiaohongshu.com/*'
  ],
  runAt: 'document_idle',
  allFrames: true,
  main(ctx) {
    const cleanupScheduler = initSchedulerFeature();

    // 后续扩展其他自媒体提效功能时，可在这里继续挂载
    ctx.onInvalidated(() => {
      cleanupScheduler();
    });
  }
});
