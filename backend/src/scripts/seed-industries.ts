
import { readFile } from "node:fs/promises";
import path from "node:path";

import pool from "../config/db";

const EXPECTED_COUNT = 491;

async function seedIndustries() {
  const filePath = path.resolve(
    process.cwd(),
    "src/data/industries.txt"
  );

  const fileContent = await readFile(filePath, "utf-8");

  const industries = fileContent
    .split(/\r?\n/)
    .map((name) => name.trim())
    .filter(Boolean);

  // Validate the supplied list before inserting anything.
  if (industries.length !== EXPECTED_COUNT) {
    throw new Error(
      `Expected ${EXPECTED_COUNT} industries, but found ${industries.length}.`
    );
  }

  if (industries.some((name) => name.length > 255)) {
    throw new Error("An industry name exceeds 255 characters.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [existingRows] = await connection.query<any[]>(
      "SELECT COUNT(*) AS total FROM industries"
    );

    const existingCount = Number(existingRows[0].total);

    if (existingCount > 0) {
      throw new Error(
        `The industries table already contains ${existingCount} records. ` +
        "Import cancelled to prevent duplicate entries."
      );
    }

    // Insert in batches of 100.
    const batchSize = 100;

    for (let i = 0; i < industries.length; i += batchSize) {
      const batch = industries.slice(i, i + batchSize);

      const placeholders = batch
        .map(() => "(?, ?, 1)")
        .join(", ");

      const values = batch.flatMap((name, index) => [
        name,
        i + index + 1,
      ]);

      await connection.execute(
        `INSERT INTO industries (name, sort_order, is_active)
         VALUES ${placeholders}`,
        values
      );
    }

    await connection.commit();

    console.log("Industry import completed successfully.");
    console.log(`Total industries imported: ${industries.length}`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedIndustries().catch((error) => {
  console.error("Industry import failed:", error);
  process.exitCode = 1;
});
