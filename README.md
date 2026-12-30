# Study day

A simple study timer and timetable that runs in the browser: https://parry911.github.io/study-day/

- **Now:** the block of the moment, with Start, Pause and Finish. The page rings when a block should begin and again after 10 and 20 minutes, while it is open.
- **My day:** the timetable. Tap a row, or type a change such as `gym at 5`, `no gym`, `block 3 at 2:30`, `sleep at 11:30`.
- **Week and tests:** the last seven days, the average, and test dates.

Everything is saved only in the browser it is used in. Nothing is sent anywhere.

| File | What it is |
|---|---|
| `engine.js` | the day and its rules. The usual day is `DAY()` at the top |
| `words.js` | the sentence reader from Perry's own timetable, copied unchanged. Replace the file to update it |
| `app.js`, `style.css`, `index.html` | what is on the screen |
| `sw.js` | opens the page without internet. Raise the number in `NAME` when an image or font changes |
| `test.js` | `node test.js` runs 20,000 random days |
