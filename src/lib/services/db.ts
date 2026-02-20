import { Pool, PoolClient } from 'pg';
import { MigrationMetrics, TestGridJob, TestResult } from '../types';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export async function query(text: string, params?: any[]): Promise<any> {
  const client = await pool.connect();
  try {
    const result = await client.query(text, params);
    return result.rows;
  } finally {
    client.release();
  }
}

export async function withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function saveMigrationMetrics(metrics: MigrationMetrics): Promise<void> {
  await query(
    `INSERT INTO migration_metrics (team_id, service_name, compatibility_score, blocking_issues, estimated_savings, last_updated)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (team_id, service_name) 
     DO UPDATE SET 
       compatibility_score = EXCLUDED.compatibility_score,
       blocking_issues = EXCLUDED.blocking_issues,
       estimated_savings = EXCLUDED.estimated_savings,
       last_updated = EXCLUDED.last_updated`,
    [metrics.teamId, metrics.serviceName, metrics.compatibilityScore, metrics.blockingIssues, metrics.estimatedSavings, metrics.lastUpdated]
  );
}

export async function getTeamMetrics(teamId: string): Promise<MigrationMetrics[]> {
  return query(
    'SELECT * FROM migration_metrics WHERE team_id = $1 ORDER BY last_updated DESC',
    [teamId]
  );
}

export async function createTestGridJob(job: Omit<TestGridJob, 'id' | 'createdAt'>): Promise<string> {
  const id = crypto.randomUUID();
  await query(
    `INSERT INTO test_grid_jobs (id, commit_sha, repository, branch, providers, status, results, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
    [id, job.commitSha, job.repository, job.branch, JSON.stringify(job.providers), job.status, JSON.stringify(job.results)]
  );
  return id;
}

export async function updateTestGridJob(jobId: string, updates: Partial<TestGridJob>): Promise<void> {
  const fields = Object.keys(updates);
  const values = Object.values(updates);
  const setClause = fields.map((field, index) => `${field} = $${index + 2}`).join(', ');
  
  await query(
    `UPDATE test_grid_jobs SET ${setClause} WHERE id = $1`,
    [jobId, ...values]
  );
}

export async function getTestGridJob(jobId: string): Promise<TestGridJob | null> {
  const rows = await query('SELECT * FROM test_grid_jobs WHERE id = $1', [jobId]);
  if (rows.length === 0) return null;
  
  const row = rows[0];
  return {
    ...row,
    providers: JSON.parse(row.providers),
    results: JSON.parse(row.results),
    createdAt: new Date(row.created_at)
  };
}

export async function saveTestResult(jobId: string, result: TestResult): Promise<void> {
  await query(
    `UPDATE test_grid_jobs 
     SET results = results || $2::jsonb,
         status = CASE WHEN $3 = 'failed' THEN 'failed' ELSE status END
     WHERE id = $1`,
    [jobId, JSON.stringify([result]), result.status]
  );
}

export async function getCompatibilityMatrix(teamId: string): Promise<any> {
  const rows = await query(
    `SELECT 
       service_name,
       compatibility_score,
       blocking_issues,
       CASE 
         WHEN blocking_issues = 0 THEN 'ready'
         WHEN compatibility_score > 70 THEN 'in_progress'
         ELSE 'blocked'
       END as status
     FROM migration_metrics 
     WHERE team_id = $1`,
    [teamId]
  );
  
  return rows;
}

// Initialize tables if they don't exist
export async function initializeDatabase(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS migration_metrics (
      id SERIAL PRIMARY KEY,
      team_id VARCHAR(255) NOT NULL,
      service_name VARCHAR(255) NOT NULL,
      compatibility_score DECIMAL(5,2) DEFAULT 0,
      blocking_issues INTEGER DEFAULT 0,
      estimated_savings DECIMAL(10,2) DEFAULT 0,
      last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(team_id, service_name)
    )
  `);
  
  await query(`
    CREATE TABLE IF NOT EXISTS test_grid_jobs (
      id UUID PRIMARY KEY,
      commit_sha VARCHAR(255) NOT NULL,
      repository VARCHAR(255) NOT NULL,
      branch VARCHAR(255) NOT NULL,
      providers JSONB NOT NULL,
      status VARCHAR(50) DEFAULT 'queued',
      results JSONB DEFAULT '[]',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  await query(`
    CREATE TABLE IF NOT EXISTS compatibility_severity_matrix (
      id SERIAL PRIMARY KEY,
      service_name VARCHAR(255) NOT NULL,
      issue_type VARCHAR(100) NOT NULL,
      severity VARCHAR(50) NOT NULL,
      count INTEGER DEFAULT 0,
      last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(service_name, issue_type)
    )
  `);
}

import crypto from 'crypto';
