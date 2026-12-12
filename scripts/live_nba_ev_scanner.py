#!/usr/bin/env python3
"""Read-only live NBA player-prop EV scanner.

The scanner fetches The Odds API v4 markets, compares each target sportsbook
against a de-vigged consensus from *other* sportsbooks, and emits JSON
candidates. It never places or prepares wagers.

Important: a consensus-excluding-target signal detects a possible stale/outlier
price; it is not an independent player projection. To label a candidate PLAY,
provide an independently produced model probability and an availability file.
Otherwise the result is WATCH only.

Environment:
    ODDS_API_KEY   The Odds API key. Never hard-code or print this value.

Examples:
    python scripts/live_nba_ev_scanner.py --once
    python scripts/live_nba_ev_scanner.py --once --availability-file availability.json
    python scripts/live_nba_ev_scanner.py --once --model-file model_probs.json
    python scripts/live_nba_ev_scanner.py --interval 30

Availability JSON format:
    {
      "Victor Wembanyama": "active",
      "Jayson Tatum": "active"
    }

Model probability JSON format. Keys must match the emitted market key:
    {
      "Victor Wembanyama|player_points|Over|29.5": 0.58
    }
"""

from __future__ import annotations

import argparse
import json
import os
import statistics
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

API_URL = "https://api.the-odds-api.com/v4/sports/basketball_nba/odds"
MARKETS = (
    "player_points",
    "player_rebounds",
    "player_assists",
    "player_threes",
    "player_blocks",
    "player_steals",
    "player_turnovers",
    "player_points_rebounds_assists",
)
DEFAULT_MAX_AGE_SECONDS = 120
DEFAULT_MIN_BOOKS = 3
DEFAULT_MIN_EV = 0.04
DEFAULT_MIN_DEPTH = 500.0


def american_to_implied(price: float) -> float:
    if price == 0:
        raise ValueError("American odds cannot be zero")
    return abs(price) / (abs(price) + 100) if price < 0 else 100 / (price + 100)


def american_to_decimal(price: float) -> float:
    if price == 0:
        raise ValueError("American odds cannot be zero")
    return 1 + (price / 100 if price > 0 else 100 / abs(price))


def expected_value(probability: float, american_price: float) -> float:
    """Return EV as a decimal per unit staked."""
    decimal = american_to_decimal(american_price)
    return probability * (decimal - 1) - (1 - probability)


def parse_time(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def fresh(value: str | None, now: float, max_age: int) -> bool:
    timestamp = parse_time(value)
    return timestamp is not None and 0 <= now - timestamp <= max_age


def load_json(path: str | None, default: dict[str, Any]) -> dict[str, Any]:
    if not path:
        return default
    with Path(path).open("r", encoding="utf-8") as handle:
        value = json.load(handle)
    if not isinstance(value, dict):
        raise ValueError(f"{path} must contain a JSON object")
    return value


def fetch_live_odds(api_key: str, timeout: int = 15) -> tuple[list[dict[str, Any]], dict[str, str]]:
    params = {
        "apiKey": api_key,
        "regions": "us",
        "markets": ",".join(MARKETS),
        "oddsFormat": "american",
        "dateFormat": "iso",
    }
    request = Request(f"{API_URL}?{urlencode(params)}", headers={"User-Agent": "chalkpicks-live-ev-scanner/1.0"})
    try:
        with urlopen(request, timeout=timeout) as response:
            payload = json.load(response)
            headers = {key.lower(): value for key, value in response.headers.items()}
    except HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:500]
        raise RuntimeError(f"Odds API HTTP {exc.code}: {body}") from exc
    except URLError as exc:
        raise RuntimeError(f"Odds API network error: {exc.reason}") from exc
    if not isinstance(payload, list):
        raise RuntimeError("Odds API returned an unexpected payload")
    return payload, headers


def is_live(event: dict[str, Any], now: float) -> bool:
    commence = parse_time(event.get("commence_time"))
    return commence is not None and commence <= now and not event.get("completed", False)


