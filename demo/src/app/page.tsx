import Link from "next/link";
import { Mic, BarChart3, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

const features = [
  {
    icon: Mic,
    title: "发音纠正",
    description:
      "基于 Azure Speech Assessment 的音素级发音评分，精准定位需要改进的发音细节。",
  },
  {
    icon: MessageCircle,
    title: "自由对话",
    description:
      "与适配你 CEFR 等级的 AI 外教进行真实场景对话练习，支持雅思、托福、商务、面试等多种场景。",
  },
  {
    icon: BarChart3,
    title: "学习进度",
    description:
      "追踪发音和语法能力的长期提升趋势，通过详细的数据仪表盘查看学习成果。",
  },
  {
    icon: Sparkles,
    title: "多智能体 AI",
    description:
      "六个专业 AI Agent 协同工作，从发音评估到语法纠正，全方位构建你的英语学习画像。",
  },
];

const scenarios = [
  { label: "雅思口语", href: "/chat?scenario=ielts", emoji: "🎓" },
  { label: "托福口语", href: "/chat?scenario=toefl", emoji: "📝" },
  { label: "商务英语", href: "/chat?scenario=business", emoji: "💼" },
  { label: "日常对话", href: "/chat?scenario=daily", emoji: "💬" },
  { label: "求职面试", href: "/chat?scenario=interview", emoji: "🤝" },
];

export default function Home() {
  return (
    <div className="flex flex-col min-h-full">
      {/* Hero */}
      <header className="flex flex-col items-center text-center px-4 py-16 md:py-24 max-w-3xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-foreground">
          AI 英语语音外教
        </h1>
        <p className="mt-4 text-lg text-muted-foreground max-w-xl">
          用真实语音对话提升英语口语。AI 实时评估发音、纠正语法错误，让你在沉浸式对话中自然进步。
        </p>
        <div className="flex gap-3 mt-8">
          <Link href="/chat">
            <Button size="lg">
              <Mic className="mr-2 h-4 w-4" />
              开始对话
            </Button>
          </Link>
          <Link href="/pronunciation">
            <Button variant="outline" size="lg">
              发音练习
            </Button>
          </Link>
          <Link href="/progress">
            <Button variant="outline" size="lg">
              <BarChart3 className="mr-2 h-4 w-4" />
              学习进度
            </Button>
          </Link>
        </div>
      </header>

      {/* Scenario quick-start */}
      <section className="px-4 pb-8 max-w-3xl mx-auto w-full">
        <h2 className="text-sm font-medium text-muted-foreground text-center mb-4">
          选择练习场景
        </h2>
        <div className="flex flex-wrap justify-center gap-2">
          {scenarios.map((s) => (
            <Link key={s.href} href={s.href}>
              <Button variant="secondary" size="sm">
                {s.emoji} {s.label}
              </Button>
            </Link>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="px-4 py-12 max-w-4xl mx-auto w-full">
        <div className="grid gap-4 sm:grid-cols-2">
          {features.map((f) => (
            <Card key={f.title}>
              <CardHeader>
                <f.icon className="h-8 w-8 text-primary mb-2" />
                <CardTitle>{f.title}</CardTitle>
                <CardDescription>{f.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t py-6 text-center text-sm text-muted-foreground">
        AI 英语语音外教 — 基于 Next.js、LiveKit、LangGraph 和多智能体 AI 构建
      </footer>
    </div>
  );
}
