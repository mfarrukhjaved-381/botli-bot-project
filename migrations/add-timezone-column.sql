-- Add timezone column to users table
ALTER TABLE users ADD COLUMN timezone TEXT DEFAULT 'UTC';

-- Update existing users to have UTC as default timezone
UPDATE users SET timezone = 'UTC' WHERE timezone IS NULL;