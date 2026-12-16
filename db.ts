import { Pool } from "pg";

export const pool = new Pool({
  database: process.env.db_name,
  user: process.env.db_user,
  password: process.env.db_password,
});
