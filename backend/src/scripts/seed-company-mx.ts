
import fs from "fs";
import path from "path";
import pool from "../config/db";

type FilterType = "include" | "exclude";

function parseValues(content: string) {
  const sections: Record<FilterType, string[]> = {
    include: [],
    exclude: [],
  };

  let currentSection: FilterType | null = null;

  const lines = content.split(/\r?\n/);

  for (const line of lines) {
    const trimmedLine = line.trim();

    if (!trimmedLine) continue;

    if (/^\[INCLUDE\]$/i.test(trimmedLine)) {
      currentSection = "include";
      continue;
    }

    if (/^\[EXCLUDE\]$/i.test(trimmedLine)) {
      currentSection = "exclude";
      continue;
    }

    if (currentSection) {
      const values = trimmedLine
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);

      sections[currentSection].push(...values);
    }
  }

  sections.include = [...new Set(sections.include)];
  sections.exclude = [...new Set(sections.exclude)];

  return sections;
}

async function seedCompanyMx() {
  const filePath = path.join(
    process.cwd(),
    "src/data/company-mx.txt"
  );

  if (!fs.existsSync(filePath)) {
    throw new Error(`TXT file not found: ${filePath}`);
  }

  const content = fs.readFileSync(filePath, "utf-8");
  const sections = parseValues(content);

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    let inserted = 0;
    let skipped = 0;

    for (const filterType of ["include", "exclude"] as FilterType[]) {
      const values = sections[filterType];

      for (const name of values) {
        const [existing]: any = await connection.query(
          `SELECT id FROM company_mx
           WHERE name = ? AND filter_type = ? AND is_active = 1
           LIMIT 1`,
          [name, filterType]
        );

        if (existing.length > 0) {
          skipped++;
          continue;
        }

        const [sortRows]: any = await connection.query(
          `SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
           FROM company_mx
           WHERE filter_type = ?`,
          [filterType]
        );

        const sortOrder = sortRows[0].next_order;

        await connection.query(
          `INSERT INTO company_mx
           (name, filter_type, sort_order, is_active)
           VALUES (?, ?, ?, 1)`,
          [name, filterType, sortOrder]
        );

        inserted++;
      }
    }

    await connection.commit();

    console.log("Company MX seeding completed.");
    console.log(`Include values: ${sections.include.length}`);
    console.log(`Exclude values: ${sections.exclude.length}`);
    console.log(`Inserted: ${inserted}`);
    console.log(`Skipped existing: ${skipped}`);
  } catch (error) {
    await connection.rollback();
    console.error("Company MX seeding failed:", error);
    process.exitCode = 1;
  } finally {
    connection.release();
    await pool.end();
  }
}

seedCompanyMx();
