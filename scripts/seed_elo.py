#!/usr/bin/env python3
"""Seed Elo engine with 2024 season results for NFL, NBA, MLB.

Requires ELO_BASE_URL (no default). Example:
  ELO_BASE_URL=https://elo.example python3 scripts/seed_elo.py
"""
import os

import requests

SPORT_NFL = "nfl"
SPORT_NBA = "nba"
SPORT_MLB = "mlb"

ARIZONA_CARDINALS = "Arizona Cardinals"
BALTIMORE_RAVENS = "Baltimore Ravens"
BOSTON_CELTICS = "Boston Celtics"
BUFFALO_BILLS = "Buffalo Bills"
CHICAGO_BEARS = "Chicago Bears"
CINCINNATI_BENGALS = "Cincinnati Bengals"
CLEVELAND_CAVALIERS = "Cleveland Cavaliers"
CLEVELAND_GUARDIANS = "Cleveland Guardians"
DALLAS_COWBOYS = "Dallas Cowboys"
DALLAS_MAVERICKS = "Dallas Mavericks"
DENVER_BRONCOS = "Denver Broncos"
DENVER_NUGGETS = "Denver Nuggets"
DETROIT_LIONS = "Detroit Lions"
GOLDEN_STATE_WARRIORS = "Golden State Warriors"
GREEN_BAY_PACKERS = "Green Bay Packers"
HOUSTON_ROCKETS = "Houston Rockets"
HOUSTON_TEXANS = "Houston Texans"
INDIANA_PACERS = "Indiana Pacers"
INDIANAPOLIS_COLTS = "Indianapolis Colts"
JACKSONVILLE_JAGUARS = "Jacksonville Jaguars"
KANSAS_CITY_CHIEFS = "Kansas City Chiefs"
LOS_ANGELES_DODGERS = "Los Angeles Dodgers"
LOS_ANGELES_LAKERS = "Los Angeles Lakers"
LOS_ANGELES_RAMS = "Los Angeles Rams"
MIAMI_DOLPHINS = "Miami Dolphins"
MILWAUKEE_BUCKS = "Milwaukee Bucks"
MINNESOTA_TIMBERWOLVES = "Minnesota Timberwolves"
MINNESOTA_VIKINGS = "Minnesota Vikings"
NEW_ENGLAND_PATRIOTS = "New England Patriots"
NEW_ORLEANS_SAINTS = "New Orleans Saints"
NEW_YORK_GIANTS = "New York Giants"
NEW_YORK_JETS = "New York Jets"
NEW_YORK_KNICKS = "New York Knicks"
NEW_YORK_METS = "New York Mets"
NEW_YORK_YANKEES = "New York Yankees"
OKLAHOMA_CITY_THUNDER = "Oklahoma City Thunder"
PHILADELPHIA_EAGLES = "Philadelphia Eagles"
PHILADELPHIA_PHILLIES = "Philadelphia Phillies"
PITTSBURGH_STEELERS = "Pittsburgh Steelers"
SAN_DIEGO_PADRES = "San Diego Padres"
SAN_FRANCISCO_49ERS = "San Francisco 49ers"
SEATTLE_SEAHAWKS = "Seattle Seahawks"
TAMPA_BAY_BUCCANEERS = "Tampa Bay Buccaneers"
TENNESSEE_TITANS = "Tennessee Titans"
WASHINGTON_COMMANDERS = "Washington Commanders"

