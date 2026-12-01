import { config } from "dotenv";

// Load local secrets before importing anything that reads env.
config({ path: ".env.local" });

import { searchGames } from "../src/lib/games/client";

async function main() {
  const term = process.argv.slice(2).join(" ") || "The Legend of Zelda";
  console.log(`\nSearching RAWG for: "${term}"\n`);

  const started = Date.now();
  const games = await searchGames(term, 5);
  const ms = Date.now() - started;

  if (games.length === 0) {
    console.log("No results.");
  } else {
    for (const g of games) {
      const year = g.released ? g.released.slice(0, 4) : "—";
      const platforms =
        g.platforms?.map((p) => p.platform.name).join(", ") ?? "—";
      console.log(`• ${g.name} (${year})  [rawg:${g.id}]`);
      console.log(`  platforms: ${platforms}`);
      if (g.background_image) console.log(`  image: ${g.background_image}`);
    }
  }

  console.log(`\nDone — ${games.length} result(s) in ${ms}ms.\n`);
}

main().catch((err) => {
  console.error("\nRAWG test failed:\n", err);
  process.exit(1);
});
