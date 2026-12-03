
import fs from "fs";
import path from "path";
import pool from "../config/db";

async function seedIndustries() {
  const dataDirectory = path.resolve(process.cwd(), "src/data");

  const lists = [
    {
      type: "include",
      file: "company-industries-include.txt",
    },
    {
      type: "exclude",
      file: "company-industries-exclude.txt",
    },
  ] as const;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    // Prevent accidental duplicate imports when rerunning.
    const [existingRows] = await connection.query<any[]>(
      `SELECT COUNT(*) AS total FROM company_industries`
    );

    if (Number(existingRows[0].total) > 0) {
      throw new Error(
        "company_industries already contains records. Seed cancelled."
      );
    }

    let totalInserted = 0;

    for (const list of lists) {
      const filePath = path.join(dataDirectory, list.file);

      if (!fs.existsSync(filePath)) {
        throw new Error(`Missing data file: ${filePath}`);
      }

      const content = fs.readFileSync(filePath, "utf-8");

      const industries = content
        .split(",")
        .map((name) => name.trim())
        .filter(Boolean);

      if (industries.length === 0) {
        throw new Error(`${list.file} is empty.`);
      }

      const values = industries.map((name, index) => [
        name,
        list.type,
        index + 1,
        1,
      ]);

      await connection.query(
        `INSERT INTO company_industries
          (name, filter_type, sort_order, is_active)
         VALUES ?`,
        [values]
      );

      totalInserted += industries.length;

      console.log(
        `Inserted ${industries.length} ${list.type} industries.`
      );
    }

    await connection.commit();

    console.log("--------------------------------");
    console.log(`Successfully inserted ${totalInserted} industries.`);
    console.log("--------------------------------");
  } catch (error) {
    await connection.rollback();
    console.error("Industry seeding failed:", error);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedIndustries();