# NFL 2024 season results (key games, weeks 1-18 + playoffs)
NFL_2024 = [
    (KANSAS_CITY_CHIEFS, BALTIMORE_RAVENS),
    (PHILADELPHIA_EAGLES, GREEN_BAY_PACKERS),
    (BUFFALO_BILLS, ARIZONA_CARDINALS),
    (DETROIT_LIONS, LOS_ANGELES_RAMS),
    (MINNESOTA_VIKINGS, NEW_YORK_GIANTS),
    (PITTSBURGH_STEELERS, "Atlanta Falcons"),
    (MIAMI_DOLPHINS, JACKSONVILLE_JAGUARS),
    (CINCINNATI_BENGALS, NEW_ENGLAND_PATRIOTS),
    (HOUSTON_TEXANS, INDIANAPOLIS_COLTS),
    (CHICAGO_BEARS, TENNESSEE_TITANS),
    (SAN_FRANCISCO_49ERS, NEW_YORK_JETS),
    (SEATTLE_SEAHAWKS, DENVER_BRONCOS),
    (DALLAS_COWBOYS, "Cleveland Browns"),
    (TAMPA_BAY_BUCCANEERS, WASHINGTON_COMMANDERS),
    (BUFFALO_BILLS, MIAMI_DOLPHINS),
    (MINNESOTA_VIKINGS, SAN_FRANCISCO_49ERS),
    (DETROIT_LIONS, TAMPA_BAY_BUCCANEERS),
    (GREEN_BAY_PACKERS, INDIANAPOLIS_COLTS),
    ("Los Angeles Chargers", "Carolina Panthers"),
    (PITTSBURGH_STEELERS, DENVER_BRONCOS),
    (NEW_YORK_JETS, TENNESSEE_TITANS),
    (KANSAS_CITY_CHIEFS, CINCINNATI_BENGALS),
    (WASHINGTON_COMMANDERS, NEW_YORK_GIANTS),
    (BALTIMORE_RAVENS, "Las Vegas Raiders"),
    (SEATTLE_SEAHAWKS, NEW_ENGLAND_PATRIOTS),
    (ARIZONA_CARDINALS, LOS_ANGELES_RAMS),
    (MINNESOTA_VIKINGS, HOUSTON_TEXANS),
    (DETROIT_LIONS, ARIZONA_CARDINALS),
    (BUFFALO_BILLS, JACKSONVILLE_JAGUARS),
    (KANSAS_CITY_CHIEFS, "Atlanta Falcons"),
    (PHILADELPHIA_EAGLES, NEW_ORLEANS_SAINTS),
    (BALTIMORE_RAVENS, DALLAS_COWBOYS),
    (GREEN_BAY_PACKERS, TENNESSEE_TITANS),
    (WASHINGTON_COMMANDERS, CINCINNATI_BENGALS),
    (MINNESOTA_VIKINGS, GREEN_BAY_PACKERS),
    (DETROIT_LIONS, SEATTLE_SEAHAWKS),
    (BUFFALO_BILLS, HOUSTON_TEXANS),
    (KANSAS_CITY_CHIEFS, NEW_ORLEANS_SAINTS),
    (DETROIT_LIONS, DALLAS_COWBOYS),
    (MINNESOTA_VIKINGS, NEW_YORK_JETS),
    (BUFFALO_BILLS, NEW_YORK_JETS),
    (KANSAS_CITY_CHIEFS, SAN_FRANCISCO_49ERS),
    (PHILADELPHIA_EAGLES, "Cleveland Browns"),
    (BALTIMORE_RAVENS, TAMPA_BAY_BUCCANEERS),
    (GREEN_BAY_PACKERS, HOUSTON_TEXANS),
    (WASHINGTON_COMMANDERS, "Carolina Panthers"),
    (DETROIT_LIONS, GREEN_BAY_PACKERS),
    (MINNESOTA_VIKINGS, INDIANAPOLIS_COLTS),
    (BUFFALO_BILLS, MIAMI_DOLPHINS),
    (KANSAS_CITY_CHIEFS, TAMPA_BAY_BUCCANEERS),
    (PHILADELPHIA_EAGLES, JACKSONVILLE_JAGUARS),
    (BALTIMORE_RAVENS, DENVER_BRONCOS),
    (DETROIT_LIONS, JACKSONVILLE_JAGUARS),
    (MINNESOTA_VIKINGS, TENNESSEE_TITANS),
    (BUFFALO_BILLS, KANSAS_CITY_CHIEFS),
    (PHILADELPHIA_EAGLES, WASHINGTON_COMMANDERS),
    (BALTIMORE_RAVENS, PITTSBURGH_STEELERS),
    (GREEN_BAY_PACKERS, SAN_FRANCISCO_49ERS),
    (DETROIT_LIONS, INDIANAPOLIS_COLTS),
    (MINNESOTA_VIKINGS, CHICAGO_BEARS),
    (BUFFALO_BILLS, SAN_FRANCISCO_49ERS),
    (PHILADELPHIA_EAGLES, LOS_ANGELES_RAMS),
    (KANSAS_CITY_CHIEFS, "Las Vegas Raiders"),
    (BALTIMORE_RAVENS, PHILADELPHIA_EAGLES),
    (DETROIT_LIONS, BUFFALO_BILLS),
    (MINNESOTA_VIKINGS, SEATTLE_SEAHAWKS),
    (KANSAS_CITY_CHIEFS, HOUSTON_TEXANS),
    (PHILADELPHIA_EAGLES, PITTSBURGH_STEELERS),
    (GREEN_BAY_PACKERS, NEW_ORLEANS_SAINTS),
    (BALTIMORE_RAVENS, NEW_YORK_GIANTS),
    (WASHINGTON_COMMANDERS, PHILADELPHIA_EAGLES),
    (DETROIT_LIONS, CHICAGO_BEARS),
    (MINNESOTA_VIKINGS, DETROIT_LIONS),
    (BUFFALO_BILLS, NEW_ENGLAND_PATRIOTS),
    (KANSAS_CITY_CHIEFS, PITTSBURGH_STEELERS),
    (GREEN_BAY_PACKERS, MINNESOTA_VIKINGS),
    (BUFFALO_BILLS, DENVER_BRONCOS),
    (PHILADELPHIA_EAGLES, GREEN_BAY_PACKERS),
    (BALTIMORE_RAVENS, PITTSBURGH_STEELERS),
    (HOUSTON_TEXANS, "Los Angeles Chargers"),
    (DETROIT_LIONS, WASHINGTON_COMMANDERS),
    (KANSAS_CITY_CHIEFS, HOUSTON_TEXANS),
    (PHILADELPHIA_EAGLES, LOS_ANGELES_RAMS),
    (BUFFALO_BILLS, BALTIMORE_RAVENS),
    (KANSAS_CITY_CHIEFS, BUFFALO_BILLS),
    (PHILADELPHIA_EAGLES, WASHINGTON_COMMANDERS),
    (PHILADELPHIA_EAGLES, KANSAS_CITY_CHIEFS),
]

