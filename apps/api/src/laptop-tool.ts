import { fileURLToPath } from "node:url";

const bundle = async () => {
  const { outputs } = await Bun.build({
    entrypoints: [fileURLToPath(import.meta.resolve("@playcosi/laptop"))],
    target: "node",
  });
  const [cli] = outputs;
  if (!cli) {
    throw new Error("The laptop tool was not built");
  }
  return cli.text();
};
let cli: ReturnType<typeof bundle> | undefined;

/** An npm package with the code already filled in. npx runs it from our address, so nothing is published. */
export const packLaptopTool = async (code: string, api: string) => {
  cli ??= bundle();
  const args = ["pair", code, "--api", api].map((arg) => JSON.stringify(arg)).join(", ");
  const archive = new Bun.Archive(
    {
      "package/package.json": JSON.stringify({
        name: "stop-procrastinating",
        version: "1.0.0",
        type: "module",
        bin: "./run.js",
        engines: { node: ">=20.11" },
      }),
      "package/run.js": `#!/usr/bin/env node\nprocess.argv.splice(2, 0, ${args});\nawait import("./cli.js");\n`,
      "package/cli.js": await cli,
    },
    { compress: "gzip" },
  );
  return archive.bytes();
};
