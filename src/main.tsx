import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/jost/400.css";
import "@fontsource/jost/600.css";
import "@fontsource/jost/700.css";
import "@fontsource/anton/400.css";
import "@fontsource/rajdhani/500.css";
import "@fontsource/rajdhani/700.css";
import "@fontsource/share-tech-mono/400.css";
import "./styles/app.css";
import "./styles/sheet.css";
import "./styles/hud.css";
import "./styles/redline.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
