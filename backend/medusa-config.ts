import { defineConfig, loadEnv } from "@medusajs/framework/utils";

loadEnv(process.env.NODE_ENV || "development", process.cwd());

module.exports = defineConfig({
  projectConfig: {
    databaseUrl:
      process.env.DATABASE_URL || "postgres://postgres:modaskop_dev_pw@localhost:5439/modaskop",
    redisUrl: process.env.REDIS_URL || "redis://localhost:6389",
    http: {
      storeCors: process.env.STORE_CORS || "https://modaskop.com,http://localhost:3100",
      adminCors: process.env.ADMIN_CORS || "https://api.modaskop.com,http://localhost:9000,http://localhost:3100",
      authCors: process.env.AUTH_CORS || "https://api.modaskop.com,http://localhost:9000,http://localhost:3100",
      jwtSecret: process.env.JWT_SECRET || "change_me_in_production_jwt",
      cookieSecret: process.env.COOKIE_SECRET || "change_me_in_production_cookie",
    },
  },
  admin: {
    path: "/app",
    backendUrl: process.env.MEDUSA_BACKEND_URL || "https://api.modaskop.com",
  },
  modules: [
    {
      resolve: "./src/modules/dynamic-campaign",
    },
  ],
});