# NBA 2024-25 season results (key games through playoffs)
NBA_2024 = [
    (BOSTON_CELTICS, NEW_YORK_KNICKS),
    (OKLAHOMA_CITY_THUNDER, DENVER_NUGGETS),
    (CLEVELAND_CAVALIERS, "Orlando Magic"),
    (HOUSTON_ROCKETS, "Memphis Grizzlies"),
    (GOLDEN_STATE_WARRIORS, LOS_ANGELES_LAKERS),
    (DALLAS_MAVERICKS, "Phoenix Suns"),
    (MILWAUKEE_BUCKS, INDIANA_PACERS),
    (MINNESOTA_TIMBERWOLVES, "Sacramento Kings"),
    (BOSTON_CELTICS, "Philadelphia 76ers"),
    (OKLAHOMA_CITY_THUNDER, "Los Angeles Clippers"),
    (CLEVELAND_CAVALIERS, MILWAUKEE_BUCKS),
    (HOUSTON_ROCKETS, "San Antonio Spurs"),
    (DENVER_NUGGETS, MINNESOTA_TIMBERWOLVES),
    (DALLAS_MAVERICKS, LOS_ANGELES_LAKERS),
    (GOLDEN_STATE_WARRIORS, "Phoenix Suns"),
    (NEW_YORK_KNICKS, "Brooklyn Nets"),
    (BOSTON_CELTICS, CLEVELAND_CAVALIERS),
    (OKLAHOMA_CITY_THUNDER, HOUSTON_ROCKETS),
    (DENVER_NUGGETS, DALLAS_MAVERICKS),
    (MILWAUKEE_BUCKS, BOSTON_CELTICS),
    (MINNESOTA_TIMBERWOLVES, GOLDEN_STATE_WARRIORS),
    (NEW_YORK_KNICKS, "Philadelphia 76ers"),
    (CLEVELAND_CAVALIERS, INDIANA_PACERS),
    (HOUSTON_ROCKETS, OKLAHOMA_CITY_THUNDER),
    (OKLAHOMA_CITY_THUNDER, DENVER_NUGGETS),
    (BOSTON_CELTICS, "Orlando Magic"),
    (CLEVELAND_CAVALIERS, MILWAUKEE_BUCKS),
    (NEW_YORK_KNICKS, "Detroit Pistons"),
    (HOUSTON_ROCKETS, GOLDEN_STATE_WARRIORS),
    (DALLAS_MAVERICKS, "Memphis Grizzlies"),
    (MINNESOTA_TIMBERWOLVES, LOS_ANGELES_LAKERS),
    (OKLAHOMA_CITY_THUNDER, DALLAS_MAVERICKS),
    (BOSTON_CELTICS, NEW_YORK_KNICKS),
    (CLEVELAND_CAVALIERS, INDIANA_PACERS),
    (HOUSTON_ROCKETS, MINNESOTA_TIMBERWOLVES),
    (OKLAHOMA_CITY_THUNDER, HOUSTON_ROCKETS),
    (BOSTON_CELTICS, CLEVELAND_CAVALIERS),
    (OKLAHOMA_CITY_THUNDER, BOSTON_CELTICS),
]

