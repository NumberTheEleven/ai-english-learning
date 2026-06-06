import { useRef, useEffect } from "react";
import { ScrollView, View, StyleSheet } from "react-native";
import { ChatBubble } from "./ChatBubble";
import type { ChatMessage } from "../hooks/useVoiceChat";

interface Props {
  messages: ChatMessage[];
}

export function ChatList({ messages }: Props) {
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  return (
    <ScrollView
      ref={scrollRef}
      style={s.container}
      contentContainerStyle={s.content}
    >
      {messages.map((msg) => (
        <ChatBubble key={msg.id} message={msg} />
      ))}
      <View style={s.bottomSpacer} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingVertical: 16 },
  bottomSpacer: { height: 20 },
});
