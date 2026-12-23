# Change log

Every push to Arc & Iron gets an entry here, newest first: what was added, changed and fixed, and the tests run for it.
Results of every full test run are in [tests/TEST-LOG.md](tests/TEST-LOG.md).

**Version numbers:** the last number goes up for fixes, the middle one for new features, the first for a change so big that old habits or data work differently. The number shows at the bottom of every tab in the app.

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
