import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'database.sqlite');
const db = new Database(dbPath);

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      title TEXT,
      description TEXT,
      status TEXT CHECK(status IN ('active', 'archived', 'completed')) DEFAULT 'active',
      agentState TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversationId INTEGER NOT NULL,
      role TEXT CHECK(role IN ('user', 'assistant', 'system')) NOT NULL,
      content TEXT NOT NULL,
      status TEXT CHECK(status IN ('local', 'loading', 'updating', 'success', 'error', 'abort')) DEFAULT 'success',
      metadata TEXT,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversationId) REFERENCES conversations(id)
    );

    CREATE TABLE IF NOT EXISTS toolCalls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      messageId INTEGER NOT NULL,
      toolName TEXT NOT NULL,
      arguments TEXT,
      result TEXT,
      status TEXT CHECK(status IN ('pending', 'executing', 'success', 'error')) DEFAULT 'pending',
      executionTime INTEGER,
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (messageId) REFERENCES messages(id)
    );

    CREATE TABLE IF NOT EXISTS files (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversationId INTEGER NOT NULL,
      messageId INTEGER,
      fileName TEXT NOT NULL,
      fileKey TEXT NOT NULL,
      fileUrl TEXT,
      mimeType TEXT,
      fileSize INTEGER,
      processingStatus TEXT CHECK(processingStatus IN ('pending', 'processing', 'completed', 'failed')) DEFAULT 'pending',
      createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversationId) REFERENCES conversations(id),
      FOREIGN KEY (messageId) REFERENCES messages(id)
    );

    CREATE TABLE IF NOT EXISTS agentTasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversationId INTEGER NOT NULL,
      taskName TEXT NOT NULL,
      description TEXT,
      status TEXT CHECK(status IN ('queued', 'running', 'completed', 'failed', 'cancelled')) DEFAULT 'queued',
      progress INTEGER DEFAULT 0,
      result TEXT,
      errorMessage TEXT,
      startedAt TIMESTAMP,
      completedAt TIMESTAMP,
      FOREIGN KEY (conversationId) REFERENCES conversations(id)
    );
  `);
}

export default db;
