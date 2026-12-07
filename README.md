# Nestora Voice Home Finder

Build a portfolio-grade AI Voice Concierge web app named 'Nestora Homes AI' powered by real RAG (Retrieval-Augmented Generation) using Supabase pgvector and Google Gemini API (text-embedding-004 & gemini-2.5-flash). Use an editorial off-white background (#F9F8F4), dark charcoal serif font (Newsreader) for headings, and clean sans-serif for metrics. On the main page, include a 'LIVE CALL' section with 'Talk to Maya' and a bronze 'Connect a call' button (#7A683B), plus suggested sample questions recruiters can click or ask (e.g., "Do you have a 3 BHK flat in Kokapet with a gym?"). Below, add a 'Live Inventory Search' card that shows real-time pgvector search results, latency (e.g., 'Vector search · pgvector · 0.4s'), and similarity scores when a call is active. Create a Supabase 'flats' table (project, status, sqft, bhk, floor, facing, price, amenities, embedding) and auto-seed it with 50 realistic flats with Gemini embeddings. Use Web Speech API for live voice interaction.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://nestora-voice-home-finder.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/14ab3f88-f238-4d19-8cd9-cb6c0362b7f2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
