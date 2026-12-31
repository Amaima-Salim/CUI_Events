process.env.NODE_ENV = "test";
process.env.MONGO_URL = process.env.TEST_MONGO_URL ?? "mongodb://127.0.0.1:27017/cui_events_test?replicaSet=rs0&directConnection=true";
process.env.REDIS_URL = process.env.TEST_REDIS_URL ?? "redis://127.0.0.1:6379/1";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.LOG_LEVEL = "silent";
process.env.REFRESH_GRACE_MS = "0";
process.env.GLOBAL_RATE_LIMIT = "100000";
