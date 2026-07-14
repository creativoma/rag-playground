import readline from "readline";
import { createStore } from "./vectorStore.js";
import { ask } from "./ask.js";

const question = process.argv.slice(2).join(" ").trim();

let store;
try {
  store = await createStore();
} catch (err) {
  console.error(`Error: ${err.message}`);
  process.exit(1);
}

function printResult({ answer, chunks }) {
  console.log("\nCHUNKS USED:");
  chunks.forEach((c) => console.log(`  - ${c.file} (chunk ${c.chunkIndex ?? "?"})`));
  console.log("\nANSWER:\n", answer);
}

if (question) {
  try {
    printResult(await ask(store, question));
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(1);
  }
} else {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  console.log('Interactive mode. Type "exit" to quit.\n');

  const loop = () => {
    rl.question("Question: ", async (input) => {
      const q = input.trim();
      if (!q || q === "exit") {
        rl.close();
        return;
      }
      try {
        printResult(await ask(store, q));
        console.log();
      } catch (err) {
        console.error(`Error: ${err.message}\n`);
      }
      loop();
    });
  };

  loop();
}
