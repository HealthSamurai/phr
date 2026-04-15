-- Migration: user-sessions
-- Create user_sessions table for persistent session storage

CREATE SCHEMA IF NOT EXISTS phr;

CREATE TABLE phr.user_sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NOT NULL
);

CREATE INDEX idx_user_sessions_user_id ON phr.user_sessions(user_id);
CREATE INDEX idx_user_sessions_expires_at ON phr.user_sessions(expires_at);
