import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
// @ts-ignore -- application entry is JavaScript (src/App.jsx)
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
