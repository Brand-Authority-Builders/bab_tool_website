
import fs from "fs";
import path from "path";
import pool from "../config/db";

async function seedIndustries() {
  const filePath = path.resolve(process.cwd(), "industries.md");

  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, "utf-8");

  // Read one industry per line.
  const industries = content
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  // Remove duplicates while preserving original order.
  const uniqueIndustries = [...new Set(industries)];

  if (uniqueIndustries.length === 0) {
    throw new Error("No industries found in industries.md.");
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    for (let i = 0; i < uniqueIndustries.length; i += 100) {
      const batch = uniqueIndustries.slice(i, i + 100);

      const placeholders = batch.map(() => "(?, ?)").join(", ");

      const values = batch.flatMap((name, index) => [
        name,
        i + index + 1,
      ]);

      await connection.execute(
        `INSERT INTO industries (name, sort_order)
         VALUES ${placeholders}
         ON DUPLICATE KEY UPDATE
         sort_order = VALUES(sort_order)`,
        values
      );
    }

    await connection.commit();

    console.log("--------------------------------");
    console.log("Industries seeded successfully!");
    console.log(`Total industries in file: ${industries.length}`);
    console.log(`Unique industries: ${uniqueIndustries.length}`);
    console.log("--------------------------------");
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

seedIndustries()
  .catch((error) => {
    console.error("Industry seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
