import pool from "./db";

async function testConnection() {
  try {
    const connection = await pool.getConnection();

    console.log("MySQL connected successfully!");

    const [rows] = await connection.query("SELECT DATABASE() AS database");

    console.log(rows);

    connection.release();
  } catch (error) {
    console.error("MySQL connection failed:", error);
  } finally {
    await pool.end();
  }
}

testConnection();