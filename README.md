# Drop Sleuth

A logic puzzle about time: you see the **final board** of a finished token-dropping game and work out the **exact order** in which every token was dropped.

**▶ [Play it in your browser](https://edev21.github.io/drop-sleuth/)** (phone or computer)

It runs completely in the browser. The interesting part is under the hood: a solver that counts trillions of possible orders in milliseconds, and a generator that makes puzzles with exactly one answer, up to 10×10, in seconds.

<p>
  <img src="docs/home.png" width="260" alt="Home screen with the daily puzzle and the three modes">
  <img src="docs/play.png" width="260" alt="A 7 by 7 board, half solved, with pen and pencil numbers on the tokens">
  <img src="docs/ten-by-ten.png" width="260" alt="A 10 by 10 board with 52 tokens at the start of a puzzle">
</p>

## Try one

Two players dropped tokens into columns. Red went first, so Red has the odd turns and Blue the even ones. The game ended the moment someone made 3 in a row. `A3` was dropped on turn 4. When was every other token dropped?

```
        A      B      C      D
  4     .      .    [ R ]    .
  3   [B:4]    .    [ B ]  [ R ]
  2   [ B ]    .    [ R ]  [ R ]
  1   [ R ]  [ B ]  [ B ]  [ R ]
```

<details><summary>Solution</summary>

`A1 A2 D1 A3 D2 C1 C2 C3 C4 B1 D3`

Eleven turns, so Red moved last, and Red's only line is D1-D2-D3. A token can't be dropped before the ones below it, and the given fixes turns 1 to 4. The rest follows. Without the given there would be 78 possible orders, with it there is one.
</details>

**In the app:** 780 stages from 4×4 to 10×10 in three modes. *Easy* has small 4×4 boards. In *Normal* players can miss a win (5×5 to 10×10). In *Smart players* they never do and always block, which gives you extra clues. A first visit starts with three tiny boards that teach the rules by playing. Bigger sizes open one by one as you finish stages. A daily puzzle with a streak, and a timed mode per size with new boards made on the device. Pen and pencil marks, hints, undo, a rule checker, a timer, saved progress (a half-solved stage opens again as you left it), sounds for clicks and solved boards, and light or dark, both in a small settings page.

## How it works

### Counting trillions of orders

Trying every order is hopeless. But tokens fall, so **the height of each column says exactly which tokens are on the board**. However you got there, the number of ways to finish is the same, and has to be worked out only once per position.

One of the 8×8 stages has 40,000,000,000,000 possible orders without its givens (the turn numbers you get at the start). They go through only 27,824 positions, and counting them takes about 6 ms.

To choose a good given, the generator needs this count for *every* token. Instead of one count per token, it walks the positions once in each direction: ways to get here × ways to finish from here. That gives all the answers at once and made this step 5 to 12 times faster.

→ [`solver.js`](src/engine/solver.js)

### Making a puzzle

1. **Find a promising game.** Playing a game is almost free, checking one is expensive. So play 200, pick the one whose column heights promise the fewest orders, and improve it by replaying its last moves in other ways.
2. **Do that 10 times and compare.** About 500 random samples per game predict well which one will need the fewest givens, without an exact count. (4×4 and 5×5 skip these two steps and just take random games.)
3. **Add givens** one at a time, always the one that leaves the fewest orders, until one is left. Hopeless games are dropped early.
4. **Prove the minimum.** Collect wrong orders that still fit, find the smallest set of givens that rules them all out, and repeat until none fits. (An *implicit hitting set*.) On a few 10×10 boards this stops at a step limit before the proof is complete.

Every limit counts steps, never time. So a seed gives the same puzzle on a slow phone and a fast PC.

→ [`generator.js`](src/engine/generator.js), [`gameSources.js`](src/engine/gameSources.js), [`estimate.js`](src/engine/estimate.js), [`fewestGivens.js`](src/engine/fewestGivens.js)

### Rules as plug-ins

"Never miss a win" and "always block" are small objects with optional hooks, used by the solver and the game simulator. There is one design rule: a rule may only look at the current position, never at the history of the game. Otherwise the solver could not reuse its counts.

→ [`rules.js`](src/engine/rules.js)

## Results

Average time to generate one Normal puzzle:

| Board | First attempt | Now |
|---|---|---|
| 8×8 | no puzzle in several minutes | 0.9 s |
| 9×9 | 38 s | 2.6 s |
| 10×10 | 124 s | 3.6 s |

<sub>On my PC. Now: 20 puzzles per size, one at a time. First attempt: 16 (9×9) and 5 (10×10) puzzles, with four jobs running at once, so a bit pessimistic. The limits on givens also changed along the way.</sub>

The biggest step was not a faster solver. A profile showed that even a 10× faster one would have made zero 7×7 puzzles, because nearly every game it was given needed too many givens. [Choosing better games](BUILD_LOG.md#choosing-which-games-to-check) took Normal 7×7 from 38 s to 0.5 s per puzzle.

**Why not a ready-made solver?** I compared mine with Google's OR-Tools CP-SAT:

| Job | This solver | OR-Tools |
|---|---|---|
| Is the answer unique? (10×10, median) | 2.4 ms | 4.3 ms |
| Count all orders (8×8, 10^14 of them) | 7 ms | not possible, it lists them one by one |
| Prove the fewest givens (8×8 Normal) | 8 ms | 2.8 s |

At first only OR-Tools could do the last one. Seeing how it did that is what led to step 4 above. I have not compared with tools made for counting, or with a model written by an OR-Tools expert. [Details](BUILD_LOG.md#our-solver-against-a-ready-made-one-or-tools)

## How I know it's right

- A separate brute-force counter agreed on 8,151 small boards, with no differences.
- OR-Tools found the same single answer for all 420 stages the app had at that time, and the same fewest givens in 84 of 84 games.
- More than 430 tests. They check that every stage has exactly one answer, and include the sample puzzles I solved on paper before there was any code.
- After an optimization of the solver, the generator had to make exactly the same puzzles as before, for up to 522 recorded ones.

## Built with

React 19, Vite and Vitest, in plain JavaScript. No backend and no database: stages and daily puzzles are JSON files, progress stays in the browser.

## Next

- A solver that thinks like a person, with named techniques. That would give real difficulty levels and hints that explain *why*.
- An Android app on Google Play, made from this same code with Capacitor. The project is in [`android/`](android/), not released yet.

## Rights

© 2026 edev21. All rights reserved. The code is public so you can read it and see how it works. Please don't copy, reuse or publish the game, its code, puzzles or artwork without my written permission.

React, Capacitor and the fonts belong to their authors and keep their own licences.
