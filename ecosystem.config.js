module.exports = {
  apps: [
    {
      name: "jobapply",
      cwd: "/var/www/jobapply",
      script: "node_modules/next/dist/bin/next",
      // Bind to localhost only: all traffic must come through nginx
      args: "start -H 127.0.0.1 -p 3010",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "400M",
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production",
        PORT: 3010,
      },
    },
  ],
};