# MLB 2024 season results (key games)
MLB_2024 = [
    (LOS_ANGELES_DODGERS, SAN_DIEGO_PADRES),
    (PHILADELPHIA_PHILLIES, "Atlanta Braves"),
    (NEW_YORK_YANKEES, "Baltimore Orioles"),
    ("Milwaukee Brewers", "Chicago Cubs"),
    (CLEVELAND_GUARDIANS, "Minnesota Twins"),
    ("Houston Astros", "Seattle Mariners"),
    (LOS_ANGELES_DODGERS, "San Francisco Giants"),
    (PHILADELPHIA_PHILLIES, NEW_YORK_METS),
    (NEW_YORK_YANKEES, "Boston Red Sox"),
    ("Milwaukee Brewers", "St. Louis Cardinals"),
    (CLEVELAND_GUARDIANS, "Detroit Tigers"),
    ("Houston Astros", "Texas Rangers"),
    (LOS_ANGELES_DODGERS, "Arizona Diamondbacks"),
    (PHILADELPHIA_PHILLIES, "Miami Marlins"),
    (NEW_YORK_YANKEES, "Toronto Blue Jays"),
    ("Atlanta Braves", "Chicago Cubs"),
    ("Baltimore Orioles", "Tampa Bay Rays"),
    (SAN_DIEGO_PADRES, "San Francisco Giants"),
    (LOS_ANGELES_DODGERS, SAN_DIEGO_PADRES),
    (NEW_YORK_YANKEES, "Kansas City Royals"),
    (CLEVELAND_GUARDIANS, "Detroit Tigers"),
    (PHILADELPHIA_PHILLIES, NEW_YORK_METS),
    (NEW_YORK_METS, PHILADELPHIA_PHILLIES),
    (LOS_ANGELES_DODGERS, NEW_YORK_METS),
    (NEW_YORK_YANKEES, CLEVELAND_GUARDIANS),
    (LOS_ANGELES_DODGERS, NEW_YORK_YANKEES),
]


def elo_base_url():
    base = os.environ.get("ELO_BASE_URL", "").rstrip("/")
    if not base:
        raise SystemExit("ELO_BASE_URL is required")
    return base


def seed_sport(sport, games, base_url):
    success = 0
    failed = 0
    update_url = f"{base_url}/elo/update"
    for winner, loser in games:
        try:
            resp = requests.post(
                update_url,
                json={"sport": sport, "winner": winner, "loser": loser},
                timeout=5,
            )
            if resp.status_code == 200:
                success += 1
            else:
                failed += 1
        except requests.RequestException:
            failed += 1
    return success, failed


def main():
    base_url = elo_base_url()
    print("Seeding Elo engine with 2024 historical data...")
    for label, sport, games in (
        (f"NFL 2024 ({len(NFL_2024)} games)", SPORT_NFL, NFL_2024),
        (f"NBA 2024-25 ({len(NBA_2024)} games)", SPORT_NBA, NBA_2024),
        (f"MLB 2024 ({len(MLB_2024)} games)", SPORT_MLB, MLB_2024),
    ):
        print(f"\n--- {label} ---")
        success, failed = seed_sport(sport, games, base_url)
        print(f"  Success: {success}, Failed: {failed}")

    print("\n--- Final Elo Ratings ---")
    for sport in (SPORT_NFL, SPORT_NBA, SPORT_MLB):
        resp = requests.get(
            f"{base_url}/elo/ratings",
            params={"sport": sport},
            timeout=5,
        )
        data = resp.json()
        print(f"\n{sport.upper()} Top 5:")
        for team in data["ratings"][:5]:
            print(f"  {team['team']}: {team['rating']}")

    print("\nDone!")


if __name__ == "__main__":
    main()
