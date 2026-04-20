export default () => ({
  port: parseInt(process.env.REPORT_SERVICE_PORT ?? '4001', 10),
  database: {
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    name: process.env.DATABASE_NAME ?? 'reportdb',
    user: process.env.DATABASE_USER ?? 'report',
    password: process.env.DATABASE_PASSWORD ?? 'reportpass',
  },
  mockDatabase: {
    host: process.env.MOCK_DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.MOCK_DATABASE_PORT ?? '5433', 10),
    name: process.env.MOCK_DATABASE_NAME ?? 'reportmockdb',
    user: process.env.MOCK_DATABASE_USER ?? 'report',
    password: process.env.MOCK_DATABASE_PASSWORD ?? 'reportpass',
  },
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
  fileStorage: {
    path: process.env.FILE_STORAGE_PATH ?? './report_files',
  },
});
