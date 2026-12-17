import { useState } from "react";
import { AppHeader } from "./components/Header";
import { IconShield } from "./components/Icons";
import { useConnection } from "./context/ConnectionContext";
import { CheckBalancePage } from "./pages/CheckBalancePage";
import { CreateWalletPage } from "./pages/CreateWalletPage";
import { type AppScreen, HomePage } from "./pages/HomePage";
import { TransferEthPage } from "./pages/TransferEthPage";

export function App() {
  const [currentScreen, setCurrentScreen] = useState<AppScreen>("home");
  const { status: networkStatus, chainId } = useConnection();

  return (
    <div className="flex min-h-dvh w-full flex-col bg-bg text-text">
      <AppHeader
        networkStatus={networkStatus}
        chainId={chainId}
        tagline={currentScreen !== "home" ? "Ví Ethereum thử nghiệm" : undefined}
        onLogoClick={() => setCurrentScreen("home")}
      />

      <main className="flex w-full flex-1 flex-col items-center justify-center px-16 pt-16 pb-8 md:p-16">
        <div className="w-full max-w-[440px]">
          {currentScreen === "home" && (
            <HomePage onNavigate={(screen) => setCurrentScreen(screen)} />
          )}

          {currentScreen === "create" && (
            <CreateWalletPage onBackHome={() => setCurrentScreen("home")} />
          )}

          {currentScreen === "balance" && (
            <CheckBalancePage onBackHome={() => setCurrentScreen("home")} />
          )}

          {currentScreen === "transfer" && (
            <TransferEthPage onBackHome={() => setCurrentScreen("home")} />
          )}
        </div>
      </main>

      <footer className="flex w-full items-center justify-center gap-8 p-16">
        <IconShield className="size-4" />
        {currentScreen === "home" ? (
          <p className="text-center text-[14px] leading-[24px] text-muted">
            Mạng thử nghiệm – không dùng tiền thật
          </p>
        ) : (
          <>
            <p className="text-center text-[14px] leading-[24px] text-muted md:hidden">
              Testnet thôi. An tâm khám phá.
            </p>
            <p className="hidden text-center text-[14px] leading-[24px] text-muted md:inline">
              Khóa của bạn. Quyền kiểm soát của bạn. / Chỉ dành cho thử nghiệm.
            </p>
          </>
        )}
      </footer>
    </div>
  );
}

export default App;
