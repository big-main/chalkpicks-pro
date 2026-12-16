import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  datetime,
  decimal,
  index,
  uniqueIndex,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

// ─── Users ────────────────────────────────────────────────────────────────────
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  passwordHash: varchar("passwordHash", { length: 256 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  stripeCustomerId: varchar("stripeCustomerId", { length: 64 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 64 }),
  subscriptionTier: mysqlEnum("subscriptionTier", [
    "free",
    "trial",
    "daily",
    "monthly",
    "yearly",
  ])
    .default("free")
    .notNull(),
  subscriptionExpiresAt: timestamp("subscriptionExpiresAt"),
  totalBets: int("totalBets").default(0).notNull(),
  winningBets: int("winningBets").default(0).notNull(),
  totalProfit: decimal("totalProfit", { precision: 10, scale: 2 })
    .default("0")
    .notNull(),
  accountBalance: decimal("accountBalance", { precision: 10, scale: 2 })
    .default("0")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
  ageVerified: boolean("ageVerified").default(false).notNull(),
  experienceLevel: mysqlEnum("experienceLevel", [
    "brand_new",
    "just_started",
    "few_months",
    "experienced_unprofitable",
    "experienced_profitable",
    "years_in",
  ]),
  bettingFrequency: mysqlEnum("bettingFrequency", [
    "occasionally",
    "few_times_week",
    "multiple_times_day",
  ]),
  weeklyBetSize: mysqlEnum("weeklyBetSize", [
    "under_100",
    "100_500",
    "1000_5000",
    "over_5000",
  ]),
  onboardingIntent: text("onboardingIntent"),
  accessTier: mysqlEnum("accessTier", [
    "free",
    "recreational",
    "serious",
    "professional",
  ])
    .default("free")
    .notNull(),
  applicationStatus: mysqlEnum("applicationStatus", [
    "not_applied",
    "pending",
    "approved",
    "rejected",
  ])
    .default("not_applied")
    .notNull(),
  applicationReviewedAt: timestamp("applicationReviewedAt"),
  applicationReviewedBy: int("applicationReviewedBy"),
  onboardingCompletedAt: timestamp("onboardingCompletedAt"),
  // Profile customization
  displayName: varchar("displayName", { length: 128 }),
  bio: text("bio"),
  avatarUrl: text("avatarUrl"),
  favoriteSports: text("favoriteSports"), // JSON array e.g. ["NFL","NBA"]
  profileTheme: mysqlEnum("profileTheme", [
    "dark",
    "neon",
    "stealth",
    "fire",
  ]).default("dark"),
  isPublicProfile: boolean("isPublicProfile").default(false).notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── Sports ───────────────────────────────────────────────────────────────────
export const sports = mysqlTable("sports", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 32 }).notNull().unique(),
  name: varchar("name", { length: 64 }).notNull(),
  icon: varchar("icon", { length: 16 }),
  isActive: boolean("isActive").default(true).notNull(),
  sortOrder: int("sortOrder").default(0).notNull(),
});

export type Sport = typeof sports.$inferSelect;

