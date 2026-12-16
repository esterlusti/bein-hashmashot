# Contributing

Thank you for helping! Fixes, ideas and bug reports are all welcome.

## Getting started

```bash
git clone https://github.com/esterlusti/bein-hashmashot.git
cd bein-hashmashot
npm install
npm test
```

## Project layout

| Path | What's in it |
|---|---|
| `src/core.js` | Sunset, the Hebrew calendar, closure windows, and the closed screen |
| `src/server.js` | The server guard (web-standard Request/Response) and the Express middleware |
| `src/browser.js` | The closed screen in the browser |
| `wordpress/bein-hashmashot/` | The WordPress plugin. `includes/class-calc.php` is a PHP port of the calculation |
| `docs/` | The project site (GitHub Pages) |
| `dist/` | Built files. **Don't edit by hand**; run `npm run build` |

## Before opening a pull request

1. Run `npm run build` after any change in `src/`.
2. Run `npm test`. Every test must pass.
3. **A change to the calculation** in `src/core.js` must also be made in `wordpress/bein-hashmashot/includes/class-calc.php`. `test/php.test.js` compares the two.
4. **A change to the closed screen:** check it in a browser with `npm run serve` and `?bein-hashmashot-preview`, on a phone-sized screen too.

## Principles

- **No runtime dependencies.** The library has to run everywhere, from a browser to an edge function.
- **When in doubt, stay open.** Bad settings must never close a site on a weekday by mistake.
- **The times close a website; they are not a halachic ruling.** Site owners set the minutes according to their rabbi's guidance.
