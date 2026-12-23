# Build Log

Oldest first. Times are from my own PC, often with several jobs running at once. Compare numbers inside one table, not between tables. "Givens" are the turn numbers a puzzle shows at the start.

## Start here

- **[Measuring before optimizing](#the-bottleneck-was-not-the-speed):** a 10× faster solver would still have made zero 7×7 puzzles.
- **[The idea that made big boards possible](#choosing-which-games-to-check):** play many cheap games, pick the best, then improve them.
- **[Why not use a ready-made solver?](#our-solver-against-a-ready-made-one-or-tools)** A comparison with Google's OR-Tools, and [what I took from it](#fewest-possible-givens-with-our-own-solver).
- **[When "0 games rejected" means the opposite](#one-cut-off-formula-instead-of-calibrated-cut-offs)** of what the AI said it means.

---

## Planning

**Spotted a deduction.** With "players never miss a win", the winner's previous move is tied to the final one. The AI checked about 38,000 cases: in 2×2 it is always the token under or beside the final one.

**Solved the samples on paper.** Good, but bigger boards are hard to track. **Decision:** pencil marks from the first version on.

## Engine and first playable version

**Solver checked against a second one.** Tests first. The JavaScript solver reproduced every count of the Python scripts from planning. We also broke the code on purpose three times, to prove that the tests catch real bugs (5, 2 and 18 tests failed).

**Caught wasted work in the cleanup step.** The AI's code re-checked every given, including the last one added. That one is always needed: before it, the puzzle had several answers, and removing earlier givens only allows more.

**Caught wasted work in `buildLines`.** It tried every cell as the start of a line, also where the line can't fit. While measuring that, the AI noticed that the same lines were rebuilt on every solver call. Fixing both made the generator 1.7 to 3.5 times faster.

**My decisions for the app:**
- A turn may be written on two tokens at once, so you can try ideas. Check marks the wrong one.
- Fixed stages instead of three difficulty levels, the same for every player. A test checks that each one has exactly one answer.
- Best run: fewer hints wins first, then the faster time.

## Big boards: measure first

Generating one 8×8 puzzle did not finish in several minutes. Tried something smarter than brute force.

**The cause was not one slow count.** Choosing each given ran a full count once per token. Forward-backward counting gives the answer for every token at once: one pass forwards, one backwards, multiply at each move.

| Board | Choosing one given: before | After | |
|---|---|---|---|
| Normal 6×6 | 242 ms | 47 ms | 5× |
| Hard 7×7 | 650 ms | 59 ms | 11× |
| Normal 8×8 | 18.0 s | 1.5 s | 12× |

**AI mistake:** its first test for this was wrong twice (tokens pinned to turns of the wrong colour, and a given that was overwritten).

**My question: why base 9 for every column?** Positions were about to get a number as their memo key, with base 9 for every column. I asked if the number has to be that big. With a base per column (its final height + 1) the keys stay below 1.8 million instead of 43 million, small enough for a plain array instead of a Map. One 8×8 count went from 422 to 208 ms.

**Proof that nothing else changed:** the regenerated stages file was byte-identical after each step.

**Higher givens limits are no fix.** Without a limit an 8×8 puzzle takes 0.12 s, but it shows 11.5 of 24 tokens. What is left to find is about a 5×5 puzzle.

## The bottleneck was not the speed

**My rules for boards:** at least half full, and a limit on givens per size. With those, 60 seconds of generating 7×7 gave zero puzzles.

**Profile:** games that reach the solver start at 10^8 to 10^11 possible orders, and each given removes about a factor of 10. They need 9 or 10 givens, and the limit was 6.

**Lesson:** a solver 10× as fast would still give zero puzzles. What had to change was *which games* we try.

**What makes a board need few givens?** 1,200 games, about 20 features each:
- Givens ≈ log10(orders) / 1.1. Once the order count is known, no other feature adds much.
- A free formula predicts the order count from the column heights alone: the number of ways to merge the column stacks, `tokens! / (h1! × h2! × …)` (R² 0.97 in Normal, 0.87 in Hard).

So a promising game can be recognised without solving it.

## Choosing which games to check

Playing a random game costs almost nothing, checking one costs a lot. So we tried smarter ways to pick, 75 seconds each:
- **Best-first (my idea):** play thousands of games, check only those with the lowest merge count.
- **Climbing:** replay the last moves of a game differently and keep what is better.

| Seconds per puzzle | Random | Best-first | Climbing |
|---|---|---|---|
| Normal 7×7 | 37.6 | **0.5** | 0.9 |
| Hard 7×7 | 18.9 | 0.8 | **0.5** |
| Normal 8×8 | none found | **6.8** | 18.8 |
| Hard 8×8 | 77.6 (1 puzzle) | none found | **8.4** |

**Then my next idea: best-first, and climb each pick.** In a second run Normal 8×8 went from 6.4 to 3.1 s with it, so that is what we built in.

- **Same seed, same puzzle:** my best-first batch was first limited by time, so a slower computer would have made other puzzles. Now a batch is a fixed number of games.
- **On 4×4 this is a trap:** it keeps finding the same few tight boards (127 different ones instead of 10,358). Small boards stay random.
- **8×8 limit:** none of about 590 tightly packed 8×8 boards could do with 8 givens, so my limit there is 10.

## The boards all ended the same way

Before making stages I asked for a check of how different the big boards are. Every board was unique, but the search had a favourite: a vertical line on top of a tall column. Players would learn that "the last token is the top of a vertical four".

**Decision:** every puzzle gets a random winning direction and a few extra tokens, with extra givens to match, from formulas based only on board size.

| Vertical wins | Before | After |
|---|---|---|
| Normal 7×7 | 61% | 22% |
| Hard 7×7 | 88% | 24% |
| Normal 8×8 | 80% | 28% |
| Hard 8×8 | 100% | 28% |

It costs about twice the time per puzzle. Mirror images now also count as the same board.

## 9×9 and 10×10, the first slow version

**Decision:** big boards stay at least half full too. Fewer tokens would mean fewer givens, but then a bigger board is pointless.

It worked, at 38 s per puzzle for Normal 9×9 and 124 s for Normal 10×10. Hard 10×10 took 5 to 18 minutes.

**Found:** on big Hard boards the slow part was getting a *starting* game at all. Players who never miss a win end the game early: of 340,000 random Hard 10×10 games, 4 reached 50 tokens. Now a short game is grown step by step towards the target. Hard 10×10: 48 s.

**AI mistakes:** a 10-minute limit in its test script kept counting while the computer slept, so several rows were garbage and had to be redone. Two forgotten jobs ran for 20 minutes in the background. And it badly underestimated the run times, twice.

## One cut-off formula instead of calibrated cut-offs

The generator gives up on hopeless games early. That limit was measured per level, and measuring again took hours.

**AI mistake, and I pushed back:** it said the cut-off "hardly matters", because it rejected 0 games. I said that means the limit is too high, and asked to set it with the math we already have. Right: part of it was switched off for every puzzle with extra tokens, and on two levels it could never reject a realistic game.

**Now:** 10^(1.05 × (givens left + 1)) orders, one formula for every size, checked before the first given and after each one. On 2,230 games it keeps 411 of the 412 good ones. (1.00 loses 14, 1.10 notices hopeless games later.)

**More AI mistakes:** its first simulation had an off-by-one that showed a big fake win: a cut-off that accepted *more* games than no cut-off. And its first version capped the count at `maxOrders + 1`, which does nothing above 2^53, where adding 1 no longer changes a number. There is a test for that now.

## A mode where players also block

**My idea (Expert):** on top of "never miss a win" (Hard), players also always block the opponent's win.

**Found while trying it:** the rule adds less than it sounds. If you ignore a threat, the opponent wins on the next move, so the game ends there. Blocking only changes the loser's *last* move. What it does add: games end with a fork or a trap.

I played one, liked it, and asked whether it should replace Hard: longer games should need less searching. Right about the length (half-full 8×8 games go from 0.5% to 30%), but it wasn't faster yet. **Decision:** keep both and compare. A test compares the solver with a separate brute force on 200 games.

## Generator up to 27× faster on 7×7 and 8×8

I asked to compare the modes and find each one's bottleneck first.

**Found:** 50 to 80% of the time was *playing* games, because every move re-checked every line.

**Built:** a running count of tokens per line, so "can Red win here?" is one lookup. The solver works out once which lines can end in which cell, and makes no lists or objects per position. The output was identical on 450 recorded puzzles. After that we tuned the search again.

| Seconds per puzzle | Normal | Hard | Expert |
|---|---|---|---|
| 6×6 | 0.09 → 0.05 | 0.07 → 0.03 | 0.15 → 0.03 |
| 7×7 | 1.00 → 0.20 | 1.63 → 0.10 | 4.57 → 0.17 |
| 8×8 | 4.91 → 1.31 | 3.76 → 0.53 | 6.65 → 0.32 |

My idea was right for Expert after all: without any climbing it is just as fast.

## 9×9 and 10×10 in seconds

**Found:** nearly all the time was the solver, and 60 to 80% of that was Map lookups.

**Built:** positions get a number in the order they are finished. A position always finishes after everything it leads to, so the second pass just walks the list backwards, without lookups. Identical puzzles. Normal 10×10 went from 58 to 19 s, and peak memory on 10×10 from 3.7 to 0.8 GB.

**AI mistake:** "search is so cheap here that more climbing must pay off". 6 seeds seemed to prove it (13.5 → 6.5 s), 24 seeds showed no difference. **Lesson:** 6 seeds is not enough to pick a setting.

## Fewer givens on big boards, and faster

**Problem:** 9×9 and 10×10 showed 37 to 48% of their tokens. Solving 10 games and keeping the best saves about 4 givens but takes 10× as long.

**My idea:** look at several boards, try one given on each, and continue with the best. "Orders left after one given" did predict the final number clearly better than anything else (591 games), but solving one given on 10 boards was still too slow.

**What made it cheap:** estimating that number from about 500 random samples, by taking tokens off the final board in reverse. 10 to 60 ms instead of seconds, and it picks almost as well.

**Then the same trick for the first givens.** On 10×10 nearly all time went into counting for the first three. From samples they are as good (72 games), and solving a 10×10 is about 5× faster. Normal 10×10: 15.1 → 2.9 s.

**My limits on givens:** 6×6 4, 9×9 14, 10×10 19. Normal gets 15 and 22 on the two big sizes: with the shared limit, 9×9 took 34 s and none of 8 puzzles on 10×10 finished within 90 s.

**AI mistake I caught:** it showed a 20 s and an 8 s average for the same level without saying why. With 10 to 16 puzzles, one slow puzzle decides the average. Look at the median too.

## 420 stages, random stages and a new look

- **All 21 packs generated in about 8 minutes,** one puzzle at a time. Average seconds per puzzle (Normal / Hard / Expert): 8×8 0.9 / 0.7 / 1.1, 9×9 2.6 / 2.7 / 2.0, 10×10 3.6 / 4.8 / 4.0. The longest took 16 s.
- **Found on the way:** the generator tests silently skipped Expert, because it had no seed count.
- **Random stages in the browser:** made in a Web Worker, so the page never froze for more than 63 ms. The seed is in the address, so refreshing gives the same puzzle.
- **Checked with numbers:** red tokens had only 2.45:1 contrast on the first brown board. The limit is now 3:1, also on the darkest wood grain.

## Our solver against a ready-made one (OR-Tools)

Why write a solver when there are ready-made ones? I asked to try one: Google's OR-Tools CP-SAT 9.15, with the same rules, outside the repo. The first OR-Tools version was weak, so I asked for a fairer test: four groups of settings, the rules written in two ways, and remembering every other answer it has seen. The table has its best result per job.

**Same answers:** equal order counts on 210 small boards, and it confirmed that all 420 stages have exactly one answer, the same one as ours.

| Job | Ours | OR-Tools (best version) |
|---|---|---|
| Is the answer unique? 7×7 / 10×10 stages, median | 0.3 / 2.4 ms | 2.0 / 4.3 ms |
| Count all orders, 8×8 without givens (10^14) | 7 ms | not possible: it lists them one by one |
| Choose givens fast, 7×7 Normal (6 games) | 9.8 givens, 10 ms | 10.3 givens, 285 ms |
| Choose givens fast, 10×10 Normal (4 games) | 29.8 givens, 1.1 to 2.3 s | 31.0 givens, about 5 s |
| The **fewest possible** givens, with proof (84 games, 5×5 to 8×8) | had the minimum in 57 games, 1 or 2 too many in 27 | all 84 |

So ours was faster at these jobs, but OR-Tools could do something ours couldn't. The next section is about that.

**AI mistakes:**
- It said the generator *needs* to count orders to choose good givens. Wrong: without counting, the givens are about as good. Counting makes it 3 to 40 times faster.
- It said OR-Tools wins above 10×10. That was mostly our own size limit, not the method. The solver can now also handle bigger boards, with a slower memo that no stage needs.

## Fewest possible givens with our own solver

I asked for a test: can our solver find the fewest givens too, without making the generator slower?

**How:** start from the generator's givens and ask "is there a set with one fewer?" until the answer is no. The solver finds a wrong order that still fits. A small search finds the smallest set of givens that rules out all wrong orders seen so far. Repeat until no wrong order fits. (This is known as an implicit hitting set.)

**Right:** the same minimum as OR-Tools in 84 of 84 games, and faster: 8 ms against 2.8 s on Normal 8×8. On 10×10 OR-Tools proved 0 of 4 in 40 s.

| 420 stages (Normal / Hard / Expert) | Givens before → fewest | Extra time, median |
|---|---|---|
| 7×7 | 8.50 → 8.20 / 7.90 → 7.85 / 7.20 → 6.90 | 2 to 3 ms |
| 8×8 | 12.30 → 11.90 / 11.85 → 11.45 / 10.80 → 10.35 | 6 ms |
| 9×9 | 17.60 → 17.05 / 16.45 → 15.85 / 14.65 → 14.10 | 14 to 18 ms |
| 10×10 | 25.20 → 24.35 / 21.45 → 20.85 / 19.65 → 18.70 | 47 to 59 ms |

Proven minimum on 418 of the 420 stages. The other two (10×10) ran into the 0.3 s limit of that test.

**AI mistakes:** its first script started from zero givens, the slowest question there is (2.9 s for one 9×9). And it stopped after a fixed *time*, which would give a slow phone another puzzle than a PC for the same link. The real one counts steps.

## Two modes instead of three

**My calls:** Hard is out of the app, and Expert is now "Smarter players: never miss a win, always block". The engine keeps Hard, because Expert uses its rule. Finished stages and best times are kept.

The 280 remaining stages got the fewest givens in place: 72 changed, with the same numbers, boards and answers. Regenerating would have been simpler, but it sorts by givens and could have given a saved time to another board.

**Caught while planning:** an old link to a Hard stage would have crashed the app, and regenerating only the Expert stages would have brought all the Hard ones back.

## Lighter boards and a clearer play page

After playing with the new look I found the boards too dark, pen and pencil too alike, and the selected token too weak.

- Selecting a token now also softly marks every token with a lower number. Hint and Clear ask first.
- The board is light oak now, with a drawn wood grain, in a walnut frame.
- A darker wood needs darker tokens, so red and blue got deeper (red is at least 3.1:1 now).

## Drop Sleuth: three modes and a settings page

The game got its name, and the menu its final shape: **Easy** (4×4), **Normal** (random players) and **Smart players**, both 5×5 to 10×10. 740 new stages took about 17 minutes to generate.

**2×2 givens limit, measured** (60 puzzles each, ms per puzzle / average givens / different boards): limit 1: 1.8 / 1.6 / 57 of 60; limit 2: 0.8 / 2.4 / 60; limit 3: 0.7 / 3.1 / 59. I took 2, the same as 3 in a row on 4×4.

## Timed mode and sizes that open one by one

**My calls:** solve as many new boards as you can before the time is up. Skipping is free, and the clock never runs while a board is being made. 5 finished stages open the next size.

**Can a phone make boards in time?** Measured before building the screen, in a Web Worker on my PC: 10×10 takes 2 to 3 s on average, 6 s at most (the slowest 9×9 took 12 s). Even 3× slower, that is usually less than a person needs to solve a board. So the next two boards are made while you play.

## A daily puzzle, made a year ahead

The same date must give everyone the same puzzle. Making it on the phone from the date would break that: every generator improvement would change it, and two app versions could disagree about "today". So a script makes each date once and never again. 383 days took under 4 minutes, and a test checks that each has exactly one answer.

## A tutorial you play, not read

**My call:** a first visit opens three tiny boards instead of the menu, one idea each: tokens fall, players take turns, the last move wins.

They are real puzzles, checked by the solver like every stage. The givens are picked so that the lesson's idea is the step you need. A test also checks that the last lesson would have two answers without its given.

## A half-solved stage stays half-solved

Leaving a 10×10 could throw away an hour of work. Now a stage opens again as you left it, with its timer.

**My call:** the time counts from opening a stage. The AI suggested counting from the first number written, but then you could study a board, leave, and come back to 0:00.

**A trap in Restart:** React builds the new play area before it cleans up the old one, so a restarted stage would have loaded the marks it was about to clear.

## A sound for a solved board

Four soft marimba notes, made on the spot with Web Audio, so there is no sound file to download or license.

## One codebase, now also an Android app

Capacitor puts the same web game inside an Android app.

The AI had said it could stay. It can't: a phone may clear it when space runs low. The app now saves in Android's own app storage.

**Measured, killing the app on purpose:** with `localStorage`, progress saved 2 s before the kill was lost. Now it is on the disk within 0.9 s.