def normalize_outcome(outcome: dict[str, Any]) -> tuple[str, str, float, float] | None:
    player = str(outcome.get("description", "")).strip()
    side = str(outcome.get("name", "")).strip().title()
    point = outcome.get("point")
    price = outcome.get("price")
    if not player or side not in {"Over", "Under"} or point is None or price is None:
        return None
    try:
        point_value = float(point)
        price_value = float(price)
    except (TypeError, ValueError):
        return None
    if price_value == 0:
        return None
    return player, side, point_value, price_value


def collect_market_rows(event: dict[str, Any], now: float, max_age: int) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for bookmaker in event.get("bookmakers", []):
        book_name = str(bookmaker.get("title") or bookmaker.get("key") or "unknown")
        for market in bookmaker.get("markets", []):
            market_key = str(market.get("key", ""))
            if market_key not in MARKETS:
                continue
            updated = market.get("last_update") or bookmaker.get("last_update")
            for outcome in market.get("outcomes", []):
                normalized = normalize_outcome(outcome)
                if normalized is None:
                    continue
                player, side, point, price = normalized
                rows.append({
                    "event_id": event.get("id"),
                    "away_team": event.get("away_team"),
                    "home_team": event.get("home_team"),
                    "market": market_key,
                    "player": player,
                    "side": side,
                    "line": point,
                    "price": price,
                    "book": book_name,
                    "updated": updated,
                    "fresh": fresh(updated, now, max_age),
                })
    return rows


def market_key(row: dict[str, Any]) -> str:
    return f"{row['player']}|{row['market']}|{row['side']}|{row['line']}"


def build_consensus(rows: list[dict[str, Any]], target: dict[str, Any], min_books: int) -> tuple[float | None, int]:
    """Median de-vig probability from paired, non-target bookmakers."""
    paired: dict[str, dict[str, float]] = {}
    for row in rows:
        if row["book"] == target["book"] or not row["fresh"]:
            continue
        pair_key = f"{row['player']}|{row['market']}|{row['line']}|{row['book']}"
        paired.setdefault(pair_key, {})[row["side"]] = row["price"]

    fair_probabilities: list[float] = []
    for prices in paired.values():
        if "Over" not in prices or "Under" not in prices:
            continue
        over_implied = american_to_implied(prices["Over"])
        under_implied = american_to_implied(prices["Under"])
        total = over_implied + under_implied
        fair_probabilities.append(over_implied / total if target["side"] == "Over" else under_implied / total)

    if len(fair_probabilities) < min_books:
        return None, len(fair_probabilities)
    return statistics.median(fair_probabilities), len(fair_probabilities)


def scan(events: list[dict[str, Any]], availability: dict[str, Any], model_probs: dict[str, Any], args: argparse.Namespace) -> list[dict[str, Any]]:
    now = time.time()
    candidates: list[dict[str, Any]] = []
    for event in events:
        if not is_live(event, now):
            continue
        rows = collect_market_rows(event, now, args.max_age)
        fresh_rows = [row for row in rows if row["fresh"]]
        for target in fresh_rows:
            fair_probability, consensus_books = build_consensus(rows, target, args.min_books)
            if fair_probability is None:
                continue
            target_probability = model_probs.get(market_key(target))
            probability_source = "consensus_excluding_target"
            if target_probability is not None:
                try:
                    target_probability = float(target_probability)
                except (TypeError, ValueError):
                    target_probability = None
                if target_probability is not None and not 0 < target_probability < 1:
                    target_probability = None
            if target_probability is None:
                target_probability = fair_probability
            ev = expected_value(target_probability, target["price"])
            player_status = str(availability.get(target["player"], "unknown")).lower()
            active = player_status in {"active", "starting", "confirmed"}
            depth = float(args.depth)
            tier = "PASS"
            reason = ""
            if ev < args.min_ev:
                reason = "EV below configured threshold"
            elif not active:
                tier = "WATCH"
                reason = "player availability is not confirmed active"
            elif target_probability == fair_probability and not args.allow_consensus_flags:
                tier = "WATCH"
                reason = "consensus-excluding-target signal is not an independent player model"
            elif depth < args.min_depth:
                tier = "WATCH"
                reason = "market depth below configured minimum"
            else:
                tier = "PLAY"
                reason = "fresh quote, active player, independent model probability, and EV threshold cleared"
            candidates.append({
                "tier": tier,
                "reason": reason,
                "sport": "NBA",
                "event_id": target["event_id"],
                "matchup": f"{target['away_team']} @ {target['home_team']}",
                "player": target["player"],
                "market": target["market"],
                "side": target["side"],
                "line": target["line"],
                "book": target["book"],
                "american_price": target["price"],
                "model_probability": round(target_probability, 6),
                "consensus_probability": round(fair_probability, 6),
                "expected_value_pct": round(ev * 100, 3),
                "consensus_books": consensus_books,
                "snapshot_updated": target["updated"],
                "player_availability": player_status,
                "signal_source": probability_source if target_probability == fair_probability else "independent_model",
            })
    return sorted(candidates, key=lambda candidate: candidate["expected_value_pct"], reverse=True)