// ─── Teams ────────────────────────────────────────────────────────────────────
export const teams = mysqlTable("teams", {
  id: int("id").autoincrement().primaryKey(),
  sportKey: varchar("sportKey", { length: 32 }).notNull(),
  externalId: varchar("externalId", { length: 64 }),
  name: varchar("name", { length: 128 }).notNull(),
  abbreviation: varchar("abbreviation", { length: 16 }),
  city: varchar("city", { length: 64 }),
  logoUrl: varchar("logoUrl", { length: 512 }),
  conference: varchar("conference", { length: 64 }),
  division: varchar("division", { length: 64 }),
  wins: int("wins").default(0),
  losses: int("losses").default(0),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Team = typeof teams.$inferSelect;

// ─── Players ──────────────────────────────────────────────────────────────────
export const players = mysqlTable("players", {
  id: int("id").autoincrement().primaryKey(),
  externalId: varchar("externalId", { length: 64 }),
  teamId: int("teamId"),
  sportKey: varchar("sportKey", { length: 32 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  position: varchar("position", { length: 32 }),
  jerseyNumber: varchar("jerseyNumber", { length: 8 }),
  imageUrl: varchar("imageUrl", { length: 512 }),
  status: mysqlEnum("status", [
    "active",
    "injured",
    "questionable",
    "out",
    "inactive",
  ]).default("active"),
  injuryNote: text("injuryNote"),
  stats: json("stats"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Player = typeof players.$inferSelect;

// ─── Games ────────────────────────────────────────────────────────────────────
export const games = mysqlTable(
  "games",
  {
    id: int("id").autoincrement().primaryKey(),
    externalId: varchar("externalId", { length: 64 }).unique(),
    sportKey: varchar("sportKey", { length: 32 }).notNull(),
    homeTeamId: int("homeTeamId"),
    awayTeamId: int("awayTeamId"),
    homeTeamName: varchar("homeTeamName", { length: 128 }),
    awayTeamName: varchar("awayTeamName", { length: 128 }),
    homeScore: int("homeScore"),
    awayScore: int("awayScore"),
    status: mysqlEnum("status", [
      "scheduled",
      "live",
      "final",
      "postponed",
      "cancelled",
    ])
      .default("scheduled")
      .notNull(),
    gameTime: timestamp("gameTime").notNull(),
    venue: varchar("venue", { length: 128 }),
    homeMoneyline: int("homeMoneyline"),
    awayMoneyline: int("awayMoneyline"),
    spread: decimal("spread", { precision: 4, scale: 1 }),
    overUnder: decimal("overUnder", { precision: 5, scale: 1 }),
    homeSpreadOdds: int("homeSpreadOdds"),
    awaySpreadOdds: int("awaySpreadOdds"),
    rawOddsData: json("rawOddsData"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_games_sport_status").on(table.sportKey, table.status),
    index("idx_games_time").on(table.gameTime),
  ]
);

export type Game = typeof games.$inferSelect;

// ─── Picks ────────────────────────────────────────────────────────────────────
export const picks = mysqlTable(
  "picks",
  {
    id: int("id").autoincrement().primaryKey(),
    gameId: int("gameId"),
    sportKey: varchar("sportKey", { length: 32 }).notNull(),
    pickDate: varchar("pickDate", { length: 16 }).notNull(),
    pickType: mysqlEnum("pickType", [
      "moneyline",
      "spread",
      "over_under",
      "player_prop",
      "parlay",
    ]).notNull(),
    tier: mysqlEnum("tier", ["free", "premium"]).default("free").notNull(),
    homeTeam: varchar("homeTeam", { length: 128 }),
    awayTeam: varchar("awayTeam", { length: 128 }),
    recommendation: varchar("recommendation", { length: 256 }).notNull(),
    dedupeKey: varchar("dedupeKey", { length: 64 }),
    odds: int("odds"),
    confidenceScore: int("confidenceScore").notNull(),
    edgeScore: decimal("edgeScore", { precision: 5, scale: 2 }),
    aiAnalysis: text("aiAnalysis"),
    keyFactors: json("keyFactors"),
    result: mysqlEnum("result", ["win", "loss", "push", "pending"])
      .default("pending")
      .notNull(),
    isActive: boolean("isActive").default(true).notNull(),
    isFeatured: boolean("isFeatured").default(false).notNull(),
    twitterResultPosted: boolean("twitterResultPosted")
      .default(false)
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_picks_date_active").on(table.pickDate, table.isActive),
    index("idx_picks_sport").on(table.sportKey),
    index("idx_picks_result").on(table.result),
    index("idx_picks_twitter_posted").on(table.twitterResultPosted),
    uniqueIndex("uq_picks_dedupe_key").on(table.dedupeKey),
  ]
);

export type Pick = typeof picks.$inferSelect;
export type InsertPick = typeof picks.$inferInsert;

// ─── Player Props ─────────────────────────────────────────────────────────────
export const playerProps = mysqlTable("player_props", {
  id: int("id").autoincrement().primaryKey(),
  gameId: int("gameId"),
  playerId: int("playerId"),
  sportKey: varchar("sportKey", { length: 32 }).notNull(),
  pickDate: varchar("pickDate", { length: 16 }).notNull(),
  playerName: varchar("playerName", { length: 128 }).notNull(),
  teamName: varchar("teamName", { length: 128 }),
  propType: varchar("propType", { length: 64 }).notNull(),
  line: decimal("line", { precision: 6, scale: 1 }).notNull(),
  recommendation: mysqlEnum("recommendation", ["over", "under"]).notNull(),
  odds: int("odds"),
  confidenceScore: int("confidenceScore").notNull(),
  edgeScore: decimal("edgeScore", { precision: 5, scale: 2 }),
  aiAnalysis: text("aiAnalysis"),
  tier: mysqlEnum("tier", ["free", "premium"]).default("free").notNull(),
  result: mysqlEnum("result", ["win", "loss", "push", "pending"])
    .default("pending")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PlayerProp = typeof playerProps.$inferSelect;

// ─── User Bets ────────────────────────────────────────────────────────────────
export const userBets = mysqlTable(
  "user_bets",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    pickId: int("pickId"),
    sportKey: varchar("sportKey", { length: 32 }).notNull(),
    description: varchar("description", { length: 256 }).notNull(),
    betType: mysqlEnum("betType", [
      "moneyline",
      "spread",
      "over_under",
      "player_prop",
      "parlay",
      "other",
    ]).notNull(),
    stake: decimal("stake", { precision: 10, scale: 2 }).notNull(),
    odds: int("odds").notNull(),
    potentialPayout: decimal("potentialPayout", { precision: 10, scale: 2 }),
    result: mysqlEnum("result", ["win", "loss", "push", "pending"])
      .default("pending")
      .notNull(),
    profit: decimal("profit", { precision: 10, scale: 2 }).default("0"),
    notes: text("notes"),
    betDate: varchar("betDate", { length: 16 }).notNull(),
    settledAt: timestamp("settledAt"),
    closingLineOdds: int("closingLineOdds"),
    closingLineTime: timestamp("closingLineTime"),
    clvValue: decimal("clvValue", { precision: 5, scale: 2 }),
    lineMovement: int("lineMovement"),
    sharpMoney: boolean("sharpMoney").default(false),
    bookmakerName: varchar("bookmakerName", { length: 64 }),
    betPlacedTime: timestamp("betPlacedTime"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_user_bets_userId").on(table.userId),
    index("idx_user_bets_result").on(table.userId, table.result),
  ]
);

export type UserBet = typeof userBets.$inferSelect;
export type InsertUserBet = typeof userBets.$inferInsert;

// ─── Backtests ────────────────────────────────────────────────────────────────
export const backtests = mysqlTable("backtests", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  sportKey: varchar("sportKey", { length: 32 }),
  pickType: varchar("pickType", { length: 32 }),
  minConfidence: int("minConfidence").default(0),
  dateFrom: varchar("dateFrom", { length: 16 }).notNull(),
  dateTo: varchar("dateTo", { length: 16 }).notNull(),
  totalPicks: int("totalPicks").default(0).notNull(),
  wins: int("wins").default(0).notNull(),
  losses: int("losses").default(0).notNull(),
  pushes: int("pushes").default(0).notNull(),
  winRate: decimal("winRate", { precision: 5, scale: 2 }),
  roi: decimal("roi", { precision: 8, scale: 2 }),
  totalProfit: decimal("totalProfit", { precision: 10, scale: 2 }),
  results: json("results"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Backtest = typeof backtests.$inferSelect;
export type InsertBacktest = typeof backtests.$inferInsert;

// ─── Leaderboard ──────────────────────────────────────────────────────────────
export const leaderboard = mysqlTable("leaderboard", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  displayName: varchar("displayName", { length: 128 }),
  totalBets: int("totalBets").default(0).notNull(),
  wins: int("wins").default(0).notNull(),
  losses: int("losses").default(0).notNull(),
  winRate: decimal("winRate", { precision: 5, scale: 2 }).default("0"),
  roi: decimal("roi", { precision: 8, scale: 2 }).default("0"),
  totalProfit: decimal("totalProfit", { precision: 10, scale: 2 }).default("0"),
  streak: int("streak").default(0),
  rank: int("rank"),
  badge: varchar("badge", { length: 32 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type LeaderboardEntry = typeof leaderboard.$inferSelect;

// ─── Subscription Orders ──────────────────────────────────────────────────────
export const subscriptionOrders = mysqlTable("subscription_orders", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 128 }),
  tier: mysqlEnum("tier", [
    "trial",
    "credit",
    "daily",
    "monthly",
    "yearly",
  ]).notNull(),
  status: mysqlEnum("status", ["pending", "active", "cancelled", "expired"])
    .default("pending")
    .notNull(),
  amountCents: int("amountCents").notNull(),
  currency: varchar("currency", { length: 8 }).default("usd").notNull(),
  startsAt: timestamp("startsAt"),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SubscriptionOrder = typeof subscriptionOrders.$inferSelect;

// ─── Notifications ────────────────────────────────────────────────────────────
export const notifications = mysqlTable("notifications", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  type: mysqlEnum("type", [
    "daily_picks",
    "subscription",
    "performance",
    "system",
  ]).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  message: text("message").notNull(),
  isRead: boolean("isRead").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;

// ─── Pick Stats ───────────────────────────────────────────────────────────────
export const pickStats = mysqlTable("pick_stats", {
  id: int("id").autoincrement().primaryKey(),
  sportKey: varchar("sportKey", { length: 32 }).notNull(),
  period: varchar("period", { length: 16 }).notNull(),
  totalPicks: int("totalPicks").default(0).notNull(),
  wins: int("wins").default(0).notNull(),
  losses: int("losses").default(0).notNull(),
  pushes: int("pushes").default(0).notNull(),
  winRate: decimal("winRate", { precision: 5, scale: 2 }),
  roi: decimal("roi", { precision: 8, scale: 2 }),
  avgConfidence: decimal("avgConfidence", { precision: 5, scale: 2 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PickStat = typeof pickStats.$inferSelect;

// ─── Pick Feedback ────────────────────────────────────────────────────────────
export const pickFeedback = mysqlTable("pick_feedback", {
  id: int("id").autoincrement().primaryKey(),
  pickId: int("pickId").notNull(),
  userId: int("userId").notNull(),
  rating: int("rating").notNull(), // 1-5 stars
  comment: text("comment"),
  sentiment: mysqlEnum("sentiment", ["positive", "neutral", "negative"])
    .default("neutral")
    .notNull(),
  wasHelpful: boolean("wasHelpful"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PickFeedback = typeof pickFeedback.$inferSelect;
export type InsertPickFeedback = typeof pickFeedback.$inferInsert;

// ─── Notification Preferences ────────────────────────────────────────────────
export const notificationPreferences = mysqlTable("notification_preferences", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  // Email notifications
  emailEnabled: boolean("emailEnabled").default(true).notNull(),
  emailDailyPicks: boolean("emailDailyPicks").default(true).notNull(),
  emailDailyDigest: boolean("emailDailyDigest").default(true).notNull(),
  emailSubscriptionConfirm: boolean("emailSubscriptionConfirm")
    .default(true)
    .notNull(),
  emailLoginAlert: boolean("emailLoginAlert").default(false).notNull(),
  emailPerformanceSummary: boolean("emailPerformanceSummary")
    .default(true)
    .notNull(),
  emailDigestTime: varchar("emailDigestTime", { length: 8 })
    .default("08:00")
    .notNull(), // HH:MM format
  // SMS notifications
  smsEnabled: boolean("smsEnabled").default(false).notNull(),
  smsPhone: varchar("smsPhone", { length: 32 }),
  smsDailyPicks: boolean("smsDailyPicks").default(false).notNull(),
  smsDailyDigest: boolean("smsDailyDigest").default(false).notNull(),
  smsSubscriptionConfirm: boolean("smsSubscriptionConfirm")
    .default(false)
    .notNull(),
  smsLoginAlert: boolean("smsLoginAlert").default(false).notNull(),
  // In-app notifications
  inAppEnabled: boolean("inAppEnabled").default(true).notNull(),
  inAppDailyPicks: boolean("inAppDailyPicks").default(true).notNull(),
  inAppPerformance: boolean("inAppPerformance").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type NotificationPreference =
  typeof notificationPreferences.$inferSelect;
export type InsertNotificationPreference =
  typeof notificationPreferences.$inferInsert;

// ─── Notification Logs ────────────────────────────────────────────────────────
export const notificationLogs = mysqlTable("notification_logs", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  channel: mysqlEnum("channel", ["email", "sms", "in_app"]).notNull(),
  type: mysqlEnum("type", [
    "login_alert",
    "subscription_confirm",
    "daily_picks",
    "daily_digest",
    "performance_summary",
    "system",
  ]).notNull(),
  recipient: varchar("recipient", { length: 320 }), // email or phone
  subject: varchar("subject", { length: 256 }),
  status: mysqlEnum("status", ["sent", "failed", "pending"])
    .default("pending")
    .notNull(),
  errorMessage: text("errorMessage"),
  sentAt: timestamp("sentAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type NotificationLog = typeof notificationLogs.$inferSelect;
export type InsertNotificationLog = typeof notificationLogs.$inferInsert;

// ─── Promo Codes ──────────────────────────────────────────────────────────────
export const promoCodes = mysqlTable("promo_codes", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 32 }).unique().notNull(),
  discountType: mysqlEnum("discountType", ["percentage", "fixed"]).notNull(),
  discountValue: decimal("discountValue", { precision: 5, scale: 2 }).notNull(),
  tier: mysqlEnum("tier", ["daily", "monthly", "yearly", "all"]).notNull(),
  maxUses: int("maxUses"),
  currentUses: int("currentUses").default(0).notNull(),
  expiresAt: timestamp("expiresAt"),
  source: varchar("source", { length: 64 }), // "twitter", "email", "reddit", "affiliate", "launch"
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type PromoCode = typeof promoCodes.$inferSelect;
export type InsertPromoCode = typeof promoCodes.$inferInsert;

// ─── Promo Code Usage Tracking ────────────────────────────────────────────────
export const promoCodeUsage = mysqlTable("promo_code_usage", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  codeId: int("codeId").notNull(),
  originalPrice: decimal("originalPrice", {
    precision: 10,
    scale: 2,
  }).notNull(),
  discountAmount: decimal("discountAmount", {
    precision: 10,
    scale: 2,
  }).notNull(),
  finalPrice: decimal("finalPrice", { precision: 10, scale: 2 }).notNull(),
  stripeSessionId: varchar("stripeSessionId", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PromoCodeUsage = typeof promoCodeUsage.$inferSelect;
export type InsertPromoCodeUsage = typeof promoCodeUsage.$inferInsert;

// ─── Referral System ──────────────────────────────────────────────────────────
export const referralCodes = mysqlTable("referral_codes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  code: varchar("code", { length: 32 }).unique().notNull(),
  discountPercentage: int("discountPercentage").default(10).notNull(),
  maxRedemptions: int("maxRedemptions"),
  currentRedemptions: int("currentRedemptions").default(0).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ReferralCode = typeof referralCodes.$inferSelect;
export type InsertReferralCode = typeof referralCodes.$inferInsert;

// ─── Referrals (tracking who referred whom) ────────────────────────────────
export const referrals = mysqlTable("referrals", {
  id: int("id").autoincrement().primaryKey(),
  referrerId: int("referrerId").notNull(),
  referredUserId: int("referredUserId").notNull(),
  referralCodeId: int("referralCodeId").notNull(),
  status: mysqlEnum("status", ["pending", "active", "cancelled"])
    .default("pending")
    .notNull(),
  discountApplied: decimal("discountApplied", {
    precision: 10,
    scale: 2,
  }).default("0"),
  commissionEarned: decimal("commissionEarned", {
    precision: 10,
    scale: 2,
  }).default("0"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Referral = typeof referrals.$inferSelect;
export type InsertReferral = typeof referrals.$inferInsert;

// ─── Referral Rewards ─────────────────────────────────────────────────────
export const referralRewards = mysqlTable("referral_rewards", {
  id: int("id").autoincrement().primaryKey(),
  referrerId: int("referrerId").notNull(),
  referralId: int("referralId").notNull(),
  rewardType: mysqlEnum("rewardType", [
    "commission",
    "bonus_credit",
    "subscription_extension",
  ]).notNull(),
  rewardAmount: decimal("rewardAmount", { precision: 10, scale: 2 }).notNull(),
  rewardValue: varchar("rewardValue", { length: 64 }),
  status: mysqlEnum("status", ["pending", "earned", "claimed"])
    .default("pending")
    .notNull(),
  claimedAt: timestamp("claimedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ReferralReward = typeof referralRewards.$inferSelect;
export type InsertReferralReward = typeof referralRewards.$inferInsert;

// ─── Arbitrage Opportunities ──────────────────────────────────────────────────
export const arbitrageOpportunities = mysqlTable("arbitrage_opportunities", {
  id: int("id").autoincrement().primaryKey(),
  eventId: varchar("eventId", { length: 64 }).notNull(),
  sport: varchar("sport", { length: 32 }).notNull(),
  league: varchar("league", { length: 32 }).notNull(),
  matchup: varchar("matchup", { length: 256 }).notNull(),
  eventTime: timestamp("eventTime").notNull(),

  // Arbitrage details
  bookA: varchar("bookA", { length: 64 }).notNull(), // e.g., "DraftKings"
  bookB: varchar("bookB", { length: 64 }).notNull(), // e.g., "FanDuel"

  // Outcome A (e.g., Team 1 to win)
  outcomeA: varchar("outcomeA", { length: 256 }).notNull(),
  oddsA: decimal("oddsA", { precision: 6, scale: 2 }).notNull(), // American odds
  impliedProbabilityA: decimal("impliedProbabilityA", {
    precision: 5,
    scale: 4,
  }).notNull(),

  // Outcome B (e.g., Team 2 to win)
  outcomeB: varchar("outcomeB", { length: 256 }).notNull(),
  oddsB: decimal("oddsB", { precision: 6, scale: 2 }).notNull(),
  impliedProbabilityB: decimal("impliedProbabilityB", {
    precision: 5,
    scale: 4,
  }).notNull(),

  // Arbitrage metrics
  totalImpliedProbability: decimal("totalImpliedProbability", {
    precision: 5,
    scale: 4,
  }).notNull(),
  arbitragePercentage: decimal("arbitragePercentage", {
    precision: 5,
    scale: 4,
  }).notNull(), // e.g., 0.0245 = 2.45%
  profitPercentage: decimal("profitPercentage", {
    precision: 5,
    scale: 4,
  }).notNull(),

  // Stake calculation (for $100 total investment)
  stakeA: decimal("stakeA", { precision: 8, scale: 2 }).notNull(),
  stakeB: decimal("stakeB", { precision: 8, scale: 2 }).notNull(),
  guaranteedProfit: decimal("guaranteedProfit", {
    precision: 8,
    scale: 2,
  }).notNull(),

  // Status
  isActive: boolean("isActive").default(true).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),

  // Metadata
  source: varchar("source", { length: 64 }).default("api").notNull(),
  lastUpdated: timestamp("lastUpdated").defaultNow().onUpdateNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ArbitrageOpportunity = typeof arbitrageOpportunities.$inferSelect;
export type InsertArbitrageOpportunity =
  typeof arbitrageOpportunities.$inferInsert;

// ─── User Arbitrage Trades ────────────────────────────────────────────────────
export const userArbitrageTrades = mysqlTable("user_arbitrage_trades", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  arbitrageId: int("arbitrageId").notNull(),

  // Trade details
  stakeA: decimal("stakeA", { precision: 8, scale: 2 }).notNull(),
  stakeB: decimal("stakeB", { precision: 8, scale: 2 }).notNull(),
  totalStake: decimal("totalStake", { precision: 8, scale: 2 }).notNull(),

  // Execution
  bookABetId: varchar("bookABetId", { length: 128 }),
  bookBBetId: varchar("bookBBetId", { length: 128 }),
  executedAt: timestamp("executedAt"),

  // Results
  resultA: mysqlEnum("resultA", ["pending", "won", "lost", "void"])
    .default("pending")
    .notNull(),
  resultB: mysqlEnum("resultB", ["pending", "won", "lost", "void"])
    .default("pending")
    .notNull(),
  winningsA: decimal("winningsA", { precision: 8, scale: 2 }),
  winningsB: decimal("winningsB", { precision: 8, scale: 2 }),
  totalWinnings: decimal("totalWinnings", { precision: 8, scale: 2 }),
  actualProfit: decimal("actualProfit", { precision: 8, scale: 2 }),

  // Status
  status: mysqlEnum("status", ["pending", "executed", "completed", "failed"])
    .default("pending")
    .notNull(),
  notes: text("notes"),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserArbitrageTrade = typeof userArbitrageTrades.$inferSelect;
export type InsertUserArbitrageTrade = typeof userArbitrageTrades.$inferInsert;

// ─── OddsHarvester Cache ─────────────────────────────────────────────────────
// Caches the last successful OddsHarvester scrape per sport to avoid re-scraping
// if the next cron run hits the API while a scrape is in progress (60–120s).
export const oddsHarvesterCache = mysqlTable("odds_harvester_cache", {
  id: int("id").autoincrement().primaryKey(),
  sport: varchar("sport", { length: 32 }).notNull().unique(), // e.g., "basketball"
  data: json("data").notNull(), // Serialized BookmakerOdds[] array
  scrapedAt: timestamp("scrapedAt").notNull(),
  expiresAt: timestamp("expiresAt").notNull(), // TTL: 5 minutes (matches cron interval)
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type OddsHarvesterCache = typeof oddsHarvesterCache.$inferSelect;
export type InsertOddsHarvesterCache = typeof oddsHarvesterCache.$inferInsert;

// ─── Push Subscriptions ───────────────────────────────────────────────────────
export const pushSubscriptions = mysqlTable(
  "push_subscriptions",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: varchar("auth", { length: 256 }).notNull(),
    userAgent: varchar("userAgent", { length: 512 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("idx_push_subs_user").on(table.userId)]
);
export type PushSubscription = typeof pushSubscriptions.$inferSelect;
export type InsertPushSubscription = typeof pushSubscriptions.$inferInsert;

// ─── Story Exports ───────────────────────────────────────────────────────────
// Tracks all generated Instagram story images for history and analytics
export const storyExports = mysqlTable(
  "story_exports",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId"),
    pickId: int("pickId"),
    sport: varchar("sport", { length: 32 }).notNull(),
    homeTeam: varchar("homeTeam", { length: 128 }).notNull(),
    awayTeam: varchar("awayTeam", { length: 128 }).notNull(),
    recommendation: varchar("recommendation", { length: 256 }).notNull(),
    odds: int("odds"),
    confidenceScore: int("confidenceScore").notNull(),
    pickType: varchar("pickType", { length: 64 }).notNull(),
    aiAnalysis: text("aiAnalysis"),
    result: mysqlEnum("result", ["win", "loss", "push", "pending"])
      .default("pending")
      .notNull(),
    s3Url: varchar("s3Url", { length: 512 }),
    s3Key: varchar("s3Key", { length: 512 }),
    // imageBase64 removed — use S3 URL instead for efficiency
    generatedAt: timestamp("generatedAt").defaultNow().notNull(),
    postedToInstagram: boolean("postedToInstagram").default(false).notNull(),
    postedAt: timestamp("postedAt"),
    instagramPostId: varchar("instagramPostId", { length: 128 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_story_exports_user").on(table.userId),
    index("idx_story_exports_pick").on(table.pickId),
    index("idx_story_exports_date").on(table.generatedAt),
  ]
);

export type StoryExport = typeof storyExports.$inferSelect;
export type InsertStoryExport = typeof storyExports.$inferInsert;

// ─── Scheduled Stories ─────────────────────────────────────────────────────────
export const storyScheduled = mysqlTable(
  "story_scheduled",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    storyExportId: int("storyExportId"),
    sport: varchar("sport", { length: 32 }).notNull(),
    homeTeam: varchar("homeTeam", { length: 128 }).notNull(),
    awayTeam: varchar("awayTeam", { length: 128 }).notNull(),
    recommendation: varchar("recommendation", { length: 256 }).notNull(),
    confidenceScore: int("confidenceScore").notNull(),
    pickType: varchar("pickType", { length: 64 }).notNull(),
    aiAnalysis: text("aiAnalysis"),
    templateId: varchar("templateId", { length: 64 })
      .default("default")
      .notNull(),
    scheduledTime: timestamp("scheduledTime").notNull(),
    status: mysqlEnum("status", ["pending", "posted", "failed", "cancelled"])
      .default("pending")
      .notNull(),
    postedAt: timestamp("postedAt"),
    failureReason: text("failureReason"),
    instagramPostId: varchar("instagramPostId", { length: 128 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_story_scheduled_user").on(table.userId),
    index("idx_story_scheduled_time").on(table.scheduledTime),
    index("idx_story_scheduled_status").on(table.status),
  ]
);

export type StoryScheduled = typeof storyScheduled.$inferSelect;
export type InsertStoryScheduled = typeof storyScheduled.$inferInsert;

// ─── Blog Posts ───────────────────────────────────────────────────────────────
export const blogPosts = mysqlTable(
  "blog_posts",
  {
    id: int("id").autoincrement().primaryKey(),
    title: varchar("title", { length: 256 }).notNull(),
    slug: varchar("slug", { length: 256 }).notNull().unique(),
    excerpt: text("excerpt"),
    content: text("content").notNull(),
    contentHtml: text("contentHtml"),
    heroImage: varchar("heroImage", { length: 512 }),
    seoDescription: varchar("seoDescription", { length: 160 }),
    jsonLd: text("jsonLd"),
    faqJsonLd: text("faqJsonLd"),
    source: mysqlEnum("source", ["babylovegrowth", "manual", "ai-generated"])
      .default("babylovegrowth")
      .notNull(),
    sourceArticleId: varchar("sourceArticleId", { length: 128 }),
    status: mysqlEnum("status", ["draft", "published", "archived"])
      .default("draft")
      .notNull(),
    tags: varchar("tags", { length: 512 }),
    publishedAt: timestamp("publishedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_blog_slug").on(table.slug),
    index("idx_blog_status").on(table.status),
    index("idx_blog_published").on(table.publishedAt),
    index("idx_blog_source").on(table.source),
  ]
);

export type BlogPost = typeof blogPosts.$inferSelect;
export type InsertBlogPost = typeof blogPosts.$inferInsert;

// ─── Newsletter Subscribers ────────────────────────────────────────────────────
export const newsletterSubscribers = mysqlTable(
  "newsletter_subscribers",
  {
    id: int("id").autoincrement().primaryKey(),
    email: varchar("email", { length: 320 }).notNull().unique(),
    source: varchar("source", { length: 64 }).default("blog").notNull(),
    status: mysqlEnum("status", ["active", "unsubscribed"])
      .default("active")
      .notNull(),
    welcomeSentAt: timestamp("welcomeSentAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("idx_newsletter_email").on(table.email),
    index("idx_newsletter_status").on(table.status),
  ]
);

export type NewsletterSubscriber = typeof newsletterSubscribers.$inferSelect;
export type InsertNewsletterSubscriber =
  typeof newsletterSubscribers.$inferInsert;

// ─── Odds Snapshots (line history archive — the moat) ────────────────────────
// Stores every odds fetch keyed by event_id + bookmaker + market_key.
// stampClosingLines reads the latest row before commence_time to fill CLV.
export const oddsSnapshots = mysqlTable(
  "odds_snapshots",
  {
    id: int("id").autoincrement().primaryKey(),
    eventId: varchar("eventId", { length: 64 }).notNull(),
    sportKey: varchar("sportKey", { length: 32 }).notNull(),
    homeTeam: varchar("homeTeam", { length: 128 }).notNull(),
    awayTeam: varchar("awayTeam", { length: 128 }).notNull(),
    commenceTime: timestamp("commenceTime").notNull(),
    bookmaker: varchar("bookmaker", { length: 64 }).notNull(),
    marketKey: varchar("marketKey", { length: 32 }).notNull().default("h2h"),
    outcomesJson: text("outcomesJson").notNull(),
    snapshotAt: timestamp("snapshotAt").defaultNow().notNull(),
  },
  table => [
    index("idx_snapshots_event_book").on(
      table.eventId,
      table.bookmaker,
      table.marketKey
    ),
    index("idx_snapshots_sport_time").on(table.sportKey, table.snapshotAt),
    index("idx_snapshots_event_time").on(table.eventId, table.snapshotAt),
  ]
);
export type OddsSnapshot = typeof oddsSnapshots.$inferSelect;
export type InsertOddsSnapshot = typeof oddsSnapshots.$inferInsert;

// ─── API Keys ──────────────────────────────────────────────────────────────
export const apiKeys = mysqlTable(
  "api_keys",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    keyHash: varchar("keyHash", { length: 128 }).notNull().unique(),
    keyPrefix: varchar("keyPrefix", { length: 16 }).notNull(),
    name: varchar("name", { length: 64 }).notNull().default("Default"),
    tier: varchar("tier", { length: 16 }).notNull().default("basic"),
    requestsToday: int("requestsToday").notNull().default(0),
    requestsTotal: int("requestsTotal").notNull().default(0),
    lastUsedAt: timestamp("lastUsedAt"),
    revokedAt: timestamp("revokedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("idx_api_keys_user").on(table.userId),
    index("idx_api_keys_hash").on(table.keyHash),
  ]
);
export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = typeof apiKeys.$inferInsert;

// ─── AI review grants ────────────────────────────────────────────────────────
// Time-boxed, read-only grants for internal agent review. These do not alter
// subscription, admin, billing, wallet, or betting permissions.
export const aiReviewGrants = mysqlTable(
  "ai_review_grants",
  {
    id: int("id").autoincrement().primaryKey(),
    grantId: varchar("grantId", { length: 64 }).notNull().unique(),
    subjectUserId: int("subjectUserId").references(() => users.id, {
      onDelete: "cascade",
    }),
    issuedBy: int("issuedBy")
      .notNull()
      .references(() => users.id),
    reason: text("reason").notNull(),
    dataClass: mysqlEnum("dataClass", ["synthetic", "sanitized"])
      .notNull()
      .default("synthetic"),
    scopesJson: text("scopesJson").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    revokedAt: timestamp("revokedAt"),
    revokedBy: int("revokedBy").references(() => users.id),
    lastUsedAt: timestamp("lastUsedAt"),
    useCount: int("useCount").notNull().default(0),
  },
  table => [
    index("idx_ai_review_subject").on(table.subjectUserId),
    index("idx_ai_review_expiry").on(table.expiresAt),
  ]
);
export type AiReviewGrant = typeof aiReviewGrants.$inferSelect;
export type InsertAiReviewGrant = typeof aiReviewGrants.$inferInsert;

export const aiReviewAudit = mysqlTable(
  "ai_review_audit",
  {
    id: int("id").autoincrement().primaryKey(),
    grantId: int("grantId")
      .notNull()
      .references(() => aiReviewGrants.id, { onDelete: "cascade" }),
    actorUserId: int("actorUserId").references(() => users.id),
    procedure: varchar("procedure", { length: 128 }).notNull(),
    dataClass: mysqlEnum("dataClass", ["synthetic", "sanitized"])
      .notNull()
      .default("synthetic"),
    outcome: mysqlEnum("outcome", [
      "allowed",
      "denied",
      "expired",
      "revoked",
    ]).notNull(),
    redacted: boolean("redacted").notNull().default(true),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("idx_ai_review_audit_grant").on(table.grantId)]
);
export type AiReviewAudit = typeof aiReviewAudit.$inferSelect;
export type InsertAiReviewAudit = typeof aiReviewAudit.$inferInsert;

// ─── Announcements ────────────────────────────────────────────────────────────
export const announcements = mysqlTable(
  "announcements",
  {
    id: int("id").autoincrement().primaryKey(),
    title: varchar("title", { length: 256 }).notNull(),
    body: text("body").notNull(),
    type: mysqlEnum("type", ["info", "warning", "success", "promo"])
      .notNull()
      .default("info"),
    ctaText: varchar("ctaText", { length: 64 }),
    ctaUrl: varchar("ctaUrl", { length: 512 }),
    isActive: boolean("isActive").notNull().default(true),
    startsAt: timestamp("startsAt").defaultNow().notNull(),
    endsAt: timestamp("endsAt"),
    createdBy: int("createdBy").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("idx_announcements_active").on(table.isActive)]
);
export type Announcement = typeof announcements.$inferSelect;
export type InsertAnnouncement = typeof announcements.$inferInsert;

// ─── User Alerts ──────────────────────────────────────────────────────────────
export const userAlerts = mysqlTable(
  "user_alerts",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: mysqlEnum("type", [
      "pick_result",
      "line_movement",
      "promo",
      "system",
      "broadcast",
    ]).notNull(),
    title: varchar("title", { length: 256 }).notNull(),
    body: text("body").notNull(),
    pickId: int("pickId"),
    actionUrl: varchar("actionUrl", { length: 512 }),
    isRead: boolean("isRead").notNull().default(false),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [
    index("idx_user_alerts_user").on(table.userId),
    index("idx_user_alerts_unread").on(table.userId, table.isRead),
  ]
);
export type UserAlert = typeof userAlerts.$inferSelect;
export type InsertUserAlert = typeof userAlerts.$inferInsert;

// User Pick Tracking (Favorites/Bookmarks)
export const userPickTracking = mysqlTable(
  "user_pick_tracking",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pickId: int("pickId")
      .notNull()
      .references(() => picks.id, { onDelete: "cascade" }),
    notes: text("notes"),
    addedAt: timestamp("addedAt").defaultNow().notNull(),
  },
  table => [
    index("idx_tracking_user").on(table.userId),
    index("idx_tracking_pick").on(table.pickId),
    index("idx_tracking_user_pick").on(table.userId, table.pickId),
  ]
);

export type UserPickTracking = typeof userPickTracking.$inferSelect;
export type InsertUserPickTracking = typeof userPickTracking.$inferInsert;

// ─── Directory Submissions Tracker ───────────────────────────────────────────
export const directorySubmissions = mysqlTable(
  "directory_submissions",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 256 }).notNull(),
    url: varchar("url", { length: 512 }).notNull(),
    tier: mysqlEnum("tier", [
      "tier1",
      "tier2",
      "tier3",
      "tier4",
      "reddit",
      "guest_post",
    ]).notNull(),
    domainAuthority: int("domainAuthority"),
    status: mysqlEnum("status", [
      "not_started",
      "in_progress",
      "submitted",
      "verified",
      "rejected",
    ])
      .notNull()
      .default("not_started"),
    notes: text("notes"),
    submittedAt: timestamp("submittedAt"),
    verifiedAt: timestamp("verifiedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_dir_sub_status").on(table.status),
    index("idx_dir_sub_tier").on(table.tier),
  ]
);
export type DirectorySubmission = typeof directorySubmissions.$inferSelect;
export type InsertDirectorySubmission =
  typeof directorySubmissions.$inferInsert;

// ─── Odds API Cache (L2 persistent cache) ────────────────────────────────────
export const oddsApiCacheEntries = mysqlTable("odds_api_cache_entries", {
  id: int("id").autoincrement().primaryKey(),
  cacheKey: varchar("cacheKey", { length: 512 }).notNull().unique(),
  data: json("data").notNull(),
  fetchedAt: timestamp("fetchedAt").notNull(),
  ttlMs: int("ttlMs").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type OddsApiCacheEntry = typeof oddsApiCacheEntries.$inferSelect;

// ─── Odds API Quota Log ──────────────────────────────────────────────────────
export const oddsApiQuotaLog = mysqlTable(
  "odds_api_quota_log",
  {
    id: int("id").autoincrement().primaryKey(),
    usedCount: int("usedCount").notNull(),
    remainingCount: int("remainingCount").notNull(),
    recordedAt: timestamp("recordedAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => [index("idx_quota_recorded_at").on(table.recordedAt)]
);
export type OddsApiQuotaLog = typeof oddsApiQuotaLog.$inferSelect;

// User-owned live odds filter presets. Browser storage remains the anonymous fallback.
export const liveOddsPresets = mysqlTable(
  "live_odds_presets",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    config: json("config").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_live_odds_presets_user_updated").on(
      table.userId,
      table.updatedAt
    ),
  ]
);
export type LiveOddsPreset = typeof liveOddsPresets.$inferSelect;

// User planning records only. Never sportsbook orders or platform pick-ledger edits.
export const pickOrganizerPlans = mysqlTable(
  "pick_organizer_plans",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    title: varchar("title", { length: 120 }).notNull(),
    kind: mysqlEnum("kind", ["pick", "parlay", "trade"]).notNull(),
    status: mysqlEnum("status", ["draft", "ready", "archived"])
      .default("draft")
      .notNull(),
    sport: varchar("sport", { length: 32 }).notNull(),
    eventAt: timestamp("eventAt"),
    stake: decimal("stake", { precision: 12, scale: 2 }).notNull(),
    notes: text("notes").notNull(),
    legs: json("legs")
      .$type<import("../shared/pickOrganizer").OrganizerPlanInput["legs"]>()
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => [
    index("idx_organizer_user_updated").on(table.userId, table.updatedAt),
  ]
);

// ─── Immutable player-prop research ledger ────────────────────────────────────
// These tables preserve point-in-time evidence. They are append-only by contract;
// corrections are new settlement rows, never edits to historical records.
export const propMarketSnapshots = mysqlTable(
  "prop_market_snapshots",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    provider: varchar("provider", { length: 64 }).notNull(),
    providerRecordId: varchar("provider_record_id", { length: 128 }),
    eventId: varchar("event_id", { length: 128 }).notNull(),
    sportKey: varchar("sport_key", { length: 32 }).notNull(),
    playerId: varchar("player_id", { length: 128 }).notNull(),
    playerName: varchar("player_name", { length: 128 }).notNull(),
    marketKey: varchar("market_key", { length: 64 }).notNull(),
    periodKey: varchar("period_key", { length: 32 })
      .default("full_game")
      .notNull(),
    lineValue: decimal("line_value", { precision: 10, scale: 3 }).notNull(),
    side: varchar("side", { length: 8 }).notNull(),
    americanOdds: int("american_odds").notNull(),
    bookmaker: varchar("bookmaker", { length: 64 }).notNull(),
    jurisdiction: varchar("jurisdiction", { length: 32 }),
    sourceUpdatedAt: datetime("source_updated_at", { mode: "date", fsp: 3 }),
    fetchedAt: datetime("fetched_at", { mode: "date", fsp: 3 }).notNull(),
    eventStartAt: datetime("event_start_at", {
      mode: "date",
      fsp: 3,
    }).notNull(),
    rawPayloadSha256: varchar("raw_payload_sha256", { length: 64 }),
    verificationStatus: varchar("verification_status", { length: 24 })
      .default("unverified")
      .notNull(),
  },
  table => [
    index("idx_prop_snapshot_event_market_time").on(
      table.eventId,
      table.marketKey,
      table.fetchedAt
    ),
    index("idx_prop_snapshot_player_time").on(table.playerId, table.fetchedAt),
    index("idx_prop_snapshot_provider_record").on(
      table.provider,
      table.providerRecordId
    ),
  ]
);
export type PropMarketSnapshot = typeof propMarketSnapshots.$inferSelect;
export type InsertPropMarketSnapshot = typeof propMarketSnapshots.$inferInsert;

export const propPredictionRecords = mysqlTable(
  "prop_prediction_records",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    predictionKey: varchar("prediction_key", { length: 160 }).notNull(),
    eventId: varchar("event_id", { length: 128 }).notNull(),
    sportKey: varchar("sport_key", { length: 32 }).notNull(),
    playerId: varchar("player_id", { length: 128 }).notNull(),
    marketKey: varchar("market_key", { length: 64 }).notNull(),
    periodKey: varchar("period_key", { length: 32 })
      .default("full_game")
      .notNull(),
    lineValue: decimal("line_value", { precision: 10, scale: 3 }).notNull(),
    selection: varchar("selection", { length: 8 }).notNull(),
    modelVersion: varchar("model_version", { length: 64 }).notNull(),
    featureCutoffAt: datetime("feature_cutoff_at", {
      mode: "date",
      fsp: 3,
    }).notNull(),
    predictedAt: datetime("predicted_at", { mode: "date", fsp: 3 }).notNull(),
    eventStartAt: datetime("event_start_at", {
      mode: "date",
      fsp: 3,
    }).notNull(),
    pOver: decimal("p_over", { precision: 9, scale: 8 }).notNull(),
    pUnder: decimal("p_under", { precision: 9, scale: 8 }).notNull(),
    pPush: decimal("p_push", { precision: 9, scale: 8 }).default("0").notNull(),
    offeredAmericanOdds: int("offered_american_odds"),
    bookmaker: varchar("bookmaker", { length: 64 }),
    sourceSnapshotId: bigint("source_snapshot_id", {
      mode: "number",
      unsigned: true,
    }),
    featurePayload: json("feature_payload")
      .$type<Record<string, unknown>>()
      .notNull(),
    featurePayloadSha256: varchar("feature_payload_sha256", {
      length: 64,
    }).notNull(),
    createdAt: datetime("created_at", { mode: "date", fsp: 3 })
      .default(sql`CURRENT_TIMESTAMP(3)`)
      .notNull(),
  },
  table => [
    uniqueIndex("uq_prop_prediction_key").on(table.predictionKey),
    index("idx_prop_prediction_time_event").on(
      table.predictedAt,
      table.eventId
    ),
    index("idx_prop_prediction_player_market").on(
      table.playerId,
      table.marketKey,
      table.predictedAt
    ),
  ]
);
export type PropPredictionRecord = typeof propPredictionRecords.$inferSelect;
export type InsertPropPredictionRecord =
  typeof propPredictionRecords.$inferInsert;

export const propSettlements = mysqlTable(
  "prop_settlements",
  {
    id: bigint("id", { mode: "number", unsigned: true })
      .autoincrement()
      .primaryKey(),
    predictionKey: varchar("prediction_key", { length: 160 }).notNull(),
    eventId: varchar("event_id", { length: 128 }).notNull(),
    settledAt: datetime("settled_at", { mode: "date", fsp: 3 }).notNull(),
    actualValue: decimal("actual_value", { precision: 10, scale: 3 }),
    outcome: varchar("outcome", { length: 12 }).notNull(),
    settlementSource: varchar("settlement_source", { length: 64 }).notNull(),
    settlementSourceRecordId: varchar("settlement_source_record_id", {
      length: 128,
    }),
    rulesVersion: varchar("rules_version", { length: 64 }).notNull(),
    correctionOfId: bigint("correction_of_id", {
      mode: "number",
      unsigned: true,
    }),
  },
  table => [
    uniqueIndex("uq_prop_settlement_source").on(
      table.predictionKey,
      table.settlementSource,
      table.settlementSourceRecordId
    ),
    index("idx_prop_settlement_event_time").on(table.eventId, table.settledAt),
  ]
);
export type PropSettlement = typeof propSettlements.$inferSelect;
export type InsertPropSettlement = typeof propSettlements.$inferInsert;
