
import fs from "fs";
import path from "path";

import pool from "../config/db.js";

type FilterType = "include" | "exclude";

interface ExistingIndustry {
  name: string;
  is_active: number;
}

const DATA_FILE = path.resolve(
  __dirname,
  "../data/company-search-industries.txt"
);



function parseIndustryFile(content: string) {
  const sections: Record<FilterType, string[]> = {
    include: [],
    exclude: [],
  };

  let currentSection: FilterType | null = null;

  const lines = content.split(/\r?\n/);

  for (const line of lines) {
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
      .map((value) =>
        value.trim().replace(/\\'/g, "'").replace(/^['"]|['"]$/g, "")
      )
      .filter(Boolean);

    sections[currentSection].push(...values);
  }

  return sections;
}

function uniqueValues(values: string[]): string[] {
  const seen = new Set<string>();

  return values.filter((value) => {
    const key = value.trim().toLowerCase();

    if (seen.has(key)) return false;

    seen.add(key);
    return true;
  });
}

async function seedIndustries() {
  if (!fs.existsSync(DATA_FILE)) {
    throw new Error(`Industry data file not found: ${DATA_FILE}`);
  }

  const content = fs.readFileSync(DATA_FILE, "utf8");

  const sections = parseIndustryFile(content);

  const datasets: Record<FilterType, string[]> = {
    include: uniqueValues(sections.include),
    exclude: uniqueValues(sections.exclude),
  };

  if (!datasets.include.length || !datasets.exclude.length) {
    throw new Error(
      "Both INCLUDE and EXCLUDE sections must contain industry values."
    );
  }

  console.log("\nCompany Search Industry Seeding Started");
  console.log("---------------------------------------");
  console.log(`Include industries: ${datasets.include.length}`);
  console.log(`Exclude industries: ${datasets.exclude.length}`);

  let inserted = 0;
  let reactivated = 0;
  let skipped = 0;

  for (const type of ["include", "exclude"] as FilterType[]) {
    console.log(`\nProcessing ${type.toUpperCase()}...`);

    const [existingRows] = await pool.query(
      `SELECT name, is_active
       FROM company_search_industries
       WHERE filter_type = ?`,
      [type]
    );

    const existing = new Map<string, ExistingIndustry>(
      (existingRows as ExistingIndustry[]).map((row) => [
        row.name.trim().toLowerCase(),
        row,
      ])
    );

    const [maxRows] = await pool.query(
      `SELECT COALESCE(MAX(sort_order), 0) AS max_order
       FROM company_search_industries
       WHERE filter_type = ?`,
      [type]
    );

    let sortOrder =
      Number((maxRows as { max_order: number }[])[0].max_order) || 0;

    for (const name of datasets[type]) {
      const key = name.trim().toLowerCase();
      const existingIndustry = existing.get(key);

      if (existingIndustry) {
        if (Number(existingIndustry.is_active) === 0) {
          await pool.query(
            `UPDATE company_search_industries
             SET is_active = 1,
                 updated_at = CURRENT_TIMESTAMP
             WHERE name = ?
               AND filter_type = ?`,
            [existingIndustry.name, type]
          );

          reactivated++;
        } else {
          skipped++;
        }

        continue;
      }

      sortOrder++;

      await pool.query(
        `INSERT INTO company_search_industries
          (name, filter_type, sort_order, is_active)
         VALUES (?, ?, ?, 1)`,
        [name, type, sortOrder]
      );

      inserted++;

      existing.set(key, {
        name,
        is_active: 1,
      });
    }
  }

  console.log("\n---------------------------------------");
  console.log("Company Search Industry Seeding Completed");
  console.log(`Inserted: ${inserted}`);
  console.log(`Reactivated: ${reactivated}`);
  console.log(`Already existing: ${skipped}`);
  console.log("---------------------------------------\n");
}

seedIndustries()
  .catch((error) => {
    console.error("Industry seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
