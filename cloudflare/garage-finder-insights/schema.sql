CREATE TABLE events(run TEXT,model TEXT,kind TEXT,retailer TEXT,position INTEGER,at INTEGER DEFAULT (unixepoch()),PRIMARY KEY(run,model,kind,retailer));
CREATE TABLE mobile(day TEXT PRIMARY KEY,report TEXT);
