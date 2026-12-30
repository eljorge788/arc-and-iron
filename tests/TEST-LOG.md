# Test log

Every full run of `python3 tests/run.py` adds a row by itself, newest at the bottom, passes and failures alike. Times are US Central. "+ changes" means the run included work not yet committed.

| When | Version | Commit | Result | By group | Failures |
|---|---|---|---|---|---|
| 2026-12-23 11:26 | 1.1.0 | 3beccc1 + changes | PASS 35/35 | builder 6/6, data 10/10, library 4/4, screens 6/6, training 9/9 | - |
| 2026-12-23 11:28 | 1.1.0 | 3beccc1 + changes | PASS 35/35 | builder 6/6, data 10/10, library 4/4, screens 6/6, training 9/9 | - |
| 2026-12-23 11:41 | 1.1.1 | ba901c8 + changes | PASS 39/39 | builder 6/6, data 14/14, library 4/4, screens 6/6, training 9/9 | - |
| 2026-12-23 11:47 | 1.1.1 | e9273dd + changes | PASS 39/39 | builder 6/6, data 14/14, library 4/4, screens 6/6, training 9/9 | - |
| 2026-12-23 13:03 | 1.2.0 | 5c1818e + changes | PASS 43/43 | builder 10/10, data 14/14, library 4/4, screens 6/6, training 9/9 | - |
| 2026-12-23 13:31 | 1.3.0 | d7e2080 + changes | PASS 48/48 | builder 14/14, data 14/14, library 4/4, screens 6/6, training 10/10 | - |
| 2026-12-23 13:35 | 1.3.0 | d7e2080 + changes | PASS 50/50 | builder 16/16, data 14/14, library 4/4, screens 6/6, training 10/10 | - |
| 2026-12-23 13:53 | 1.4.0 | 2eb384c + changes | FAIL 54/55 | builder 17/17, data 15/15, library 4/4, screens 8/8, training 10/11 | Cardio logged before it was removed still shows and still counts: 0 |
| 2026-12-23 13:56 | 1.4.0 | 2eb384c + changes | PASS 55/55 | builder 17/17, data 15/15, library 4/4, screens 8/8, training 11/11 | - |
| 2026-12-23 14:26 | 1.5.0 | 494e616 + changes | PASS 63/63 | builder 18/18, data 17/17, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-26 21:18 | 1.6.0 | b5741c4 + changes | FAIL 65/66 | builder 20/21, data 17/17, library 5/5, screens 10/10, training 13/13 | Bell, club, bell: ticked on the screen, kept after a reload, held by a different version of the day: gear turned off in the setup should leave the day list |
| 2026-12-26 21:21 | 1.6.0 | b5741c4 + changes | PASS 66/66 | builder 21/21, data 17/17, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-26 21:41 | 1.7.0 | 733d254 + changes | PASS 68/68 | builder 23/23, data 17/17, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-26 21:52 | 1.8.0 | 819d2ae + changes | FAIL 68/69 | builder 23/24, data 17/17, library 5/5, screens 10/10, training 13/13 | Pick the type for one day: only that day changes, for every week, and it survives a reload: Page.select_option: Timeout 8000ms exceeded. |
| 2026-12-26 21:54 | 1.8.0 | 819d2ae + changes | PASS 69/69 | builder 24/24, data 17/17, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-26 21:59 | 1.8.1 | 14034a3 + changes | PASS 69/69 | builder 24/24, data 17/17, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-28 22:02 | 1.9.0 | ceb8039 + changes | PASS 72/72 | builder 24/24, data 20/20, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-28 22:06 | 1.9.1 | ecaa73e + changes | PASS 73/73 | builder 24/24, data 21/21, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-28 22:11 | 1.9.2 | ee9258f + changes | PASS 74/74 | builder 24/24, data 22/22, library 5/5, screens 10/10, training 13/13 | - |
| 2026-12-30 17:46 | 1.10.0 | eb1bfab + changes | PASS 78/78 | builder 24/24, data 26/26, library 5/5, screens 10/10, training 13/13 | - |
