# Change log

Every push to Arc & Iron gets an entry here, newest first: what was added, changed and fixed, and the tests run for it.
Results of every full test run are in [tests/TEST-LOG.md](tests/TEST-LOG.md).

**Version numbers:** the last number goes up for fixes, the middle one for new features, the first for a change so big that old habits or data work differently. The number shows at the bottom of every tab in the app.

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
