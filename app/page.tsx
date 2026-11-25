import { ChatApp } from "@/components/chat/ChatApp";
import { weeklyPortion } from "@/lib/topics";

// Re-render hourly so the weekly-portion chip follows the calendar.
export const revalidate = 3600;

export default function Home() {
  return (
    <main>
      <ChatApp weekly={weeklyPortion()} />
    </main>
  );
}
