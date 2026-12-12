/* Casino Night Derby — static content pools and theme data */
(function () {
  "use strict";

  const CND = (window.CND = window.CND || {});

  const silks = [
    {
      id: "navy-gold",
      name: "Navy & Gold",
      primary: "#172a4f",
      secondary: "#e6c366",
      pattern: "sash",
      numberColor: "#ffffff"
    },
    {
      id: "scarlet-cream",
      name: "Scarlet & Cream",
      primary: "#a8232f",
      secondary: "#f2e6cf",
      pattern: "halves",
      numberColor: "#ffffff"
    },
    {
      id: "emerald-hoops",
      name: "Emerald Hoops",
      primary: "#16654a",
      secondary: "#f0e4cb",
      pattern: "hoops",
      numberColor: "#ffffff"
    },
    {
      id: "violet-gold",
      name: "Violet & Gold",
      primary: "#4b2b63",
      secondary: "#e5bc61",
      pattern: "quarters",
      numberColor: "#ffffff"
    },
    {
      id: "midnight-crimson",
      name: "Midnight & Crimson",
      primary: "#1e1c1b",
      secondary: "#b52a35",
      pattern: "chevron",
      numberColor: "#ffffff"
    },
    {
      id: "sky-white",
      name: "Sky & White",
      primary: "#79b9da",
      secondary: "#fbf7ed",
      pattern: "stripes",
      numberColor: "#0b2a22"
    },
    {
      id: "tangerine-ink",
      name: "Tangerine & Ink",
      primary: "#d96d21",
      secondary: "#1d1c1a",
      pattern: "solid",
      numberColor: "#0b1a15"
    },
    {
      id: "teal-cream",
      name: "Teal & Cream",
      primary: "#0e6c64",
      secondary: "#f0e3c7",
      pattern: "stars",
      numberColor: "#ffffff"
    }
  ];

  const horseNames = [
    "Final Bell",
    "Dean's List",
    "Pop Quiz",
    "All-Nighter",
    "Extra Credit",
    "Spring Break",
    "Campus Legend",
    "Ramen Royalty",
    "Vending Machine",
    "Library Whisper",
    "Thesis Defense",
    "Blue Book",
    "Office Hours",
    "GPA Machine",
    "Dorm Dash",
    "Late Fee",
    "Bursar's Revenge",
    "Parking Ticket",
    "Meal Plan",
    "Study Group",
    "Snow Day",
    "Midnight Oil",
    "Full Ride",
    "Waitlist",
    "Transfer Portal",
    "Dean's Excuse",
    "Major Undecided",
    "Curve Breaker",
    "Lecture Hall",
    "Coffee Run",
    "Fifth Year",
    "Group Project",
    "Student Discount",
    "Lab Partner",
    "Lucky Spade",
    "High Roller",
    "House Advantage",
    "Double Down",
    "Jackpot Judy",
    "Ace High",
    "Wild Card",
    "Royal Flush",
    "Pocket Kings",
    "Snake Eyes",
    "The Long Shot",
    "Golden Ticket",
    "Velvet Rope",
    "Last Call",
    "Roulette Red",
    "Blackjack Betty",
    "Cold Streak",
    "Pit Boss",
    "Silver Dollar",
    "Lucky Number",
    "Tote Board",
    "Front Runner",
    "Photo Finish",
    "Neck & Neck",
    "Rail Bird",
    "Clubhouse Turn",
    "Homestretch",
    "Morning Line",
    "Post Time",
    "Dark Horse",
    "Crowd Favorite",
    "Mudlark",
    "Silk Stocking",
    "Chip Leader",
    "Long Odds",
    "Backstretch",
    "Exacta",
    "Daily Double",
    "Win Place Show",
    "Study Buddy",
    "Cap and Gown",
    "Honor Roll",
    "Bookmaker",
    "Furlong",
    "The Freshman",
    "Night Class",
    "Graduation Day"
  ];

  const jockeys = [
    "J. Whitaker",
    "M. Okafor",
    "L. Chen",
    "R. Delgado",
    "S. Nakamura",
    "A. Bellamy",
    "T. O'Connor",
    "P. Singh",
    "K. Moreau",
    "D. Rossi",
    "E. Laurent",
    "N. Abara",
    "C. Vega",
    "G. Mensah",
    "I. Kovacs",
    "H. Park"
  ];

  const raceTitles = [
    { title: "The Freshman Stakes", distance: 6 },
    { title: "The Dean's Cup", distance: 7 },
    { title: "The Midnight Run", distance: 5 },
    { title: "The Honors Handicap", distance: 6 },
    { title: "The Spring Fling", distance: 5 },
    { title: "The Bursar's Bowl", distance: 7 },
    { title: "The Final Exam", distance: 8 },
    { title: "The Homecoming Plate", distance: 6 },
    { title: "The All-Nighter", distance: 7 },
    { title: "The Pop Quiz Purse", distance: 5 },
    { title: "The Cap & Gown Classic", distance: 8 },
    { title: "The Clubhouse Cup", distance: 6 }
  ];

  const distances = {
    5: { furlongs: 5, label: "5 Furlongs", short: "5F", baseTime: 23.4 },
    6: { furlongs: 6, label: "6 Furlongs", short: "6F", baseTime: 26.6 },
    7: { furlongs: 7, label: "7 Furlongs", short: "7F", baseTime: 29.4 },
    8: { furlongs: 8, label: "1 Mile", short: "1M", baseTime: 32.8 }
  };

  const coats = [
    { body: "#6f3b23", mane: "#2a180e", sock: "#e8ddc7" },
    { body: "#8b4c2b", mane: "#4d2714", sock: "#f0e6d2" },
    { body: "#4c2a1a", mane: "#20110a", sock: "#d9cbb2" },
    { body: "#8d887e", mane: "#58534b", sock: "#f3ecdd" },
    { body: "#2e2722", mane: "#12100e", sock: "#cfc1a9" },
    { body: "#ad8552", mane: "#5c4227", sock: "#f2e8d5" },
    { body: "#846356", mane: "#463127", sock: "#e7dbc8" },
    { body: "#693821", mane: "#321b0f", sock: "#efe5d3" }
  ];

  const skins = [
    "#f0c9a6",
    "#dca477",
    "#b77a52",
    "#8c5a3c",
    "#6e4630",
    "#e6b58d",
    "#c2885f",
    "#a16a48"
  ];

  // Fixed-odds cards capped at 12× to keep the maximum payout per ticket predictable.
  // Every profile has eight prices and a built-in overround (sum of 1/odds > 1).
  const minOdds = 3;
  const maxOdds = 12;
  const oddsProfiles = [
    [3, 5, 6, 7, 9, 10, 12, 12],
    [3, 4, 6, 8, 10, 11, 12, 12],
    [3, 5, 7, 8, 9, 10, 12, 12],
    [4, 5, 6, 7, 8, 10, 12, 12],
    [4, 5, 6, 7, 9, 10, 11, 12],
    [4, 5, 6, 8, 9, 10, 11, 12],
    [4, 5, 7, 8, 9, 10, 11, 12],
    [4, 5, 6, 9, 10, 11, 12, 12],
    [3, 4, 5, 8, 10, 11, 12, 12],
    [4, 5, 7, 8, 10, 11, 12, 12]
  ];

  const oddsChoices = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

  const defaults = {
    eventName: "Casino Night Derby",
    eventTagline: "Student Casino Night",
    countdown: 5,
    distance: 6
  };

  CND.data = {
    silks,
    horseNames,
    jockeys,
    raceTitles,
    distances,
    coats,
    skins,
    oddsProfiles,
    oddsChoices,
    minOdds,
    maxOdds,
    defaults
  };
})();
