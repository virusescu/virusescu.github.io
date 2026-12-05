(() => {
  const CLOCK_SVG = `<svg viewBox="0 0 40 40" width="28" height="28" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="20" cy="20" r="15" stroke="#fde047" stroke-width="2" stroke-dasharray="2 3"/><circle cx="20" cy="5" r="3.5" fill="#ef4444"/><circle cx="33" cy="12.5" r="3.5" fill="#f97316"/><circle cx="33" cy="27.5" r="3.5" fill="#facc15"/><circle cx="20" cy="35" r="3.5" fill="#22c55e"/><circle cx="7" cy="27.5" r="3.5" fill="#38bdf8"/><circle cx="7" cy="12.5" r="3.5" fill="#a855f7"/></svg>`;

  const TILTED_SQ_SVG = `<svg viewBox="0 0 40 40" width="28" height="28" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="4" width="32" height="32" rx="4" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/><polygon points="12,6 34,14 26,34 6,26" fill="rgba(253,224,71,0.18)" stroke="#fde047" stroke-width="2"/><circle cx="12" cy="6" r="2.8" fill="#34d399"/><circle cx="34" cy="14" r="2.8" fill="#34d399"/><circle cx="26" cy="34" r="2.8" fill="#34d399"/><circle cx="6" cy="26" r="2.8" fill="#34d399"/></svg>`;

  window.PRESENTATION_DATA = {
    id: "aoc-2026-north-pole",
    format: "mobile",
    lang: "en",
    sfx: true,
    title: "Advent of Code 2026",
    subtitle: "North Pole Coding Mission • 3 Puzzles in Python",
    theme: {
      accent: "#10b981",
      accentGlow: "rgba(16, 185, 129, 0.42)",
      badgeColor: "#fde047"
    },
    slides: [
      /* 1. Title Slide */
      {
        id: "slide-01",
        type: "hero",
        badge: "NORTH POLE CODING MISSION",
        title: "Advent of Code 2026",
        subtitle: "3 Puzzles, 4 New Superpowers, 100% Python",
        audio: "audio/slide-01.mp3",
        narration: "Welcome to the North Pole workshop! Today you have thirty minutes to tackle three real Advent of Code puzzles in Python. We are starting with crate frequencies, upgrading to modular clock math and greedy strategy, and finishing with rotated geometry on 2D grids.",
        content: {
          highlights: [
            {
              icon: "🚂",
              title: "Day 1: Dusty Shed",
              text: "Frequency dictionaries and sorting pairs on the Christmas train."
            },
            {
              icon: CLOCK_SVG,
              title: "Day 2: Farmland",
              text: "6-color clock math (% 6) and counter-clockwise Greedy strategy.",
              tts: "Day 2: Farmland. 6-color clock math with modulo 6, and counter-clockwise Greedy strategy."
            },
            {
              icon: "🌲",
              title: "Day 3: Foggy Forest",
              text: "2D grid scanning, 90-degree vector rotation, and set deduplication."
            }
          ]
        }
      },

      /* 2. How Today's Mission Works */
      {
        id: "slide-02",
        type: "cards",
        badge: "30-MIN WORKSHOP • ROLES",
        title: "How Today's Mission Works",
        subtitle: "Read → Brainstorm → Pick Strategy → Build",
        audio: "audio/slide-02.mp3",
        narration: "Here is our deal for today. I handle loading the files and parsing the raw input data. You two are the algorithm architects. For every puzzle, we pause to brainstorm first—there is no single right first idea, so we test your ideas and upgrade them together.",
        content: {
          cards: [
            {
              icon: "🔄",
              tag: "4-STEP LOOP",
              title: "Read → Brainstorm → Pick → Build",
              text: "We always pause to think and compare ideas before writing any code."
            },
            {
              icon: "📂",
              tag: "MY ROLE",
              title: "File Loading & Parsing",
              text: "I handle reading the puzzle input files and passing clean data to you."
            },
            {
              icon: "🧠",
              tag: "YOUR ROLE",
              title: "Algorithm Architects",
              text: "You design the strategy, catch edge cases, and write the core Python."
            }
          ]
        }
      },

      /* 3. Day 1 — Dusty Shed (Part 1 Problem) */
      {
        id: "slide-03",
        type: "cards",
        badge: "CHAPTER 1 • DAY 1 PART 1",
        title: "Day 1: The Dusty Shed",
        subtitle: "Find the 3 most common crate IDs and multiply them",
        audio: "audio/slide-03.mp3",
        narration: "Snowstorms grounded the planes, so we are loading an old Christmas train—but the inventory records are gone. You get a list of container IDs. Your task is to find the three most common IDs and multiply them together. On the sample list, that gives 186,276.",
        content: {
          cards: [
            {
              icon: "🚂",
              tag: "THE MISSION",
              title: "Lost Train Inventory",
              text: "Count every container ID in the list, find the top 3, and multiply them."
            },
            {
              icon: "📦",
              tag: "21 SAMPLE IDS",
              title: "Hand-Traceable Example",
              text: "57,57,55,57,76,78,57,45,43,78,43,76,43,78,57,45,57,76,43,43,76",
              tts: "Hand-traceable example with 21 crate IDs, including repeated 57s, 43s, and 76s."
            },
            {
              icon: "🎯",
              tag: "TARGET RESULT",
              title: "Top 3: 57, 43, 76",
              text: "57 × 43 × 76 = 186,276.",
              tts: "Top 3 IDs are 57, 43, and 76. Multiplied together, that gives 186,276."
            }
          ]
        }
      },

      /* 4. Day 1 — Brainstorm Pause */
      {
        id: "slide-04",
        type: "cards",
        badge: "BRAINSTORM PAUSE • NO SPOILERS",
        title: "How Do We Count Fast?",
        subtitle: "1,000 numbered crates dumped on the floor",
        audio: "audio/slide-04.mp3",
        narration: "Pause and think—no code yet. Imagine one thousand numbered crates dumped on the shed floor. How would you find the top three most common numbers without walking past every single crate a thousand times? Think about tools you already know, or how you would track it on paper.",
        content: {
          cards: [
            {
              icon: "🤔",
              tag: "DISCUSS",
              title: "Avoid 1,000 × 1,000 Scans",
              text: "How do you count every crate ID without re-scanning the pile over and over?"
            },
            {
              icon: "💡",
              tag: "START FROM WHAT YOU KNOW",
              title: "Paper or Bubble Sort?",
              text: "Could sorting help group identical IDs—or is there a faster way with a notebook?"
            }
          ]
        }
      },

      /* 5. Day 1 — Two Ways to Solve It */
      {
        id: "slide-05",
        type: "compare",
        badge: "DAY 1 • STRATEGY & NEW TOOL",
        title: "Two Ways to Solve It",
        subtitle: "Bubble Sort vs. Python dict tally notebook",
        audio: "audio/slide-05.mp3",
        narration: "Both paths work! Path A uses what you already know: sort the list with Bubble Sort so equal IDs sit next to each other, then count each block. Path B is today's upgrade: a Python dictionary acts like a two-column tally notebook where you walk the list just once.",
        content: {
          left: {
            tag: "PATH A • WHAT YOU KNOW",
            title: "Sort, Then Count Blocks",
            points: [
              "Sort the list first (like Bubble Sort!)",
              "Identical IDs sit side by side",
              "Walk once to measure each block"
            ]
          },
          right: {
            tag: "PATH B • PYTHON DICT",
            title: "Two-Column Tally Notebook",
            points: [
              "Map each ID → Count in one pass",
              "Walk through the list just ONCE",
              "{57:6, 43:5, 76:4, 78:3, 45:2, 55:1}"
            ]
          }
        }
      },

      /* 6. Day 1 — Implementation Blueprint */
      {
        id: "slide-06",
        type: "code",
        badge: "DAY 1 • PYTHON BLUEPRINT",
        title: "Day 1: Implementation",
        subtitle: "Tap › to walk through each step",
        audio: "audio/slide-06.mp3",
        narration: "Here is our clean Python blueprint for Day 1. First we tally every ID into a dictionary, then convert it into count-ID pairs so Python sorts by frequency, and finally multiply the top three IDs. Tap forward to inspect each block.",
        content: {
          language: "python",
          filename: "day1_dusty_shed.py",
          code: [
            "def solve_day1(ids, top=True):",
            "  counts = {}",
            "  for item_id in ids:",
            "    if item_id in counts:",
            "      counts[item_id] += 1",
            "    else:",
            "      counts[item_id] = 1",
            "  pairs = []",
            "  for item_id in counts:",
            "    pairs.append(",
            "      (counts[item_id], item_id))",
            "  pairs.sort(reverse=top)",
            "  return (pairs[0][1] *",
            "    pairs[1][1] * pairs[2][1])"
          ].join("\n"),
          steps: [
            {
              lines: "2-7",
              note: "Walk ids once and tally each item_id in the counts dictionary."
            },
            {
              lines: "8-11",
              note: "Put count FIRST in (count, item_id) so sorting orders by frequency."
            },
            {
              lines: "12",
              note: "Sort descending with reverse=True (or plug in your Bubble Sort first!).",
              tts: "Sort descending with reverse equals True, or even plug in your own Bubble Sort first!"
            },
            {
              lines: "13-14",
              note: "Grab index [1] (the ID) from the first three pairs and multiply them.",
              tts: "Grab index 1, the item ID, from the first three pairs and multiply them."
            }
          ]
        }
      },

      /* 7. Day 1 — Part 2 Twist & Edge Cases */
      {
        id: "slide-07",
        type: "cards",
        badge: "DAY 1 • PART 2 & EDGE CASES",
        title: "Part 2 Twist & Edge Cases",
        subtitle: "Now multiply the 3 LEAST common: 78 × 45 × 55 = 193,050",
        audio: "audio/slide-07.mp3",
        narration: "Part 2 flips the puzzle: multiply the three least common IDs instead, giving 193,050. Before touching any code, discuss: how many lines actually change? Just one—reverse equals False. Also think about ties for third place, and why a dictionary beats Bubble Sort on 100,000 items.",
        content: {
          cards: [
            {
              icon: "🔁",
              tag: "ONE-LINE TWIST",
              title: "Just Change reverse=False",
              text: "Only 1 line changes in solve_day1—clean, reusable code pays off immediately!",
              tts: "Only one line changes in solve day 1: set reverse equals False. Clean, reusable code pays off immediately!"
            },
            {
              icon: "⚖️",
              tag: "EDGE CASE",
              title: "What If There's a Tie?",
              text: "In (count, item_id) pairs, Python breaks frequency ties using item_id."
            },
            {
              icon: "⚡",
              tag: "PERFORMANCE",
              title: "100,000 Crates Test",
              text: "A dict does one fast pass, while Bubble Sort would do billions of swaps!"
            }
          ]
        }
      },

      /* 8. Day 2 — Fulminating Farmland (Part 1 Problem) */
      {
        id: "slide-08",
        type: "cards",
        badge: "CHAPTER 2 • DAY 2 PART 1",
        title: "Day 2: Fulminating Farmland",
        subtitle: "Infinite track: r - o - y - g - b - v - r - o ...",
        audio: "audio/slide-08.mp3",
        narration: "Day 2 brings a farm robot on an infinite repeating track of six colored waypoints: r, o, y, g, b, v. The robot starts on r, and each letter moves it forward to the very next waypoint of that color. Let's trace o-b-b-v-b together.",
        narrationTts: "Day 2 brings a farm robot on an infinite repeating track of six colored waypoints: r, o, y, g, b, v. The robot starts on r, and each letter moves it forward to the very next waypoint of that color. Let's trace o, b, b, v, b together.",
        content: {
          cards: [
            {
              icon: "🤖",
              tag: "THE RULES",
              title: "Always Move Forward",
              text: "Robot starts on 'r'. Each instruction jumps to the NEXT matching color."
            },
            {
              icon: "🌈",
              tag: "TRACE: obbvb",
              title: "Step-by-Step Jumps",
              text: "r→o (+1), o→b (+3), b→b (+6), b→v (+1), v→b (+5).",
              tts: "r to o is 1, o to b is 3, b to b is 6, b to v is 1, and v to b is 5."
            },
            {
              icon: "🎯",
              tag: "TOTAL DISTANCE",
              title: "1 + 3 + 6 + 1 + 5 = 16",
              text: "Notice that going from b to b is NOT zero—it's 6 steps!"
            }
          ]
        }
      },

      /* 9. Day 2 — Brainstorm Pause */
      {
        id: "slide-09",
        type: "cards",
        badge: "BRAINSTORM PAUSE • NO SPOILERS",
        title: "Measuring Distance on a Loop",
        subtitle: "The track goes on forever—no giant strings!",
        audio: "audio/slide-09.mp3",
        narration: "Pause and brainstorm. The track repeats forever, so building a giant string is messy. How can we calculate the exact forward distance from any color to any other color using pure math? Test your idea on v to b, and b to b.",
        content: {
          cards: [
            {
              icon: "🤔",
              tag: "DISCUSS",
              title: "Compute Without Searching",
              text: "How do we calculate the exact distance between any two colors using numbers?"
            },
            {
              icon: "⚡",
              tag: "MINI-CHALLENGE",
              title: "Two Quick Tests",
              text: "If you're on 'v' going to 'b', how far? If you're on 'b' going to 'b', how far?"
            }
          ]
        }
      },

      /* 10. Day 2 — The 6-Color Clock (% 6) */
      {
        id: "slide-10",
        type: "cards",
        badge: "DAY 2 • MODULO MATH",
        title: "The 6-Color Clock (% 6)",
        subtitle: "Number colors 0 to 5 clockwise around a circle",
        audio: "audio/slide-10.mp3",
        narration: "Picture a six-hour clock with r at 0, o at 1, y at 2, g at 3, b at 4, and v at 5. Moving clockwise, the distance is target minus current, modulo 6. Watch the Golden Trap: when target equals current, modulo gives 0, but the robot loops all the way around for 6!",
        content: {
          cards: [
            {
              icon: CLOCK_SVG,
              tag: "6-HOUR CLOCK",
              title: "r=0, o=1, y=2, g=3, b=4, v=5",
              text: "After 5 ('v'), the very next step wraps cleanly back around to 0 ('r').",
              tts: "r is 0, o is 1, y is 2, g is 3, b is 4, v is 5. After 5, the next step wraps back to 0."
            },
            {
              icon: "📐",
              tag: "THE FORMULA",
              title: "(target - current) % 6",
              text: "Python's % operator always wraps negative differences cleanly into 0..5!",
              tts: "Target minus current, modulo 6. Python's modulo operator wraps negative numbers cleanly into 0 through 5."
            },
            {
              icon: "⚠️",
              tag: "GOLDEN TRAP",
              title: "0 Must Become 6",
              text: "When target == current, % 6 gives 0—but the robot must walk a full lap (6).",
              tts: "When target equals current, modulo 6 gives 0, so we return 6 for a full lap."
            }
          ]
        }
      },

      /* 11. Day 2 Part 1 — Implementation */
      {
        id: "slide-11",
        type: "code",
        badge: "DAY 2 PART 1 • PYTHON",
        title: "Day 2 Part 1: Implementation",
        subtitle: "Quick checks: 'roygbv' → 11, 'vvvvvv' → 35",
        audio: "audio/slide-11.mp3",
        narration: "Here is the full Part 1 simulator. We store the six colors in one string so index gives each color's clock position, wrap the distance with modulo 6, and loop through the program. Try checking roygbv and vvvvvv in your head!",
        narrationTts: "Here is the full Part 1 simulator. We store the six colors in one string so index gives each color's clock position, wrap the distance with modulo 6, and loop through the program. Try checking r o y g b v and six v's in your head!",
        content: {
          language: "python",
          filename: "day2_part1.py",
          code: [
            "COLORS = \"roygbv\"",
            "",
            "def step_distance(curr, target):",
            "  dist = (target - curr) % 6",
            "  return 6 if dist == 0 else dist",
            "",
            "def solve_day2_p1(program):",
            "  curr = 0  # Starts on 'r'",
            "  total = 0",
            "  for color in program:",
            "    nxt = COLORS.index(color)",
            "    total += step_distance(",
            "      curr, nxt)",
            "    curr = nxt",
            "  return total"
          ].join("\n"),
          steps: [
            {
              lines: "1",
              note: "COLORS maps each letter directly to its clock index (0 through 5)."
            },
            {
              lines: "3-5",
              note: "Modulo 6 computes the clockwise gap, turning 0 into a full lap of 6."
            },
            {
              lines: "7-15",
              note: "Start at 'r' (0), accumulate each jump, and update curr. 'roygbv'→11, 'vvvvvv'→35!",
              tts: "Start at r, accumulate each jump, and update current. r o y g b v gives 11, and six v's gives 35."
            }
          ]
        }
      },

      /* 12. Day 2 — Part 2: Broken Keyboard Twist */
      {
        id: "slide-12",
        type: "cards",
        badge: "DAY 2 • PART 2 TWIST",
        title: "The Broken Keyboard Twist",
        subtitle: "Can't add letters—only rearrange existing ones!",
        audio: "audio/slide-12.mp3",
        narration: "Plot twist for Part 2: the program is too short, and the Elves' keyboard is broken. We cannot add new letters—only rearrange the ones we already have. At every step, pick the remaining letter that sends the robot the furthest distance possible.",
        content: {
          cards: [
            {
              icon: "⌨️",
              tag: "THE ELVES' TRICK",
              title: "Always Maximize Each Jump",
              text: "At every single step, pick the remaining letter that travels the furthest."
            },
            {
              icon: "🔀",
              tag: "EXAMPLE: rybryb",
              title: "Rearranged → rrbbyy",
              text: "Starting on 'r', greedy choices group identical colors together!",
              tts: "Starting on r, r y b r y b rearranges into r r b b y y."
            },
            {
              icon: "🎯",
              tag: "TOTAL DISTANCE",
              title: "6 + 6 + 4 + 6 + 4 + 6 = 32",
              text: "Rearranging turns a short path into 32 total steps!"
            }
          ]
        }
      },

      /* 13. Day 2 — Brainstorm Pause: Thinking Greedy */
      {
        id: "slide-13",
        type: "cards",
        badge: "BRAINSTORM PAUSE • NO SPOILERS",
        title: "Thinking \"Greedy\" on the Clock",
        subtitle: "Pause and trace your choices from Orange ('o')",
        audio: "audio/slide-13.mp3",
        narration: "Pause and think—no spoilers yet. Suppose the robot is standing on Orange, position 1. Which color gives the longest possible jump? If we run out of that color, what is second best? Third best? Look back at the 6-color clock and spot the direction.",
        content: {
          cards: [
            {
              icon: "🤔",
              tag: "DISCUSS",
              title: "Standing on Orange ('o')",
              text: "Which color gives the longest jump? If we're out of it, what's 2nd and 3rd best?"
            },
            {
              icon: "🧭",
              tag: "SPOT THE PATTERN",
              title: "Which Way Around the Clock?",
              text: "Trace your top 3 choices on the 6-hour clock—are they moving forward or backward?"
            }
          ]
        }
      },

      /* 14. Day 2 — Greedy Pattern + Day 1 Callback */
      {
        id: "slide-14",
        type: "reveal",
        badge: "STRATEGY • DAY 1 CALLBACK",
        title: "The Greedy Clock Pattern",
        subtitle: "Tap each card to check the priority & Day 1 link",
        audio: "audio/slide-14.mp3",
        narration: "Look at how cleanly the pieces connect. Walking counter-clockwise from current gives distances 6 down to 1. And because we can rearrange freely, the original order does not matter—only how many of each color we have, just like Day 1!",
        content: {
          cards: [
            {
              icon: "🥇",
              front: "Offset 0\n(curr - 0) % 6",
              back: "Distance 6 (same color!)",
              tts: "Offset 0 is the same color, giving distance 6."
            },
            {
              icon: "🥈",
              front: "Offset 1\n(curr - 1) % 6",
              back: "Distance 5 (1 behind)",
              tts: "Offset 1 is one step behind, giving distance 5."
            },
            {
              icon: "🥉",
              front: "Offset 5\n(curr - 5) % 6",
              back: "Distance 1 (5 behind)",
              tts: "Offset 5 is five steps behind, giving distance 1."
            },
            {
              icon: "🔗",
              front: "Day 1\nCallback",
              back: "Store counts = [0] * 6!",
              tts: "Just like Day 1, only frequencies matter, so we store counts in a 6-element list."
            }
          ]
        }
      },

      /* 15. Day 2 Part 2 — Implementation */
      {
        id: "slide-15",
        type: "code",
        badge: "DAY 2 PART 2 • PYTHON",
        title: "Day 2 Part 2: Greedy Code",
        subtitle: "Fun effect: distance 6 burns all copies of a color!",
        audio: "audio/slide-15.mp3",
        narration: "Here is the Greedy algorithm in Python. We count all six colors into a frequency list, then on each turn test offsets 0 through 5 counter-clockwise. The first available color wins! Notice that once you pick distance 6, you burn every copy of that color in a row.",
        content: {
          language: "python",
          filename: "day2_part2_greedy.py",
          code: [
            "def solve_day2_p2(program):",
            "  counts = [0] * 6",
            "  for c in program:",
            "    counts[COLORS.index(c)] += 1",
            "  curr, total = 0, 0",
            "  left = len(program)",
            "  while left > 0:",
            "    for off in range(6):",
            "      cand = (curr - off) % 6",
            "      if counts[cand] > 0:",
            "        total += 6 - off",
            "        counts[cand] -= 1",
            "        curr = cand",
            "        left -= 1",
            "        break",
            "  return total"
          ].join("\n"),
          steps: [
            {
              lines: "2-4",
              note: "Day 1 callback: count how many instructions we have for each of the 6 colors."
            },
            {
              lines: "7-10",
              note: "Try offsets 0..5 counter-clockwise (distances 6 down to 1). First available wins!"
            },
            {
              lines: "11-15",
              note: "Add (6 - off), decrement counts[cand], move curr, and break out of the inner loop.",
              tts: "Add 6 minus offset, decrement the color count, update current, and break out of the inner loop."
            }
          ]
        }
      },

      /* 16. Day 3 — Foggy Forest (Part 1 Problem) */
      {
        id: "slide-16",
        type: "cards",
        badge: "CHAPTER 3 • DAY 3 PART 1",
        title: "Day 3: Foggy Forest",
        subtitle: "Count all grid-aligned squares of 4 trees (#)",
        audio: "audio/slide-16.mp3",
        narration: "Time for Chapter 3: Foggy Forest. We are testing if a misty forest grew naturally or was planted by Elves, who leave trees at the four corners of squares. Given a 2D grid of hashes and dots, count every grid-aligned square formed by four trees.",
        content: {
          cards: [
            {
              icon: "🌲",
              tag: "THE STORY",
              title: "2D Forest Matrix",
              text: "Each cell is '#' (tree) or '.' (ground). Find all 4-tree grid-aligned squares.",
              tts: "Each cell is a hash for tree or a dot for empty ground. Find all 4-tree grid-aligned squares."
            },
            {
              icon: "🟦",
              tag: "5×5 SAMPLES",
              title: "1 Square vs. 5 Squares",
              text: "4 outer corners = 1 square. A #.#.# checkerboard grid has 5 squares.",
              tts: "Four outer corners give 1 square. A checkerboard pattern of trees gives 5 squares."
            },
            {
              icon: "🟩",
              tag: "SOLID 5×5",
              title: "30 Total Squares!",
              text: "A completely solid 5×5 grid of '#' trees contains exactly 30 squares.",
              tts: "A completely solid 5 by 5 grid of trees contains exactly 30 grid-aligned squares."
            }
          ]
        }
      },

      /* 17. Day 3 — Brainstorm Pause */
      {
        id: "slide-17",
        type: "cards",
        badge: "BRAINSTORM PAUSE • NO SPOILERS",
        title: "Searching a 2D Matrix",
        subtitle: "Don't search for 4 trees separately!",
        audio: "audio/slide-17.mp3",
        narration: "Pause and think like an engineer. If I point to one tree on the map and tell you it is the top-left corner r, c of a square, what is the only other piece of information you need to check if a square exists there?",
        content: {
          cards: [
            {
              icon: "🤔",
              tag: "THE BIG QUESTION",
              title: "Top-Left (r, c) + What?",
              text: "Once you pick one top-left tree (r, c), what single number fixes all 3 other corners?"
            },
            {
              icon: "🛡️",
              tag: "BOUNDS CHECK",
              title: "Prevent IndexError",
              text: "How big can that side length get before you step off the right or bottom edge?"
            }
          ]
        }
      },

      /* 18. Day 3 Part 1 — Visual & Implementation */
      {
        id: "slide-18",
        type: "code",
        badge: "DAY 3 PART 1 • PYTHON",
        title: "Day 3 Part 1: Grid Scan",
        subtitle: "(r,c), (r,c+s), (r+s,c), (r+s,c+s)",
        audio: "audio/slide-18.mp3",
        narration: "You only need one extra variable: the side length! Fix a top-left tree at r, c, compute max_size so you never crash with an IndexError, and check the three calculated corners directly in the 2D grid.",
        narrationTts: "You only need one extra variable: the side length! Fix a top-left tree at r, c, compute max size so you never crash with an IndexError, and check the three calculated corners directly in the 2D grid.",
        content: {
          language: "python",
          filename: "day3_part1.py",
          code: [
            "def solve_day3_p1(grid):",
            "  rows = len(grid)",
            "  cols = len(grid[0])",
            "  squares = 0",
            "  for r in range(rows):",
            "    for c in range(cols):",
            "      if grid[r][c] != \"#\":",
            "        continue",
            "      lim = min(rows-1-r, cols-1-c)",
            "      for s in range(1, lim + 1):",
            "        if (grid[r][c+s] == \"#\" and",
            "            grid[r+s][c] == \"#\" and",
            "            grid[r+s][c+s] == \"#\"):",
            "          squares += 1",
            "  return squares"
          ].join("\n"),
          steps: [
            {
              lines: "5-8",
              note: "Scan every cell (r, c) and skip empty ground '.' with continue."
            },
            {
              lines: "9-10",
              note: "lim (max_size) is the largest side that fits inside the grid—zero IndexErrors!",
              tts: "lim, our max size, is the largest side length that fits inside the grid with zero index errors."
            },
            {
              lines: "11-14",
              note: "Check the 3 calculated corners: top-right, bottom-left, and bottom-right."
            }
          ]
        }
      },

      /* 19. Day 3 Part 2 (Boss Fight!) — Rotated Squares */
      {
        id: "slide-19",
        type: "cards",
        badge: "BOSS FIGHT • PART 2 TWIST",
        title: "Day 3 Part 2: Rotated Squares",
        subtitle: "Elves tilted squares at ANY angle!",
        audio: "audio/slide-19.mp3",
        narration: "Welcome to the Boss Fight! Plot twist: the Elves did not always align their squares with the grid. Squares can be tilted at any angle! Look at this 5 by 5 puzzle example—four trees forming a tilted square. A solid 7 by 7 grid now hides 196 squares!",
        content: {
          cards: [
            {
              icon: TILTED_SQ_SVG,
              tag: "PLOT TWIST",
              title: "Tilted at Any Angle",
              text: "Squares no longer have to line up horizontally or vertically with the grid."
            },
            {
              icon: "🗺️",
              tag: "5×5 EXAMPLE",
              title: "One Tilted Square",
              text: ".#... / ....# / ..... / #.... / ...#. — 4 trees, 1 tilted square!",
              tts: "In the 5 by 5 puzzle example, four trees sit at the tilted corners of one rotated square."
            },
            {
              icon: "🔥",
              tag: "SCALE CHECK",
              title: "Solid 7×7 = 196 Squares",
              text: "Including every possible tilt angle explodes the count to 196 squares!"
            }
          ]
        }
      },

      /* 20. Day 3 Part 2 — Brainstorm Pause */
      {
        id: "slide-20",
        type: "cards",
        badge: "BRAINSTORM PAUSE • NO TRIG",
        title: "Tilted Squares Without Trig",
        subtitle: "Whole numbers only—no angles, no square roots!",
        audio: "audio/slide-20.mp3",
        narration: "Pause and think. How can we check if four trees form a perfectly rotated square using only whole numbers—no protractors, no angles, and no square roots? Hint: think in steps on graph paper, like moving a chess piece.",
        content: {
          cards: [
            {
              icon: "🤔",
              tag: "THE BIG QUESTION",
              title: "Pure Integer Geometry",
              text: "How do you guarantee 90-degree corners and equal sides using only whole numbers?"
            },
            {
              icon: "♟️",
              tag: "CHESS HINT",
              title: "Think in Graph-Paper Steps",
              text: "Move dr rows down and dc columns right—how do you turn that step 90 degrees?"
            }
          ]
        }
      },

      /* 21. The "Knight's Move" Trick (90° Vector Rotation) */
      {
        id: "slide-21",
        type: "cards",
        badge: "STRATEGY • 90° ROTATION",
        title: "The \"Knight's Move\" Trick",
        subtitle: "Swap dr & dc, then flip the sign of dr!",
        audio: "audio/slide-21.mp3",
        narration: "Here is the magic trick on our 5 by 5 example! From A at 0, 1 to B at 1, 4, the step is down 1 and right 3. To turn 90 degrees clockwise, swap them and negate dr to get down 3, left 1. That lands directly on C and D!",
        content: {
          cards: [
            {
              icon: TILTED_SQ_SVG,
              tag: "STEP A → B",
              title: "A(0,1) → B(1,4): dr=+1, dc=+3",
              text: "Pick any two trees. Measure the step: 1 row down and 3 columns right.",
              tts: "From A at 0, 1 to B at 1, 4, the step is down 1 and right 3."
            },
            {
              icon: "🔄",
              tag: "THE 90° RULE",
              title: "(dr, dc) → (dc, -dr) = (+3, -1)",
              text: "Swap dr and dc, flip the sign of dr: 3 rows down and 1 column left!",
              tts: "Swap d r and d c, and flip the sign of d r: plus 3 down, minus 1 left."
            },
            {
              icon: "✅",
              tag: "EXACT CORNERS",
              title: "C = (4, 3) and D = (3, 0)",
              text: "Add (+3, -1) to B and A. Guaranteed equal sides and exact 90° corners!",
              tts: "Add plus 3, minus 1 to B and A to land on C at 4, 3 and D at 3, 0."
            }
          ]
        }
      },

      /* 22. Day 3 Part 2 — Implementation & 4× Counting Trap */
      {
        id: "slide-22",
        type: "code",
        badge: "DAY 3 PART 2 • BOSS CODE",
        title: "Code & The 4× Counting Trap",
        subtitle: "Why does naive counting give 4× too many?",
        audio: "audio/slide-22.mp3",
        narration: "Here is the Boss Fight code. Storing trees in a set gives instant lookup and automatic bounds checking! Golden Trap: each square has four edges, so naive counting counts every square four times. Sorting the four corners into a tuple inside a set fixes it cleanly.",
        content: {
          language: "python",
          filename: "day3_part2_boss.py",
          code: [
            "def solve_day3_p2(grid):",
            "  t = {(r, c) for r, rw in",
            "    enumerate(grid) for c, ch in",
            "    enumerate(rw) if ch == \"#\"}",
            "  found = set()",
            "  for r1, c1 in t:",
            "    for r2, c2 in t:",
            "      if (r1, c1) != (r2, c2):",
            "        dr, dc = r2 - r1, c2 - c1",
            "        c3 = (r2 + dc, c2 - dr)",
            "        c4 = (r1 + dc, c1 - dr)",
            "        if c3 in t and c4 in t:",
            "          sq = sorted([(r1,c1),",
            "            (r2,c2), c3, c4])",
            "          found.add(tuple(sq))",
            "  return len(found)"
          ].join("\n"),
          steps: [
            {
              lines: "2-5",
              note: "tree_set t gives instant O(1) lookup and handles out-of-bounds checks for free!"
            },
            {
              lines: "8-11",
              note: "For every pair (A, B), rotate (dr, dc) by 90° to compute corners c3 and c4."
            },
            {
              lines: "12-16",
              note: "4× Trap fix: sort all 4 corners into a tuple so found = set() counts each square once!",
              tts: "To fix the 4x counting trap, sort all four corners into a tuple so the found set counts each square only once."
            }
          ]
        }
      },

      /* 23. Mission Debrief — 4 Superpowers Unlocked */
      {
        id: "slide-23",
        type: "mission",
        badge: "MISSION DEBRIEF • 4 SUPERPOWERS",
        title: "4 Superpowers Unlocked!",
        subtitle: "Open your editors—let's save Christmas!",
        audio: "audio/slide-23.mp3",
        narration: "Mission debrief! In thirty minutes you unlocked frequency dictionaries, circular modulo math, greedy algorithms, 2D bounds scanning, and 90-degree integer vector rotation with set deduplication. Open your Python editors—it is time to save Christmas!",
        content: {
          goal: "4 real engineering tools ready for Advent of Code 2026 Days 1, 2, and 3.",
          steps: [
            {
              number: "01",
              title: "Day 1: Dict & Sorting",
              text: "Frequency dictionaries (dict) and sorting (count, id) pairs."
            },
            {
              number: "02",
              title: "Day 2: Clock & Greedy",
              text: "Circular math (% 6) and counter-clockwise Greedy selection.",
              tts: "Day 2: Circular modulo 6 math and counter-clockwise Greedy selection."
            },
            {
              number: "03",
              title: "Day 3: Grids & 90° Vectors",
              text: "2D bounds (max_size), 90° vector rotation (dc, -dr), and set deduplication.",
              tts: "Day 3: 2D grid bounds, 90-degree vector rotation, and set deduplication."
            }
          ],
          reward: "🎄 Open your editors—let's save Christmas!"
        }
      }
    ]
  };
})();
