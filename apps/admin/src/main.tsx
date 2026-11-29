import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@panel/lib/auth";
import { queryClient } from "@panel/lib/queryClient";
import App from "@/app/App";
import "@panel/styles.css";
import "@panel/skin.css";
import "@panel/workspace/theme.css";
import "@panel/workspace/look.css";
import "@panel/workspace/type.css";
import "@/app/theme.css";

// The panels' design (packages/panel-ui/src/skin.css), in the workspace look (packages/panel-ui/src/workspace, as Courier Operations) and this menu's own sizes (app/theme.css).
document.documentElement.classList.add("df-skin");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename="/admin">
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
