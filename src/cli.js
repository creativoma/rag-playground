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

if (question) {
  try {
    const answer = await ask(store, question);
    console.log("\nANSWER:\n", answer);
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
        const answer = await ask(store, q);
        console.log("\nANSWER:\n", answer, "\n");
      } catch (err) {
        console.error(`Error: ${err.message}\n`);
      }
      loop();
    });
  };

  loop();
}
