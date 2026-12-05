# Instructor Speaker Notes — Advent of Code 2026: North Pole Coding Mission (30-Min Workshop)

**Audience:** Two sharp 12-year-olds (know `for`/`while`, lists, 2D matrices, recently built Bubble Sort).  
**Pacing:** Intro (~2 min) → Day 1 (~7 min) → Day 2 (~10 min) → Day 3 (~10–11 min).  
**Rule of thumb:** Never give away the tool on a Brainstorm Pause slide. Let them propose ideas first, validate what works, and upgrade together.

---

## Intro (~2 mins)

### Slide 1 — Advent of Code 2026: North Pole Coding Mission
- **Say:** "Welcome to the workshop. Today we're solving three real Advent of Code puzzles in Python. You already know loops, lists, 2D matrices, and Bubble Sort—today we're adding four real engineering tools on top of that."
- **Prompt:** "Which sounds trickier before we even start: counting crates, navigating a looping track, or hunting tilted squares in a forest?"

### Slide 2 — How Today's Mission Works
- **Say:** "Here's the split of responsibilities: I handle file loading and parsing the raw text into clean lists or grids. You two are the algorithm architects—you design the logic and write the core functions."
- **Expectation:** "There's no single 'right' first idea. Every time we hit a Brainstorm slide, throw out whatever comes to mind—even a slow brute-force idea is a great starting point we can upgrade."

---

## Chapter 1: Day 1 — Dusty Shed (~7 mins)

### Slide 3 — Day 1: The Dusty Shed (Part 1 Problem)
- **Say:** "Snowstorms grounded the planes, so we're loading an old Christmas train, but inventory logs are missing. You get a list of crate IDs. Goal: find the **3 most common IDs** and multiply them."
- **Check:** Point to the 21-item sample list. "Before we code anything, we always verify the small example: `57` shows up 6 times, `43` five times, `76` four times → `57 × 43 × 76 = 186,276`."

### Slide 4 — Brainstorm Pause: How Do We Count Fast?
- **Hold here — NO spoilers.**
- **Ask:** "Imagine 1,000 numbered crates dumped on the floor. How do you find the top 3 most common numbers without walking past every crate 1,000 times?"
- **Guiding follow-ups:**
  - If they suggest counting each ID one by one: "How many steps is that if there are 100,000 crates?"
  - Bridge to prior knowledge: "Remember Bubble Sort? If the list were already sorted, where would all the `57`s be?"
  - Bridge to `dict`: "If you only had a pen and a piece of paper, how would you tally them in a single walk through the room?"

### Slide 5 — Two Ways to Solve It (Choosing Our Strategy)
- **Say:** "Both of your instincts are real algorithms! Path A sorts first so identical IDs sit side by side. Path B—a Python `dict`—is literally that two-column paper tally notebook (`ID → Count`), and it only walks through the list **once**."
- **Ask:** "Looking at `{57: 6, 43: 5, 76: 4, 78: 3, 45: 2, 55: 1}`, how do we get the top 3 out of a dictionary?"

### Slide 6 — Day 1: Implementation Blueprint
- **Walkthrough (step through code lines):**
  1. Fill `counts = {}` in one `for` loop.
  2. Convert to `(count, item_id)` pairs.
  3. Sort with `pairs.sort(reverse=top)` (mention they can even plug in their own Bubble Sort first to see it work!).
  4. Multiply `pairs[0][1] * pairs[1][1] * pairs[2][1]`.
- **Socratic check:** "Why did we put `counts[item_id]` **first** in the tuple `(count, item_id)` instead of `(item_id, count)`?" *(Because Python sorts tuples by their first element!)*

### Slide 7 — Day 1: Part 2 Twist & Edge Cases
- **Say:** "Part 2 flips the puzzle: multiply the **3 least common** IDs (`78 × 45 × 55 = 193,050`)."
- **Ask before revealing:** "How many lines of code do we change?" → *Just 1 (`reverse=False`).*
- **Edge-case discussion:**
  - "What if two IDs are tied for 3rd place? How does Python break ties in `(count, item_id)`?" *(By the second element, `item_id`!)*
  - "Why does a dictionary crush Bubble Sort if the train has 100,000 crates?" *(One pass `O(N)` vs. `O(N²)` swaps.)*

