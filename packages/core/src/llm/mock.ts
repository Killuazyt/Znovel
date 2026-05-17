import type { ChatMessage, LLMClient } from "./client.js";

export class MockLLMClient implements LLMClient {
  readonly model = "mock-znovel-agent";

  async complete(messages: ChatMessage[]): Promise<string> {
    const text = messages.map((message) => message.content).join("\n");

    if (text.includes("Planner")) {
      return [
        "章节任务书：",
        "- 本章目标：推进主角的当前困境，并抛出一个需要回收的疑问。",
        "- 情绪节奏：开场压迫，中段选择，结尾留下悬念。",
        "- 必须遵守：延续已有设定，不新增无法解释的能力。"
      ].join("\n");
    }

    if (text.includes("Archivist")) {
      return JSON.stringify({
        summary: "本章完成一次危机推进，并留下后续悬念。",
        memories: [
          {
            category: "summary",
            subject: "章节摘要",
            content: "主角在压力下做出选择，故事进入新的不确定状态。"
          },
          {
            category: "foreshadow",
            subject: "未知威胁",
            content: "结尾出现尚未解释的威胁，需要后续章节回收。"
          }
        ]
      });
    }

    if (text.includes("revision pass")) {
      return [
        "# 自动修订章节",
        "",
        "警报声像一根细针，从黑暗深处扎进她的意识。",
        "",
        "她睁开眼，看见舷窗外的星光正在倒流。上一秒还完整的记忆，此刻只剩下一个名字在脑海里发烫。",
        "",
        "门外传来脚步声。有人停在门前，轻声说：\"别相信醒来后的第一个人。\""
      ].join("\n");
    }

    if (text.includes("Reviewer")) {
      return [
        "审稿意见：",
        "- 设定一致性：通过。",
        "- 人物行为：动机清晰，可以补一处内心反应。",
        "- 节奏：结尾悬念成立。",
        "- 建议：保留最后一句的未知威胁。"
      ].join("\n");
    }

    return [
      "# 自动草稿章节",
      "",
      "警报声撕开黑暗，她在失重中醒来。",
      "",
      "舷窗外，星光像被某只手向后拖拽。她记不起自己的名字，只记得必须在三分钟内离开这间舱室。",
      "",
      "门外的脚步声停住了。"
    ].join("\n");
  }
}
