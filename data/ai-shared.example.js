/**
 * ============================================================
 * 全所共享体验通道「占位示例」——公开仓库里只有这个示例文件。
 * ⚠️ 安全红线：
 *   1. 真实的 ai-shared.js（含 Key）已被 .gitignore 排除，永不进公开仓库。
 *   2. 本示例里的 Key 全是假的，仅供 fork 者照格式配置。
 *   3. 共享 Key 由维护者自费/用免费额度注册，随律协群 / 所内包定向分发。
 *
 * 轮换机制：keys 数组放多个 Key（可混合多个平台），请求自动轮换，
 *   某个失效（401/402/429）自动切下一个，全部失效才提示律师自配。
 * ============================================================
 */
window.AI_SHARED = {
  // 方式 A：DeepSeek 官方（base/model 两行删掉即走官方）
  base: "https://api.siliconflow.cn/v1",
  model: "deepseek-ai/DeepSeek-R1-Distill-Qwen-7B",
  keys: [
    "sk-aaaaaaaaaaaaaaaaaaaaaaaa",   // 硅基流动 Key（假值示例）
    "sk-bbbbbbbbbbbbbbbbbbbbbbbb"    // 魔搭 Key（假值示例）
  ],
  note: "维护者提供的体验额度，每日限量，请节约使用"
};