---

## Chapter 2: Day 2 — Fulminating Farmland (~10 mins)

### Slide 8 — Day 2: Fulminating Farmland (Part 1 Problem)
- **Say:** "A farm robot drives along an infinite repeating loop of 6 colored waypoints: `r-o-y-g-b-v`. It starts on `r`, and each letter in the program tells it to drive forward to the **very next** waypoint of that color."
- **Trace together:** Walk through `obbvb`: `r→o (+1)`, `o→b (+3)`, `b→b (+6)`, `b→v (+1)`, `v→b (+5)` = **16**.

### Slide 9 — Brainstorm Pause: Measuring Distance on a Loop
- **Hold here — NO spoilers.**
- **Ask:** "Since the track goes on forever, we don't want to build a giant string. How do we compute the exact forward distance between any two colors using just numbers?"
- **Mini-challenge:** "Test your mental model: if you're on `v` going to `b`, how far? If you're on `b` going to `b`, how far?" *(5 steps; 6 steps—NOT 0!)*

### Slide 10 — The 6-Color Clock (`% 6`)
- **Say:** "Draw the 6 colors clockwise like a 6-hour clock: `r=0, o=1, y=2, g=3, b=4, v=5`. Moving forward around the clock is just `(target - current) % 6`."
- **Highlight the Golden Trap:** "Check `b → b`: `(4 - 4) % 6` gives `0`. Why is `0` a bug here?" *(The robot isn't allowed to sit still—it has to drive a full lap of 6 to the next `b`!)*

### Slide 11 — Day 2 Part 1: Implementation
- **Walkthrough:** Show `COLORS = "roygbv"`, `step_distance`, and the main loop.
- **Quick mental checks:**
  - "`roygbv` starting on `r`: `r→r` is 6, then five +1 steps → `6 + 5 = 11`!"
  - "`vvvvvv` starting on `r`: `r→v` is 5, then five `v→v` laps of 6 → `5 + 30 = 35`!"

### Slide 12 — Day 2 Part 2: The Broken Keyboard Twist
- **Say:** "The program is too short, and the Elves' keyboard is broken—we can't type new letters, only **rearrange** the existing ones. The Elves' strategy: at every step, pick the remaining letter that maximizes the jump."
- **Verify:** "`rybryb` rearranged greedily becomes `rrbbyy` → `6 + 6 + 4 + 6 + 4 + 6 = 32`."

### Slide 13 — Brainstorm Pause: Thinking "Greedy"
- **Ask (NO spoilers):** "Suppose the robot is standing on Orange (`o`, position 1). Which color gives the longest jump?"
- **Follow-up:** "Okay, `o` gives 6. If we're out of `o`, what's second best? Third best? Look at the 6-color clock—which direction are your choices moving?" *(Backwards / counter-clockwise!)*

### Slide 14 — The Greedy Clock Pattern + Day 1 Callback
- **Flip the flashcards together:** Offset `0` → distance 6, Offset `1` → distance 5, ..., Offset `5` → distance 1.
- **Ask for the Day 1 connection:** "Since we can reorder the string any way we want, does the original order of `program` matter anymore? What data structure from Day 1 fits here?" *(A frequency count: `counts = [0] * 6`!)*

### Slide 15 — Day 2 Part 2: Greedy Code
- **Walkthrough:** Frequency list `counts`, `while left > 0`, inner loop `for off in range(6)` checking `cand = (curr - off) % 6`.
- **Fun observation to point out:** "Look what happens whenever you pick distance 6 (`off == 0`): `curr` doesn't change! So the robot automatically burns through **every single remaining copy** of that color in a row before jumping to another color."

---

## Chapter 3: Day 3 — Foggy Forest (~10–11 mins)

### Slide 16 — Day 3: Foggy Forest (Part 1 Problem)
- **Say:** "We're checking whether a misty forest is natural or planted by Elves, who leave trees (`#`) at the 4 corners of squares. Part 1: count all **grid-aligned** squares of 4 trees."
- **Check the 3 benchmarks:** Outer 4 corners = `1`, `#.#.#` checkerboard = `5`, solid 5×5 of `#` = `30`.

### Slide 17 — Brainstorm Pause: Searching a 2D Matrix
- **Hold here — NO spoilers.**
- **Ask:** "If I point to one tree and say 'This is the top-left corner `(r, c)` of a square', what is the **ONLY** other piece of information you need to check if a square exists there?" *(Just the side length `size`!)*
- **Follow-up:** "How do we make sure `r + size` and `c + size` don't crash with an `IndexError`?"

### Slide 18 — Day 3 Part 1: Grid Scan
- **Walkthrough:** 3 nested loops (`r`, `c`, `s`), skipping `.` with `continue`, and capping `s` with `lim = min(rows - 1 - r, cols - 1 - c)`.
- **Ask:** "Why `rows - 1 - r` instead of `rows - r`?" *(Because grid indices go from `0` to `rows - 1`!)*

### Slide 19 — Day 3 Part 2 (Boss Fight!): Rotated Squares
- **Say:** "Boss Fight! The Elves didn't always align their squares with the rows and columns—squares can be tilted at **any angle**."
- **Visual check:** Point to `.#... / ....# / ..... / #.... / ...#.`. "Notice those 4 trees form one tilted square—and on a solid 7×7 grid, tilted squares push the total all the way to **196**!"

### Slide 20 — Brainstorm Pause: Tilted Squares Without Trigonometry
- **Hold here — NO spoilers.**
- **Ask:** "How can we check if 4 trees form a perfectly rotated square using **only whole numbers**—no protractors, no angles, and no square roots?"
- **Hint if stuck:** "Think of moving a knight on a chessboard: if one side goes 1 row down and 3 columns right, how do you walk a 90-degree turn of the exact same length on graph paper?"

### Slide 21 — The "Knight's Move" Trick (90° Vector Rotation)
- **Walk through on the 5×5 example:**
  - `A = (0, 1)`, `B = (1, 4)` → step is `dr = +1` (down 1), `dc = +3` (right 3).
  - **90° Clockwise Rule:** Swap `dr` and `dc`, and negate `dr` → `(+3, -1)` (down 3, left 1).
  - Apply to `B`: `(1 + 3, 4 - 1) = (4, 3) = C`. Apply to `A`: `(0 + 3, 1 - 1) = (3, 0) = D`.
- **Ask:** "Why are all 4 sides guaranteed equal without ever taking a square root?" *(Every side is a `1`-by-`3` right-triangle step!)*

### Slide 22 — Day 3 Part 2: Implementation & The 4× Counting Trap
- **Walkthrough:** Build `t` (`tree_set`), loop over pairs `(A, B)`, compute `c3` and `c4`, check `c3 in t and c4 in t`.
- **Highlight `set` bonus:** "Notice we don't even need a bounds check anymore! If `c3` falls off the grid—like `(-1, 5)`—it's simply not in `tree_set`."
- **Golden Trap Question:** "If we just do `squares += 1` every time we find a match, why is our answer **4 times too big**?" *(Because we'll rediscover the exact same square starting from `A→B`, `B→C`, `C→D`, and `D→A`!)*
- **Fix:** Normalize with `tuple(sorted([A, B, c3, c4]))` and add to `found = set()`.

### Slide 23 — Mission Debrief: 4 Superpowers Unlocked
- **Recap the 4 tools:**
  1. **Day 1:** Frequency `dict` & sorting `(count, id)` pairs.
  2. **Day 2:** Circular `% 6` clock math & counter-clockwise Greedy.
  3. **Day 3 Part 1:** 2D grid scanning & safe `max_size` bounds.
  4. **Day 3 Part 2:** 90° integer vector rotation `(dc, -dr)` & `set` deduplication.
- **Close:** "Open your editors—I'll drop in the input loader, and let's save Christmas!"
