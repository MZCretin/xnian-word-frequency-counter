# Word Frequency Counter

Rank words by frequency in a passage and export counts with one word per line. Choose whether case matters.

**[Try the live online demo](https://xnian.app/text/word-frequency-counter/?utm_source=github&utm_medium=referral&utm_campaign=word_frequency_counter)**

## Run locally

Requires Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open http://localhost:4321/. Use `npm run build` to generate a static site in `dist/`.

## How to use the Word Frequency Counter

1. **Try it.** Replace the sample with your text. Check the result before copying or downloading it.

## Frequently asked questions

### What should I check when using Word Frequency Counter?

The browser uses the page language to segment words. The downloaded list puts the count before a tab and the word. Example — A A B → 2 × A · 1 × B

## License

[MIT](LICENSE). Third-party npm packages retain their own licenses.
