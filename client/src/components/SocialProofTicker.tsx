import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TrendingUp, Zap, Trophy } from "lucide-react";
import { trpc } from "@/lib/trpc";

interface WinNotification {
  id: number;
  user: string;
  type: "win" | "streak" | "parlay";
  message: string;
  amount?: string;
  timeAgo: string;
}

function timeAgoLabel(createdAt: string | Date) {
  const diff = Date.now() - new Date(createdAt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const iconMap = {
  win: TrendingUp,
  streak: Trophy,
  parlay: Zap,
};

const colorMap = {
  win: "text-[#39ff14]",
  streak: "text-[var(--gold-bright)]",
  parlay: "text-[#39ff14]",
};

export function SocialProofTicker() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  // Fetch recent settled picks to generate real win notifications
  const { data: recentSettled } = trpc.picks.recentSettled.useQuery(
    { limit: 15 },
    { staleTime: 300_000 }
  );

  const notifications = useMemo<WinNotification[]>(() => {
    const picks = recentSettled?.picks;
    if (!picks || picks.length === 0) return [];
    return picks
      .filter((p: { result: string }) => p.result === "win")
      .slice(0, 8)
      .map(
        (
          p: {
            recommendation: string | null;
            createdAt: Date;
          },
          i: number
        ) => ({
          id: i + 1,
          user: "Verified win",
          type: "win" as const,
          message: p.recommendation ?? "Settled AI pick",
          timeAgo: timeAgoLabel(p.createdAt),
        })
      );
  }, [recentSettled]);

  useEffect(() => {
    if (notifications.length === 0) return;
    const interval = setInterval(() => {
      setIsVisible(false);
      setTimeout(() => {
        setCurrentIndex(prev => (prev + 1) % notifications.length);
        setIsVisible(true);
      }, 400);
    }, 4500);

    return () => clearInterval(interval);
  }, [notifications.length]);

  if (notifications.length === 0) return null;
  const notification = notifications[currentIndex % notifications.length];
  if (!notification) return null;
  const Icon = iconMap[notification.type];

  return (
    <div className="fixed mobile-floating-above-nav left-4 z-40 max-w-[calc(100vw-2rem)] sm:max-w-xs">
      <AnimatePresence mode="wait">
        {isVisible && (
          <motion.div
            key={notification.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.3, ease: [0.25, 0.4, 0.25, 1] }}
            className="glass-card-static px-4 py-3 flex items-center gap-3 shadow-xl"
          >
            <div
              className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-[rgba(57,255,20,0.08)] border border-[rgba(57,255,20,0.2)]`}
            >
              <Icon className={`w-4 h-4 ${colorMap[notification.type]}`} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-foreground text-sm font-medium truncate">
                  {notification.user}
                </span>
                {notification.amount && (
                  <span className="text-[#39ff14] text-sm font-bold">
                    {notification.amount}
                  </span>
                )}
              </div>
              <p className="text-muted-foreground text-xs truncate">
                {notification.message}
              </p>
            </div>
            <span className="text-muted-foreground text-[10px] flex-shrink-0">
              {notification.timeAgo}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
