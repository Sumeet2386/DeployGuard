export function analyzeMigrations({ files = [] }) {
  const findings = [];
  const migrationFiles = files.filter((f) =>
    /(migrations\/|migrate|schema|prisma\/|\.sql$|models\/)/i.test(f.filename)
  );

  if (migrationFiles.length > 0) {
    const hasDestructiveSql = migrationFiles.some((f) =>
      /(DROP\s+TABLE|DROP\s+COLUMN|ALTER\s+TABLE|NOT\s+NULL)/i.test(f.patch || '')
    );

    findings.push({
      id: hasDestructiveSql ? 'migrations-schema-breaking' : 'migrations-schema-modified',
      category: 'migrations',
      severity: hasDestructiveSql ? 'high' : 'medium',
      title: hasDestructiveSql
        ? 'Potentially breaking database schema/migration change'
        : 'Database schema or model files modified',
      description: `${migrationFiles.length} database schema/migration file(s) changed. Uncoordinated migrations can cause downtime or data loss.`,
      points: hasDestructiveSql ? 18 : 10,
      affectedFiles: migrationFiles.map((f) => f.filename),
      recommendation:
        'Test migration forward & backward scripts on a staging snapshot and ensure backward compatibility with running app instances.',
    });
  }

  const scoreContribution = findings.reduce((sum, f) => sum + f.points, 0);
  const status = scoreContribution >= 18 ? 'fail' : scoreContribution > 0 ? 'warn' : 'pass';

  return {
    summary: {
      category: 'migrations',
      label: 'Database Migration Analysis',
      status,
      scoreContribution,
      summary:
        migrationFiles.length > 0
          ? `${migrationFiles.length} migration/schema file(s) detected.`
          : 'No database migration or schema changes detected.',
      details: { migrationFiles: migrationFiles.map((f) => f.filename) },
    },
    findings,
  };
}

