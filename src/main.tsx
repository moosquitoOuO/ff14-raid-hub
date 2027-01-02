import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { App } from "./App";
import "./styles/global.css";
import "./styles/editorial.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("找不到 #root");
}

createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
import "./styles/ui-preview.css";
