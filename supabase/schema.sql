-- Rakshith's Job Hunter — Database Schema
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard → SQL Editor)

CREATE TABLE jobs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    external_id TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    location TEXT,
    salary TEXT DEFAULT 'Not disclosed',
    posted DATE,
    source TEXT,
    link TEXT,
    description TEXT,
    skills TEXT[] DEFAULT '{}',
    keywords TEXT[] DEFAULT '{}',
    sponsorship TEXT DEFAULT 'Unknown' CHECK (sponsorship IN ('Yes', 'No', 'Unknown')),
    experience_text TEXT,
    status TEXT DEFAULT 'new' CHECK (status IN ('new', 'applied', 'interview', 'rejected', 'no_reply', 'skipped', 'offer')),
    is_remote BOOLEAN DEFAULT FALSE,
    notes TEXT,
    applied_by TEXT,
    applied_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for common queries
CREATE INDEX idx_jobs_status ON jobs(status);
CREATE INDEX idx_jobs_posted ON jobs(posted DESC);
CREATE INDEX idx_jobs_sponsorship ON jobs(sponsorship);
CREATE INDEX idx_jobs_source ON jobs(source);

-- Auto-update timestamp trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    IF NEW.status = 'applied' AND (OLD.status IS NULL OR OLD.status != 'applied') THEN
        NEW.applied_at = NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_timestamp
    BEFORE UPDATE ON jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();
