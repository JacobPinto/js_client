import path from "node:path";

export const ServerConfig = {
    port: Number(process.env.PORT ?? 4000),
    host: process.env.HOST ?? "0.0.0.0",
    workdir: process.env.WORKDIR ?? path.resolve(process.cwd(), "dist/workdir"),
    binaryPath: process.env.BINARY_PATH ?? "/home/muziba/install/bin",
};
