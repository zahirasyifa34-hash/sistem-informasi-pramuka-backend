import { pingDatabase } from '../config/database.js';

export async function checkDatabaseConnection() {
  return pingDatabase();
}
