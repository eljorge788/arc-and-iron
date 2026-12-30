# Change log

Every push to Arc & Iron gets an entry here, newest first: what was added, changed and fixed, and the tests run for it.
Results of every full test run are in [tests/TEST-LOG.md](tests/TEST-LOG.md).

**Version numbers:** the last number goes up for fixes, the middle one for new features, the first for a change so big that old habits or data work differently. The number shows at the bottom of every tab in the app.

## 1.10.0 · 2026-12-30

**Changed**
- **Plate changes are planned over the whole workout** (Chris's idea of an easy-transition option, built into both choices instead of added as a third). Before, each change was picked on its own and Fewest or Smallest plates always came first. Now the app picks the loadouts that move the fewest plates in total, and that choice settles ties. Smallest plates never uses a bigger plate than the workout's weights need, unless pieces sharing a pile leave no other way.
- You'll need reads the same plan as guided mode, so the starting plates and the plates to have out always match the steps.

**Fixed**
- Changing a plate-loaded weight in the middle of a workout: the step now says which plates to move, and later steps count from what is really on the piece. Before, the change was not listed.
- Starting part way into a workout now says what to load, instead of taking off plates that were never put on.

**Known issues**
- Fewest plates can start with a plate or so more on than before, so one can come off later.
- A workout left unfinished in 1.9.2 gets the new plan when you continue it, so check the first plate change against what is on the piece.

**Tests:** full set, 78 of 78, four of them new. Known bugs put back on purpose: eight of eight caught (the first run caught seven, so one test was tightened). The planner was also compared with every possible loadout in 598 random one-piece workouts: it matched the best answer in all of them and moved about 9% fewer plates than 1.9.2. In random workouts with two pieces on one pile it moved about 11% fewer. Not tested on a real iPhone.

## 1.9.2 · 2026-12-28

**Tests only; the app works the same as 1.9.1.** Added a test with two adjustable pieces that share a weight: turning it off on one leaves the other. Known bugs put back on purpose: four of four caught, checked before this was written. Full set, 74 of 74.

## 1.9.1 · 2026-12-28

**Fixed** (Chris found it)
- Turning off a fixed weight under today's equipment also turned off the same weight on the adjustable. The app stored the weight, not which piece it was on. Each piece now has its own switch, and the same goes for turning off a weight on the adjustable.
- With the fixed one off, workouts name the adjustable as the piece to use, and matching-pair moves no longer count on fixed pairs that are off.

**Known issues**
- Workouts already built don't change; build again after changing today's equipment.

**Tests:** full set, 73 of 73, one of them new. Known bugs put back on purpose: three of four caught (first published as four of four, which was wrong; the fourth is covered in 1.9.2). Not tested on a real iPhone.

## 1.9.0 · 2026-12-28

**Added**
- **Plates from your other setups** (Chris's request): on a plate-loaded piece, Plates from lists the plate sets in your other setups, and plates a piece there keeps as its own. Picking one copies it into this setup.

**Fixed**
- A new setup copies the gear of the current one but left its plate sets behind, so a piece on a shared set lost its plates and every weight. New setups now bring the sets along. Setups already hit are repaired when the app opens, unless plates were typed in for that piece since.

**Known issues**
- It's a copy. Buying or changing plates means updating each setup that has them.
- If the original set was deleted from every setup, there is nothing to repair from.

**Tests:** full set, 72 of 72, three of them new. Known bugs put back on purpose: six of six caught, after two got past the first draft of the tests. Not tested on a real iPhone.

## 1.8.1 · 2026-12-26

**Tests only; the app works the same as 1.8.0.** The test that hard-day notes stay away when no program is running was too weak to notice if they didn't. It now checks four training days in a row. Known bugs put back on purpose: four of four caught. Full set, 69 of 69.

## 1.8.0 · 2026-12-26

**Added**
- **Type of workout for each plan day** (Chris's request): tap the type under a day on the weekly plan builder to pick flow, conditioning, strength or mixed. It holds for every week. Days left on the app's pick work as before, and picking one day never moves the others.

**Changed**
- Each plan day's type now shows on every weekly plan, not only while a program is running. The notes about hard days still need a running program.

**Known issues**
- Changing a type doesn't change a plan already built; build it again.
- Nothing stops you from making every day hard.
- A picked type stays on that weekday for your next plan until you set it back to the app's pick.

**Tests:** full set, 69 of 69 (a first run failed one because of a mistake in the new test itself), one of them new. Known bugs put back on purpose: three of four caught (first published as four of four, which was wrong; the fourth is covered in 1.8.1). Not tested on a real iPhone.

## 1.7.0 · 2026-12-26

**Added**
- While a program is running, each day in the weekly plan builder shows the program's type of workout and the type your plan will get. A note appears only when a plan day and another hard day (strength, conditioning or mixed) share a day or touch. Flow days never set it off, and nothing is blocked.

**Known issues**
- Type is a rough guide to how hard a day is; a conditioning day of swings can cost more than a strength day.
- The plan still doesn't choose moves around the program. Held back on purpose: train with this for two weeks first.
- It shows only on the plan builder, and only for programs with training days chosen.

**Tests:** full set, 68 of 68, two of them new. Known bugs put back on purpose: four of four caught. Not tested on a real iPhone.

## 1.6.0 · 2026-12-26

**Added**
- **Gear for each day of a weekly plan** (Chris's request): checkboxes under each training day, any mix of the four. A day uses only what is ticked, in every week, and when it is rerolled. Left blank, the app picks as before.
- If a day is set only to gear whose Basics aren't done, no plan is built and the message says which day and why. The plan you had stays.

**Changed**
- A flow day with three or four tools ticked gets one flow per tool when there are 7 minutes or more for each.

**Known issues**
- Short days can't always fit everything ticked: 10 minute flow days hold one tool, and three or four tools need about 30 minutes on flow days.
- Changing the ticks doesn't change a plan already built; build it again.
- Weekly plans still don't look at your program's sessions when choosing workouts.

**Tests:** full set, 66 of 66 (a first run failed one: the day list didn't follow a gear change, now fixed), three of them new; one builds 720 plan days across every mix of gear and focus. Known bugs put back on purpose: five of five caught. Not tested on a real iPhone.

## 1.5.0 · 2026-12-23

The "too much" cut. Chris picked all six.

**Changed**
- **Building a workout:** focus, single or weekly, time, gear, Build. Movement limits, conditioning style, voice, section pauses, automatic progress and Copy as text moved under More options. Experience shows there only when your skill paths aren't setting it.
- **Always on, no switches:** balance the week, pair moves, keep workouts fresh, rest sore muscles. A phone that had one switched off now gets it.
- **Workout screen:** each move is one row with its gear, weight and sets. A tap opens the cue, demo, weight, hands and swap. Coach changes, week balance, recovery and pairing reasons are under Why this workout.
- **Achievements:** 63 to 16. One badge per tool that moves up with each level, one for programs finished, and 11 single ones, including Listened to your body. Dropped ones you had are under Earned earlier.
- **Log:** asks only about pairings being tried after 360s and 10-to-2s. A rating of Not for me from before still counts.

**Removed**
- BMI, body fat, scale readings, waist and tape measurements, daily energy and the muscle growth verdict. Bodyweight, goal weight and weight progression stay.
- Six two-tool programs are no longer offered: Bell & Club, Bell & Mace, Bell & Body, Mace & Club, Mace & Ground, Club & Body. One already running can be finished.
- Collapse all and Expand all on the workout.

**Kept safe**
- Old body readings, measurements and profile answers stay saved and go into backups, though nothing shows them. Every badge date is kept.
- The Apple Health shortcuts still work as they are. Paste from Health now takes only the weight.

**Measured** (four 30 minute workouts): buttons in view on the workout from about 40 to 7, words from about 520 to 250. Words in the build settings from 411 to 45.

**Known issues**
- Demos are one tap further away on the workout screen.
- Leaving a retired program is final; it can't be started again.
- A pairing you rated Great or Fine that isn't a 360 or 10-to-2 can't be re-rated.

**Tests:** full set, 63 of 63, eight of them new. Known bugs put back on purpose: seven of seven caught. Not tested on a real iPhone.

## 1.4.0 · 2026-12-23

**Removed** (Chris's call: it was too much)
- Cardio before and after workouts: on the workout, in guided mode and on the log form.
- The built-in warm-up and cool-down, their two settings and the Skip / Add it back controls.

**Added**
- A short warm-up and cool-down reminder above Start on every workout, and one line on the recommended workout.

**Changed**
- The time you pick is all training now. A new 30 minute workout holds 30 minutes of work; before, it was about 22 plus a warm-up and cool-down.
- Programs, and any plan already running, keep the same amount of work, so their sessions show fewer minutes (a 20 minute program day now says 15).
- Workouts already built lose their warm-up, cool-down and cardio when opened. A half-done one from before this version starts again from its first move.
- Path practice opens on the first step.

**Kept**
- Cardio already logged still shows in the history and still counts in minutes, recovery and Apple Health calories. The warm-up drills are still in the Movement library.

**Fixed** (both older than today)
- Gear icons under You'll need filled the screen.
- Build my own did nothing, and Tweak it didn't take you to the settings.

**Known issues**
- The reminder is general. It doesn't change with the workout or your movement limits, and nothing checks that you warmed up.
- Path practice started from its card goes straight in, without the reminder.

**Tests:** full set, 55 of 55. The two tests that covered the removed cardio feature were replaced with tests that it is gone, that old logs keep theirs, and that saves from before this version convert cleanly. Caught before release: a leftover that saved a workout and then said it did not save. Not tested on a real iPhone.

## 1.3.0 · 2026-12-23

**Added**
- **Pairings** (Session settings, on by default): workouts put moves back to back that rest each other, and the workout says why. All 14 pairs and all 6 keep-apart rules are from Chris's approved list, widened only to other versions of the same move.
- **Trying out:** after mace 360s and 10-to-2s in circuits, the app takes turns with a short hang (needs a bar), a row, a goblet squat and a halo.
- **Rate a pairing** on the Log tab: Great, Fine or Not for me. Not for me stops it; Session settings lists those with Allow again.

**Changed**
- New weekly plans and recommended strength days use two tools, not one, so pairs can mix gear. This also closes the known issue from 1.2.0 where a club day had no pull. Plans already running keep their days.

**Measured** (720 thirty-minute workouts, all three tools, Intermediate): strength sections with an approved pair went from about 2% to about 52%; sections with a clashing pair from 6% to 0%. Weekly balance is unchanged (pulling 16%).

**Known issues**
- About half of strength sections still have no approved pair, because the list doesn't cover every move yet.
- Programs keep their own moves and order, so pairings don't apply to those parts. Deck of cards is random, so it isn't paired.
- With slow-to-change adjustable gear, saving a weight change comes before pairing.

**Tests:** full set, 50 of 50, seven of them new. Known bugs put back on purpose: all seven caught, after three got past the first draft of the tests. One of those three was a real fault, fixed before release: goblet squat was offered after a 360 almost five times as often as the other options. Not tested on a real iPhone.

## 1.2.0 · 2026-12-23

**Added**
- **Balance my week** (Session settings, on by default): new workouts count pushing, pulling, hinging, squats and lunges, and rotation and swings over the last 7 days of the log, bring in what's behind, and say so on the workout.
- With only the Basics done, workouts can now include a press and a row, even when neither is in the next six moves on the path.

**Changed**
- Skill paths: Overhead press, Offset press and Two-hand torch press moved up to fifth on the kettlebell, mace and club paths. Step ids are the same, so progress is untouched.
- The "pull" slot in a workout now holds only moves that really work the back. Club casts, cleans and curls used to fill it.

**Measured** (50 simulated weeks per setup, kettlebell + mace + club, Beginner and Intermediate learned): real pulling went from 5% to 16% of the work; weeks with no push or no pull at all went from 14 to 0. With only the Basics done: pulling from 0% to 15%, and from 50 such weeks to 0.

**Known issues**
- Weekly plans give each strength day one tool, and the club has no true pull (the mace has no hinge), so a short plan can still come up short on one.
- "Equal shares" across the five families is a sensible default, not a proven target. Flow steps count half, which is a judgment call.
- Doesn't yet pair opposites inside a workout; a draft list is waiting for Chris's corrections (project doc `claude/pairings-draft.md`).

**Tests:** full set, 43 of 43, four of them new. Not tested on a real iPhone.

## 1.1.1 · 2026-12-23

**Added**
- GitHub runs every test on each push (`.github/workflows/test-and-publish.yml`). It publishes only if they pass once Settings › Pages › Source is set to GitHub Actions; until then GitHub publishes regardless.
- A red "NOT saved" bar for any refused save (settings, skill steps, plans), with Try again. It stays until a save works.
- Four more tests, 39 in all.

**Fixed**
- Restoring an old backup file no longer replaces newer settings, skill steps, badges, goals, programs or your own flows. The phone's win and the file only adds what's missing. A new phone still takes everything from the file. (Known issue from 1.1.0.)

- On the smallest phones, Build ran 20 pixels off the side when the app's fonts hadn't loaded. Found by the first GitHub run, which failed 38 of 39 for this reason; the layout test now also checks a wide font.

**Sister apps, same day:** Iron Canteen and Iron Soul never handled a refused save honestly (Canteen said nothing; Soul's journal said "Saved on this phone"), and both could overwrite damaged data on the next save. Both now have the same bar and set damaged data aside. Iron Canteen's backup restore also keeps newer settings now.

**Known issues**
- After restoring an old file, a skill step you unmarked or a program you stopped since the file was made can come back.
- Iron Soul backups don't bring settings (translation, session length, theme) to a new phone.

**Tests:** full set, 39 of 39. Sister apps: 30 one-off checks (12 of 24 passed before the fixes, 30 of 30 after). Not tested on a real iPhone.

## 1.1.0 · 2026-12-23

**Added**
- A permanent set of 35 automatic tests (`tests/`), this change log and a test log.
- Version number at the bottom of every tab.
- A note on Continue, with a way to roll back, if any saved data can't be read.

**Fixed** (all found by the new tests)
- The app said "Saved. Nice work." when the phone had refused to save, for example because storage was full. It now says it was not saved and keeps the form. Check-ins and weigh-ins too.
- One damaged piece of saved data made the app start with an empty log, and the next save would have overwritten the real one. Each piece is now read separately, and a damaged one is set aside.
- Build ran 3 pixels off the side on the smallest phones.

**Known issues, not fixed yet**
- Restoring from a backup *file* replaces settings, skill steps and program progress with the file's, even if the phone's are newer. Workouts and check-ins are merged correctly. Only matters when restoring an old file onto a phone already in use.

**Tests:** full set, 35 of 35. Also put eight bugs back in on purpose in a throwaway copy: two of the tests turned out too weak and were tightened, and all eight bugs are now caught. Not tested on a real iPhone.

## 1.0.0 · 2026-12-23

Starting point for version numbers: everything built up to commit 3beccc1.

**Added**
- Cardio before and after workouts: jog, bike, row machine, jump rope with weighted ropes, and sprints (after only), guided and on the log.

**Tests:** one-off browser checks, since replaced by the permanent set. Earlier changes are in the git history and under What's new in the app.
