# Tests

    python3 tests/run.py              # everything (about a minute), adds a row to TEST-LOG.md
    python3 tests/run.py data backup  # only tests whose group or name has all these words (not logged)
    python3 tests/run.py --no-log     # everything, without a row

Needs Python with `playwright` and Chrome or Chromium (`pip install playwright && playwright install chromium`). Nothing here is loaded by the app.

- `cases/data.py`: saved history survives updates, damage, full storage, backup and restore
- `cases/builder.py`: workouts, plans, progression, movement limits, balance, pairings
- `cases/training.py`: guided workouts, logging, check-ins, goals, Apple Health text
- `cases/library.py`: moves, flows, skill paths, programs, help guide
- `cases/screens.py`: tabs, phone sizes, themes, dates, first run, offline, version
- `harness.py`: the phone-sized browser, sample saved data, and the fixed date and randomness that make a failure repeat
- `step-ids.json`: skill step ids that must never disappear. Add new ones; never remove one

## Adding a test

Put it in the file it belongs to:

    @test('What should be true, in plain words')
    def _(app):
        app.open(history(), tab='log')      # a phone with saved data; app.open() is an empty one
        app.click('#lgSave')
        assert len(app.saved('ironflow-logs')) == 13

Any error on the page fails the test too. Every new feature gets at least one test. Every bug gets a test that fails before the fix. When the shape of saved data changes, add the old shape to `harness.py` and keep opening it.

**What these can't tell you:** how it feels on a real iPhone, whether the voice sounds right, whether Apple Health accepts the workout, or whether the training advice is any good.
