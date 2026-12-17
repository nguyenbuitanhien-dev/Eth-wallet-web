import { createApp } from "./app.js";
import { loadEnvConfig } from "./config/env.js";
import { verifySepoliaConnection } from "./services/sepolia.js";

async function startServer(): Promise<void> {
  try {
    const env = loadEnvConfig();
    const info = await verifySepoliaConnection(env.rpcUrl);

    console.log(
      `Kết nối Sepolia thành công (Chain ID: ${info.chainId.toString()}, Block: #${info.blockNumber})`
    );

    const app = createApp();
    app.listen(env.port, () => {
      console.log(
        `Backend ETH Wallet Web đang chạy tại http://localhost:${env.port}`
      );
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Không thể khởi động Backend do lỗi cấu hình hoặc kết nối RPC.";
    console.error(`Lỗi khởi động Backend: ${message}`);
    process.exit(1);
  }
}

await startServer();
