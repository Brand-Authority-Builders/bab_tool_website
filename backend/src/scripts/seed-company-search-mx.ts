
import fs from "fs";
import path from "path";
import pool from "../config/db.js";
import type { RowDataPacket } from "mysql2";

type FilterType = "include" | "exclude";

interface ExistingValue extends RowDataPacket {
  id: number;
  name: string;
  is_active: number;
}

function parseMxFile(content: string): Record<FilterType, string[]> {
  const sections: Record<FilterType, string[]> = {
    include: [],
    exclude: [],
  };

  let currentSection: FilterType | null = null;

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed) continue;

    if (trimmed.toUpperCase() === "[INCLUDE]") {
      currentSection = "include";
      continue;
    }

    if (trimmed.toUpperCase() === "[EXCLUDE]") {
      currentSection = "exclude";
      continue;
    }

    if (!currentSection) continue;

    const values = trimmed
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);

    sections[currentSection].push(...values);
  }

  return sections;
}

function removeDuplicates(values: string[]): string[] {
  const seen = new Set<string>();

  return values.filter((value) => {
    const key = value.trim().toLowerCase();

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

async function seedCompanySearchMx() {
  // Run this script from the backend directory.
  
   const dataFile = path.resolve(
  __dirname,
  "../data/company-search-mx.txt"
);

  if (!fs.existsSync(dataFile)) {
    throw new Error(`Data file not found: ${dataFile}`);
  }

  const content = fs.readFileSync(dataFile, "utf8");
  const parsed = parseMxFile(content);

  const datasets: Record<FilterType, string[]> = {
    include: removeDuplicates(parsed.include),
    exclude: removeDuplicates(parsed.exclude),
  };

  if (!datasets.include.length || !datasets.exclude.length) {
    throw new Error("Both INCLUDE and EXCLUDE sections must contain values.");
  }

  console.log("Starting Company Search MX seed...");
  console.log(`Include values: ${datasets.include.length}`);
  console.log(`Exclude values: ${datasets.exclude.length}`);

  const connection = await pool.getConnection();

  let inserted = 0;
  let reactivated = 0;
  let skipped = 0;

  try {
    await connection.beginTransaction();

    for (const filterType of ["include", "exclude"] as FilterType[]) {
      const [existingRows] = await connection.query<ExistingValue[]>(
        `SELECT id, name, is_active
         FROM company_search_mx
         WHERE filter_type = ?`,
        [filterType]
      );

      const existing = new Map<string, ExistingValue>();

      for (const row of existingRows) {
        existing.set(row.name.trim().toLowerCase(), row);
      }

      const [orderRows] = await connection.query<RowDataPacket[]>(
        `SELECT COALESCE(MAX(sort_order), 0) AS max_order
         FROM company_search_mx
         WHERE filter_type = ?`,
        [filterType]
      );

      let sortOrder = Number(orderRows[0]?.max_order || 0);

      for (const name of datasets[filterType]) {
        const key = name.trim().toLowerCase();
        const existingValue = existing.get(key);

        if (existingValue) {
          if (Number(existingValue.is_active) === 0) {
            await connection.query(
              `UPDATE company_search_mx
               SET is_active = 1,
                   updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              [existingValue.id]
            );

            reactivated++;
          } else {
            skipped++;
          }

          continue;
        }

        sortOrder++;

        await connection.query(
          `INSERT INTO company_search_mx
            (name, filter_type, sort_order, is_active)
           VALUES (?, ?, ?, 1)`,
          [name, filterType, sortOrder]
        );

        inserted++;

        // Prevent duplicate insertion within this run.
        existing.set(key, {
          id: 0,
          name,
          is_active: 1,
        } as ExistingValue);
      }
    }

    await connection.commit();

    console.log("\nCompany Search MX seed completed successfully.");
    console.log("----------------------------------------");
    console.log(`Inserted:    ${inserted}`);
    console.log(`Reactivated: ${reactivated}`);
    console.log(`Skipped:     ${skipped}`);
    console.log("----------------------------------------");
  } catch (error) {
    await connection.rollback();
    console.error("Company Search MX seed failed. Changes rolled back.");
    throw error;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedCompanySearchMx().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
