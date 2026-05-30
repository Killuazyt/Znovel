import type { ChatMessage, LLMClient } from "./client.js";

export class MockLLMClient implements LLMClient {
  readonly model = "mock-znovel-agent";

  async complete(messages: ChatMessage[]): Promise<string> {
    const text = messages.map((message) => message.content).join("\n");

    if (text.includes("Znovel conversation intent parser")) {
      return JSON.stringify({
        toolName: "summarizeProjectState",
        riskLevel: "low",
        summary: "汇总当前项目状态",
        target: "当前项目",
        input: { instruction: "summarize current project" }
      });
    }

    if (text.includes("Znovel Step: architecture")) {
      return JSON.stringify({
        storyBible: {
          coreSeed: "一位失去关键记忆的主角，在被封锁的城市中追查旧日真相，并逐步发现自己正是危机的引线。",
          worldview: "城市由多层权限和旧科技维系，记忆、身份与通行资格彼此绑定。",
          characterMotivations: "主角想找回真相，盟友想保住秩序，反派想让秘密永远停留在过去。",
          trilogyStructure: "第一幕发现异常，第二幕撕开秩序，第三幕以代价重建选择。"
        },
        characters: [
          { name: "林澈", role: "主角", description: "谨慎但执拗，害怕失控，却无法忍受被安排好的人生。" },
          { name: "许闻舟", role: "盟友", description: "掌握旧档案的调查员，温和外表下隐藏自己的亏欠。" }
        ],
        worldItems: [
          { name: "记忆闸门", category: "rule", content: "重要记忆会被权限系统分层封存，越接近真相越容易触发追踪。" },
          { name: "旧城区", category: "location", content: "被废弃的城市底层，仍保留事故发生前的原始记录。" }
        ],
        summary: "已生成核心设定、角色动机和世界规则。"
      });
    }

    if (text.includes("Znovel Step: directory")) {
      return JSON.stringify({
        chapters: [
          { title: "第一章 醒来的空白", outline: "主角在警报中醒来，发现身份记录被擦除。", hook: "门外有人喊出一个她不记得的名字。" },
          { title: "第二章 旧城区来信", outline: "主角收到来自旧城区的匿名线索，决定冒险离开安全区。", hook: "线索末尾出现她自己的签名。" },
          { title: "第三章 记忆闸门", outline: "主角第一次触发记忆封锁，看见事故前的片段。", hook: "片段里她亲手关闭了救援通道。" }
        ],
        foreshadows: [
          { title: "被遗忘的名字", note: "第一章结尾出现，后续揭示为主角事故前使用的身份。", chapterTitle: "第一章 醒来的空白" },
          { title: "主角的签名", note: "第二章埋下，指向她曾主动参与旧城区计划。", chapterTitle: "第二章 旧城区来信" }
        ],
        summary: "已生成前三章目录、大纲和伏笔。"
      });
    }

    if (text.includes("Znovel Step: chapterDraft")) {
      return JSON.stringify({
        draftMarkdown: [
          "# 自动草稿章节",
          "",
          "警报声像一根细针，从黑暗深处扎进林澈的意识。",
          "",
          "她睁开眼时，舷窗外的星光正在倒流。墙上的身份屏闪了三次，最后只剩下一行冷冰冰的字：未登记人员。",
          "",
          "门外的脚步声停住了。有人隔着门低声说：“别相信醒来后第一个看见的人。”"
        ].join("\n"),
        reviewNotes: "草稿已保留开场压力、身份疑问和结尾钩子，后续可补强主角的即时选择。",
        summary: "主角在警报中醒来，发现身份异常，并收到神秘警告。"
      });
    }

    if (text.includes("Znovel Step: finalizeMemory")) {
      return JSON.stringify({
        acceptedMarkdown: [
          "# 自动定稿章节",
          "",
          "警报声像一根细针，从黑暗深处扎进林澈的意识。",
          "",
          "她睁开眼时，舷窗外的星光正在倒流。墙上的身份屏闪了三次，最后只剩下一行冷冰冰的字：未登记人员。",
          "",
          "林澈没有立刻呼救。她先摸到床沿下方的金属片，指腹擦过上面刻着的旧城区坐标。",
          "",
          "门外的脚步声停住了。有人隔着门低声说：“别相信醒来后第一个看见的人。”"
        ].join("\n"),
        summary: "林澈在警报中醒来，身份记录消失，并发现自己与旧城区坐标有关。",
        reviewNotes: "定稿补入主角主动动作，使悬念从被动遭遇转为主动追查。",
        reviewReport: {
          summary: "七维审稿完成：主线钩子成立，但需要持续追踪已知信息、伏笔和世界规则。",
          issues: [
            {
              dimension: "character",
              severity: "warning",
              title: "角色已知信息冲突",
              detail: "主角短暂识别旧城区坐标，但她当前失忆状态下不应自然理解坐标含义。",
              suggestion: "保留坐标识别为直觉或身体反应，后续再解释来源。"
            },
            {
              dimension: "foreshadow",
              severity: "warning",
              title: "伏笔未回收",
              detail: "门外警告者身份尚未解释。",
              suggestion: "下一章强化该声音和旧城区线索的关联。"
            },
            {
              dimension: "setting",
              severity: "warning",
              title: "设定规则冲突",
              detail: "身份记录被抹除后仍能保留随身坐标片，需要说明它为何不受权限系统影响。",
              suggestion: "把金属片设为离线旧物或旧城区黑箱产物。"
            },
            { dimension: "timeline", severity: "info", title: "时间线清晰", detail: "醒来、发现身份异常、获得旧城区线索的顺序明确。", suggestion: "后续记录坐标片出现的精确时间。" },
            { dimension: "pacing", severity: "info", title: "节奏有效", detail: "开场压力和结尾钩子形成推进。", suggestion: "中段可补一处更强的即时选择。" },
            { dimension: "repetition", severity: "info", title: "重复表达较少", detail: "警报、身份、旧城区意象未明显重复。", suggestion: "避免后续反复使用冷冰冰的屏幕提示。" },
            { dimension: "hook", severity: "info", title: "读者钩子成立", detail: "警告者和旧城区坐标都能推动读者继续阅读。", suggestion: "下一章优先兑现其中一个小答案。" }
          ],
          foreshadowSuggestions: [
            { foreshadowId: null, title: "门外警告者", action: "reinforce", reason: "该伏笔尚未到回收时机，下一章应继续强化。" }
          ]
        },
        memorySuggestions: [
          { category: "summary", subject: "自动定稿章节", content: "林澈醒来后发现身份被抹除，并获得旧城区线索。" },
          { category: "foreshadow", subject: "旧城区坐标", content: "主角随身藏有旧城区坐标，说明她醒来前已预料到事故。" }
        ],
        foreshadowSuggestions: [
          { foreshadowId: null, title: "门外警告者", action: "reinforce", reason: "该伏笔尚未到回收时机，下一章应继续强化。" }
        ]
      });
    }

    if (text.includes("Planner")) {
      return [
        "章节任务书：",
        "- 本章目标：推进主角的当前困境，并抛出一个需要回收的疑问。",
        "- 情绪节奏：开场压迫，中段选择，结尾留下悬念。",
        "- 必须保留：延续已有设定，不新增无法解释的能力。",
        "- 必须避免：用大段旁白替代场景，不让角色无理由知道秘密。"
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
        "- 人物行为：动机清楚，可以补一处内心反应。",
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
