import { run } from "./cli.js";

run().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
