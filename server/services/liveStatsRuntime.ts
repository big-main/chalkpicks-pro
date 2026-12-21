import { BallDontLieLiveStatsProvider } from "./ballDontLieLiveStatsProvider";
import { LiveStatsCoordinator } from "./liveStatsCoordinator";
import { TheOddsApiLiveOddsProvider } from "./theOddsApiLiveOddsProvider";

const statsProvider = new BallDontLieLiveStatsProvider();
const oddsProvider = new TheOddsApiLiveOddsProvider();

export const liveStatsRuntime = new LiveStatsCoordinator(
  statsProvider,
  oddsProvider
);

export function getLiveStatsRuntime() {
  return liveStatsRuntime;
}
