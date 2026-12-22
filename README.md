# Calm Timeline

A quieter X. No ads, no clutter, and a timeline at the width you like.

X rewrote its web app in 2026, and many older cleanup extensions stopped working because the page parts they looked for are gone. Calm Timeline is written for the new app.

<img src="docs/popup.png" width="380" alt="The Calm Timeline popup with its timeline options" />

## What it does

- Hides ads and follow or topic suggestions
- Mutes words, phrases and names, and shows how many posts it muted
- Hides reposts, replies, or posts with video on Home
- Opens on Following or For you, your choice
- Centers the timeline, from 600 to 1000 px wide
- Hides the right sidebar (you can keep trends or search)
- Hides view, reply, repost, like and follower counts, each with its own switch
- Hides the Grok button, the Grok launcher and the chat launcher
- Removes any side item: point at it and click the ×. Undo is right there, and the popup brings items back
- Centers the navigation, and shows its labels always, on hover or never
- Zen writer: Home shows only the composer
- Page zoom for X, set once
- Custom CSS, export, import and reset

Changes apply at once, with no reload. `Alt+Shift+C` turns everything off and on.

## Install

Works in Chrome, Brave, Edge and other Chromium browsers, version 123 or later.

1. Download `calm-timeline.zip` from the [latest release](https://github.com/laurenschristian/calm-timeline/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and select the folder.
4. Turn off other extensions that restyle X, then reload your X tab.

## Privacy

It asks for the `storage` permission and access to x.com and twitter.com. Settings stay in your browser. It makes no network requests and collects nothing.

## If something stops working

X changes its page often. The popup says so when it cannot find the parts it needs. Please open an issue with the option name and the page address.

## Development

There is no build step. `src/calm.css` holds the page rules, `src/settings.js` the options, and `src/content.js` the rest.

```bash
npm install
npx playwright-core install chromium
npm test
```

The tests load the real extension in Chromium against a small copy of X's page structure.

## Credits

Inspired by [Minimal Twitter](https://github.com/typefully/minimal-twitter) by Thomas Wang and Typefully (MIT). Its notes on X's new page structure were the starting point for several rules in `src/calm.css`. This project is not affiliated with Typefully or X.

## License

MIT