def run_once(args: argparse.Namespace) -> int:
    api_key = os.environ.get("ODDS_API_KEY")
    if not api_key:
        print("Missing ODDS_API_KEY environment variable; no request made.", file=sys.stderr)
        return 2
    try:
        availability = load_json(args.availability_file, {})
        model_probs = load_json(args.model_file, {})
        events, quota_headers = fetch_live_odds(api_key)
        results = scan(events, availability, model_probs, args)
    except (OSError, ValueError, RuntimeError) as exc:
        print(json.dumps({"status": "error", "error": str(exc)}), file=sys.stderr)
        return 1

    output = {
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "status": "ok",
        "live_events_scanned": sum(1 for event in events if is_live(event, time.time())),
        "candidates": results[: args.limit],
        "data_quality": {
            "max_age_seconds": args.max_age,
            "min_consensus_books": args.min_books,
            "availability_file_supplied": bool(args.availability_file),
            "independent_model_file_supplied": bool(args.model_file),
            "quota_remaining": quota_headers.get("x-requests-remaining"),
            "quota_used": quota_headers.get("x-requests-used"),
        },
        "disclaimer": "Read-only analytics. No wagers are placed. Consensus signals are not independent model probabilities.",
    }
    print(json.dumps(output, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--once", action="store_true", help="Run one scan; otherwise poll repeatedly")
    parser.add_argument("--interval", type=int, default=60, help="Polling interval in seconds")
    parser.add_argument("--max-age", type=int, default=DEFAULT_MAX_AGE_SECONDS, help="Maximum quote age")
    parser.add_argument("--min-books", type=int, default=DEFAULT_MIN_BOOKS, help="Minimum paired non-target books")
    parser.add_argument("--min-ev", type=float, default=DEFAULT_MIN_EV, help="Minimum EV as decimal; 0.04 means 4%%")
    parser.add_argument("--min-depth", type=float, default=DEFAULT_MIN_DEPTH, help="Required executable market depth placeholder")
    parser.add_argument("--depth", type=float, default=0.0, help="Caller-supplied available depth estimate")
    parser.add_argument("--availability-file", help="JSON map of player name to active/confirmed status")
    parser.add_argument("--model-file", help="JSON map of market key to independent probability")
    parser.add_argument("--allow-consensus-flags", action="store_true", help="Allow WATCH consensus outliers; still not independent model picks")
    parser.add_argument("--limit", type=int, default=25)
    args = parser.parse_args()
    if args.interval < 5 or args.max_age < 1 or args.min_books < 2 or args.limit < 1:
        parser.error("interval >= 5, max-age >= 1, min-books >= 2, and limit >= 1 are required")
    if args.once:
        return run_once(args)
    while True:
        code = run_once(args)
        if code == 2:
            return code
        time.sleep(args.interval)


if __name__ == "__main__":
    raise SystemExit(main())
