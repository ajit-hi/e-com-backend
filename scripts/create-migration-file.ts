import { parseArgs } from "node:util";
import fs from "node:fs/promises";
const options = {
  name: {
    type: "string",
  },
} as const;
const { values } = parseArgs({
  options,
});

if (!values.name)
  throw new Error(
    `missing name for the migration file.
     use command - npm run create-migration-file -- --name="your_file_name"
    `,
  );

if (!/^[a-z0-9_]+$/.test(values.name)) {
  throw new Error(
    "File name must only contain lower case letters, digits or underscores.",
  );
}

const fileName = `${Date.now()}_${values.name}.sql`;

await fs.writeFile(`migrations/${fileName}`, "", { flag: "wx" });
